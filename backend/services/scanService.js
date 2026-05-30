const { randomUUID } = require("crypto");
const store = require("./storeService");
const { logEvent } = require("./logService");
const { autoHealViolation } = require("./autoHealService");
const { computeRiskScore, evaluatePolicies } = require("./policyEngineService");
const { getAdminPhoneRecipients, sendCriticalAlertSms } = require("./notificationService");
const {
  PROVIDER_LABELS,
  decryptCloudConfig,
  normalizeCloudProvider,
  scanAWS,
  scanAzure,
  scanGCP
} = require("./cloudService");

const activeScanSessions = new Map();

const warningTemplates = [
  {
    policyName: "Audit Export Drift",
    action: "review_audit_export",
    activityLabel: "Audit export review pending",
    description: (resource) => `${resource.name} is reporting delayed audit export replication`
  },
  {
    policyName: "Retention Lock Review",
    action: "review_retention_lock",
    activityLabel: "Retention lock review pending",
    description: (resource) => `${resource.name} is missing an enforced retention lock`
  },
  {
    policyName: "Versioning Baseline Warning",
    action: "enable_versioning",
    activityLabel: "Versioning review pending",
    description: (resource) => `${resource.name} has object versioning disabled in the latest profile`
  }
];

function clone(value) {
  if (value === null || typeof value === "undefined") {
    return value;
  }

  return JSON.parse(JSON.stringify(value));
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function nowIso() {
  return new Date().toISOString();
}

function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(items = []) {
  return items
    .map((item) => ({
      sort: Math.random(),
      item
    }))
    .sort((left, right) => left.sort - right.sort)
    .map((entry) => entry.item);
}

function mergeResourceWithViolation(resource, violation, healed) {
  if (!violation) {
    return {
      ...resource,
      status: resource.status || "secure",
      activityLabel: resource.activityLabel || "Policy verified"
    };
  }

  if (healed) {
    return {
      ...resource,
      public: false,
      autoHealed: true,
      status: "secure",
      activityLabel: healed.activityLabel || "Auto-healed"
    };
  }

  return {
    ...resource,
    status: violation.severity === "critical" ? "critical" : "warning",
    activityLabel: violation.policyName
  };
}

function buildEmptyScan({ userId, mode = "disconnected" } = {}) {
  const now = nowIso();

  return {
    startedAt: now,
    completedAt: now,
    mode,
    resources: [],
    violations: [],
    healedActions: [],
    summary: {
      resourcesScanned: 0,
      violationsDetected: 0,
      autoHealedCount: 0
    },
    initiatedBy: userId || "system"
  };
}

function buildOverview(scanRun, policies, logs) {
  const openViolations = scanRun.violations.filter((violation) => violation.status !== "resolved");
  const criticalViolations = openViolations.filter((violation) => violation.severity === "critical").length;
  const disconnected = scanRun.mode === "disconnected";
  const awaitingScan = scanRun.mode === "ready";
  const complianceScore = disconnected
    ? 0
    : awaitingScan
      ? 0
    : Math.max(
        0,
        Math.round(((scanRun.resources.length - openViolations.length) / Math.max(scanRun.resources.length, 1)) * 100)
      );

  return {
    resourcesScanned: scanRun.resources.length,
    activeThreats: openViolations.length,
    criticalThreats: criticalViolations,
    autoHealedActions: scanRun.healedActions.length,
    complianceScore,
    systemStatus: disconnected
      ? "Not Connected"
      : awaitingScan
        ? "Awaiting Scan"
        : criticalViolations
          ? "Critical"
          : openViolations.length
            ? "Monitored"
            : "Secure",
    lastScanAt: scanRun.completedAt,
    mode: scanRun.mode,
    policyCount: policies.length,
    recentLogCount: logs.length
  };
}

async function getUserScanContext(userId) {
  const [user, settings] = await Promise.all([store.findUserById(userId), store.getSettings(userId)]);
  const provider = normalizeCloudProvider(user?.cloudProvider || settings?.selectedCloudProvider || "");

  return {
    user,
    settings,
    provider,
    providerLabel: provider ? PROVIDER_LABELS[provider] || provider.toUpperCase() : "Cloud",
    cloudConfig: decryptCloudConfig(user?.cloudConfigEncrypted)
  };
}

function hasConnectedCloud(context) {
  return Boolean(context?.user?.cloudConnected) || context?.user?.accountType === "demo";
}

async function scanResourcesForContext(context) {
  if (!context?.provider) {
    return {
      mode: context?.user?.accountType === "demo" ? "demo" : "disconnected",
      resources: fallbackDemoResources()
    };
  }

  if (context.provider === "aws") {
    return scanAWS(context.cloudConfig);
  }

  if (context.provider === "azure") {
    return scanAzure(context.cloudConfig);
  }

  return scanGCP(context.cloudConfig);
}

function shouldAutoHealViolation(violation, settings) {
  return settings?.autoHealEnabled !== false && violation.shouldHeal;
}

function fallbackDemoResources() {
  const now = new Date();

  return [
    {
      id: "gcp-demo-public-bucket",
      name: "cloudshield-public-demo",
      provider: "gcp",
      service: "storage",
      type: "storage",
      cloudLabel: "GCP",
      region: "us-central1",
      public: true,
      autoHealed: false,
      status: "warning",
      activityLabel: "Public IAM binding",
      lastActivity: now.toISOString()
    },
    {
      id: "gcp-demo-private-bucket",
      name: "cloudshield-private-assets",
      provider: "gcp",
      service: "storage",
      type: "storage",
      cloudLabel: "GCP",
      region: "asia-south1",
      public: false,
      autoHealed: false,
      status: "secure",
      activityLabel: "Policy verified",
      lastActivity: new Date(now.getTime() - 12 * 60 * 1000).toISOString()
    },
    {
      id: "gcp-demo-logs-bucket",
      name: "cloudshield-logs-archive",
      provider: "gcp",
      service: "storage",
      type: "storage",
      cloudLabel: "GCP",
      region: "europe-west1",
      public: false,
      autoHealed: false,
      status: "secure",
      activityLabel: "Uniform access enabled",
      lastActivity: new Date(now.getTime() - 45 * 60 * 1000).toISOString()
    }
  ];
}

function buildSessionShell(userId, context = {}) {
  const startedAt = nowIso();

  return {
    id: randomUUID(),
    userId,
    status: "running",
    startedAt,
    completedAt: null,
    error: null,
    progress: {
      phase: "initializing",
      message: `Booting ${context.providerLabel || "Cloud"} scanner`,
      step: 0,
      totalSteps: 1,
      updatedAt: startedAt
    },
    scan: {
      startedAt,
      completedAt: startedAt,
      mode: context.provider || "demo",
      resources: [],
      violations: [],
      healedActions: [],
      summary: {
        resourcesScanned: 0,
        violationsDetected: 0,
        autoHealedCount: 0
      },
      initiatedBy: userId
    }
  };
}

function updateSummary(scan) {
  scan.summary = {
    resourcesScanned: scan.resources.length,
    violationsDetected: scan.violations.length,
    autoHealedCount: scan.healedActions.length
  };
}

function touchSession(session) {
  session.scan.completedAt = nowIso();
  updateSummary(session.scan);
}

function setSessionProgress(session, updates) {
  session.progress = {
    ...session.progress,
    ...updates,
    updatedAt: nowIso()
  };

  touchSession(session);
}

function getSerializableSession(session) {
  if (!session) {
    return null;
  }

  return clone({
    id: session.id,
    status: session.status,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    error: session.error,
    progress: session.progress,
    scan: session.scan
  });
}

function buildWarningViolation(resource, template) {
  return {
    id: `${resource.id}-${randomUUID()}`,
    policyId: randomUUID(),
    policyName: template.policyName,
    severity: "warning",
    riskScore: computeRiskScore("warning"),
    action: template.action,
    resourceId: resource.id,
    resourceName: resource.name,
    resourceType: resource.type,
    provider: resource.provider,
    description: template.description(resource),
    detectedAt: nowIso(),
    status: "open",
    autoHealed: false,
    shouldHeal: false
  };
}

function buildCriticalViolation(resources, policies) {
  const policyViolations = evaluatePolicies(resources, policies);
  const criticalViolation = policyViolations.find((violation) => violation.severity === "critical");

  if (criticalViolation) {
    return criticalViolation;
  }

  const fallbackResource = resources.find((resource) => resource.public) || resources[0];

  return {
    id: `${fallbackResource.id}-${randomUUID()}`,
    policyId: randomUUID(),
    policyName: "No Public Bucket",
    severity: "critical",
    riskScore: computeRiskScore("critical"),
    action: "make_private",
    resourceId: fallbackResource.id,
    resourceName: fallbackResource.name,
    resourceType: fallbackResource.type,
    provider: fallbackResource.provider,
    description: `${fallbackResource.name} is publicly exposed to unauthenticated access`,
    detectedAt: nowIso(),
    status: "open",
    autoHealed: false,
    shouldHeal: true
  };
}

function buildDemoScenario(scanOutputResources, policies) {
  const resources = clone(scanOutputResources?.length ? scanOutputResources : fallbackDemoResources()).map((resource) => ({
    ...resource,
    status: "secure",
    activityLabel: resource.activityLabel || "Policy verified"
  }));
  
  const allViolations = evaluatePolicies(resources, policies);
  
  // If we have custom policies, let's use them to define the scenario
  if (allViolations.length > 0) {
    const discoveryOrder = shuffle(resources);
    return {
      resources,
      discoveryOrder,
      violations: allViolations
    };
  }

  // Fallback to the old logic if no policies matched
  const criticalViolation = buildCriticalViolation(resources, policies);
  const criticalResourceId = criticalViolation.resourceId;
  const nonCriticalResources = resources.filter((resource) => resource.id !== criticalResourceId);
  const warningCount = Math.min(nonCriticalResources.length, randomBetween(1, Math.min(2, nonCriticalResources.length || 1)));
  const warningResources = shuffle(nonCriticalResources).slice(0, warningCount);
  const warningTemplatesPool = shuffle(warningTemplates).slice(0, warningCount);
  const warningViolations = warningResources.map((resource, index) =>
    buildWarningViolation(resource, warningTemplatesPool[index] || warningTemplates[0])
  );
  
  const discoveryOrder = [
    ...warningResources,
    ...resources.filter((resource) => !warningResources.find((entry) => entry.id === resource.id) && resource.id !== criticalResourceId),
    ...resources.filter((resource) => resource.id === criticalResourceId)
  ];

  return {
    resources,
    discoveryOrder,
    violations: [...warningViolations, criticalViolation]
  };
}

function getSessionResource(session, resourceId) {
  return session.scan.resources.find((resource) => resource.id === resourceId);
}

function addSessionResource(session, resource) {
  session.scan.resources.push({
    ...resource,
    status: "secure",
    activityLabel: "Profiled",
    autoHealed: false,
    lastActivity: nowIso()
  });

  touchSession(session);
}

function addViolationToSession(session, violation) {
  session.scan.violations.push(violation);

  const resource = getSessionResource(session, violation.resourceId);

  if (resource) {
    resource.status = violation.severity === "critical" ? "critical" : "warning";
    resource.activityLabel = violation.policyName;
    resource.lastActivity = violation.detectedAt;
  }

  touchSession(session);
}

function resolveViolationInSession(session, violation, result) {
  violation.status = "resolved";
  violation.autoHealed = true;
  violation.healedAt = nowIso();

  const healedAction = {
    violationId: violation.id,
    resourceName: violation.resourceName,
    action: violation.action,
    simulated: Boolean(result.simulated),
    healedAt: violation.healedAt,
    activityLabel: result.resource?.activityLabel || "Auto-healed"
  };

  session.scan.healedActions.push(healedAction);

  const resource = getSessionResource(session, violation.resourceId);

  if (resource) {
    resource.public = false;
    resource.autoHealed = true;
    resource.status = "secure";
    resource.activityLabel = healedAction.activityLabel;
    resource.lastActivity = violation.healedAt;
  }

  touchSession(session);
  return healedAction;
}

async function writeCriticalNotificationLog(userId, violation) {
  if (violation.severity !== 'critical') return;
  
  try {
    const notification = await sendCriticalAlertSms({ violation });

    await logEvent({
      userId,
      category: "notification",
      level: notification.mode === "twilio" ? "success" : "warning",
      message:
        notification.mode === "twilio"
          ? `critical sms delivered to admins (${notification.recipients.join(", ")})`
          : `critical sms simulated for admins (${notification.recipients.join(", ")})`,
      metadata: {
        channel: notification.channel,
        provider: notification.provider,
        resource: violation.resourceName,
        policyName: violation.policyName,
        recipients: notification.recipients,
        mode: notification.mode,
        body: notification.body,
        deliveries: notification.deliveries || []
      }
    });
  } catch (error) {
    await logEvent({
      userId,
      category: "notification",
      level: "error",
      message: "critical sms failed for admins",
      metadata: {
        channel: "sms",
        resource: violation.resourceName,
        policyName: violation.policyName,
        recipients: getAdminPhoneRecipients(),
        error: error.message
      }
    });
  }
}

async function logPolicyTriggered(userId, violation) {
  await logEvent({
    userId,
    category: "policy",
    level: violation.severity === "critical" ? "critical" : "warning",
    message: `Policy Triggered: ${violation.policyName}`,
    metadata: {
      resource: violation.resourceName,
      policyName: violation.policyName,
      action: violation.action,
      severity: violation.severity,
      threshold: violation.threshold,
      provider: violation.provider,
      riskScore: violation.riskScore
    }
  });
}

function buildFinalDemoResources(baseResources, violations, healedActions) {
  return baseResources.map((resource) => {
    const violation = violations.find((entry) => entry.resourceId === resource.id && entry.status !== "resolved");
    const healed = healedActions.find((entry) => entry.resourceName === resource.name);

    return mergeResourceWithViolation(
      {
        ...resource,
        lastActivity: nowIso()
      },
      violation,
      healed
    );
  });
}

async function runDisconnectedScan({ userId }) {
  await logEvent({
    userId,
    category: "scan",
    level: "info",
    message: "scan started",
    metadata: {
      initiatedBy: userId
    }
  });

  await logEvent({
    userId,
    category: "scan",
    level: "warning",
    message: "scan skipped: no cloud account connected",
    metadata: {
      initiatedBy: userId
    }
  });

  const scanRun = await store.saveScanRun(buildEmptyScan({ userId }));

  await logEvent({
    userId,
    category: "scan",
    level: "success",
    message: "scan completed",
    metadata: {
      ...scanRun.summary,
      mode: scanRun.mode
    }
  });

  return scanRun;
}

async function runDemoScan({ userId }) {
  const context = await getUserScanContext(userId);

  await logEvent({
    userId,
    category: "scan",
    level: "info",
    message: "scan started",
    metadata: {
      initiatedBy: userId
    }
  });

  const scanStartedAt = nowIso();
  const scanOutput = await scanResourcesForContext(context);

  if (scanOutput.error) {
    await logEvent({
      userId,
      category: "scan",
      level: "warning",
      message: `${context.providerLabel} scan fallback engaged`,
      metadata: {
        reason: scanOutput.error
      }
    });
  }

  const policies = await store.getPolicies(userId);
  const scenario = buildDemoScenario(scanOutput.resources, policies);
  const healedActions = [];

  for (const violation of scenario.violations) {
    await logPolicyTriggered(userId, violation);

    if (violation.severity === "critical") {
      await logEvent({
        userId,
        category: "alert",
        level: "critical",
        message: `critical alert raised for ${violation.resourceName}`,
        metadata: {
          resource: violation.resourceName,
          policyName: violation.policyName,
          riskScore: violation.riskScore
        }
      });
      await writeCriticalNotificationLog(userId, violation);
    }

    if (shouldAutoHealViolation(violation, context.settings)) {
      const result = await autoHealViolation(violation, scanOutput.mode === "live" ? context.cloudConfig || {} : {});
      if (result.success) {
        violation.status = "resolved";
        violation.autoHealed = true;
        violation.healedAt = nowIso();
        healedActions.push({
          violationId: violation.id,
          resourceName: violation.resourceName,
          action: violation.action,
          simulated: Boolean(result.simulated),
          healedAt: violation.healedAt,
          activityLabel: result.resource?.activityLabel || "Auto-healed"
        });

        await logEvent({
          userId,
          category: "heal",
          level: "success",
          message: "auto-healed",
          metadata: {
            resource: violation.resourceName,
            action: violation.action,
            simulated: Boolean(result.simulated)
          }
        });
      }
    }
  }

  const resources = buildFinalDemoResources(
    scenario.resources,
    scenario.violations,
    healedActions
  );

  const scanRun = await store.saveScanRun({
    startedAt: scanStartedAt,
    completedAt: nowIso(),
    mode: scanOutput.mode,
    resources,
    violations: scenario.violations,
    healedActions,
    summary: {
      resourcesScanned: resources.length,
      violationsDetected: scenario.violations.length,
      autoHealedCount: healedActions.length
    },
    initiatedBy: userId
  });

  await logEvent({
    userId,
    category: "scan",
    level: "success",
    message: "scan completed",
    metadata: scanRun.summary
  });

  return scanRun;
}

async function executeLiveDemoScan(userId, sessionId) {
  const session = activeScanSessions.get(userId);

  if (!session || session.id !== sessionId) {
    return;
  }

  try {
    const context = await getUserScanContext(userId);

    setSessionProgress(session, {
      phase: "initializing",
      message: `Attaching ${context.providerLabel} scanner to the CloudShield control plane`,
      step: 1,
      totalSteps: 8
    });

    await logEvent({
      userId,
      category: "scan",
      level: "info",
      message: "scan session started",
      metadata: {
        sessionId
      }
    });

    await sleep(randomBetween(350, 550));

    const scanOutput = await scanResourcesForContext(context);

    session.scan.mode = scanOutput.mode;
    touchSession(session);

    if (scanOutput.error) {
      await logEvent({
        userId,
        category: "scan",
        level: "warning",
        message: `${context.providerLabel} scan fallback engaged`,
        metadata: {
          reason: scanOutput.error
        }
      });
    }

    const policies = await store.getPolicies(userId);
    const scenario = buildDemoScenario(scanOutput.resources, policies);

    const violationByResourceId = new Map();
    scenario.violations.forEach((violation) => {
      if (!violationByResourceId.has(violation.resourceId)) {
        violationByResourceId.set(violation.resourceId, []);
      }
      violationByResourceId.get(violation.resourceId).push(violation);
    });

    const totalSteps = scenario.discoveryOrder.length + scenario.violations.length + 2;
    let step = 1;

    setSessionProgress(session, {
      phase: "enumerating",
      message: `Enumerating ${context.providerLabel} resources`,
      step,
      totalSteps
    });

    for (const resource of scenario.discoveryOrder) {
      await sleep(randomBetween(500, 850));
      addSessionResource(session, resource);
      step += 1;
      setSessionProgress(session, {
        phase: "profiling",
        message: `Profiled ${resource.name}`,
        step,
        totalSteps
      });

      await logEvent({
        userId,
        category: "scan",
        level: "info",
        message: `resource profiled: ${resource.name}`,
        metadata: {
          resource: resource.name,
          region: resource.region,
          provider: resource.provider
        }
      });

      const violations = violationByResourceId.get(resource.id) || [];

      for (const violation of violations) {
        await sleep(randomBetween(450, 700));
        addViolationToSession(session, violation);
        step += 1;
        setSessionProgress(session, {
          phase: violation.severity,
          message: `${violation.severity.toUpperCase()} violation on ${violation.resourceName}`,
          step,
          totalSteps
        });

        await logPolicyTriggered(userId, violation);

        if (violation.severity === "critical") {
          await logEvent({
            userId,
            category: "alert",
            level: "critical",
            message: `critical alert raised for ${violation.resourceName}`,
            metadata: {
              resource: violation.resourceName,
              policyName: violation.policyName,
              riskScore: violation.riskScore
            }
          });
          await writeCriticalNotificationLog(userId, violation);
        }

        if (shouldAutoHealViolation(violation, context.settings)) {
          setSessionProgress(session, {
            phase: "auto-heal",
            message: `Auto-heal engaged for ${violation.resourceName}`,
            step,
            totalSteps
          });

          await logEvent({
            userId,
            category: "heal",
            level: "info",
            message: `auto-heal workflow engaged for ${violation.resourceName}`,
            metadata: {
              resource: violation.resourceName,
              action: violation.action
            }
          });

          await sleep(randomBetween(700, 1100));
          const result = await autoHealViolation(violation, scanOutput.mode === "live" ? context.cloudConfig || {} : {});

          if (result.success) {
            resolveViolationInSession(session, violation, result);
            setSessionProgress(session, {
              phase: "stabilizing",
              message: `${violation.severity} alert neutralized for ${violation.resourceName}`,
              step,
              totalSteps
            });

            await logEvent({
              userId,
              category: "heal",
              level: "success",
              message: "auto-healed",
              metadata: {
                resource: violation.resourceName,
                action: violation.action,
                simulated: Boolean(result.simulated)
              }
            });
          }
        }
      }
    }

    const persistedScan = await store.saveScanRun({
      ...clone(session.scan),
      completedAt: nowIso()
    });

    session.scan = persistedScan;
    session.status = "completed";
    session.completedAt = persistedScan.completedAt;
    setSessionProgress(session, {
      phase: "completed",
      message: "Scan finished. Violations processed according to policy.",
      step: totalSteps,
      totalSteps
    });

    await logEvent({
      userId,
      category: "scan",
      level: "success",
      message: "scan completed",
      metadata: persistedScan.summary
    });
  } catch (error) {
    console.error("Scan error:", error);
    session.status = "failed";
    session.error = error.message;
    session.completedAt = nowIso();
    setSessionProgress(session, {
      phase: "failed",
      message: "Scan failed before completion",
      totalSteps: session?.progress?.totalSteps || 1
    });

    await logEvent({
      userId,
      category: "scan",
      level: "error",
      message: "scan session failed",
      metadata: {
        sessionId,
        error: error.message
      }
    });
  }
}

async function startScan({ userId }) {
  const context = await getUserScanContext(userId);
  const user = context.user;

  if (!user) {
    throw new Error("User not found");
  }

  if (!hasConnectedCloud(context)) {
    return {
      started: false,
      session: null,
      scan: await runDisconnectedScan({ userId })
    };
  }

  const existingSession = activeScanSessions.get(userId);
  if (existingSession?.status === "running") {
    return {
      started: false,
      session: getSerializableSession(existingSession),
      scan: clone(existingSession.scan)
    };
  }

  const session = buildSessionShell(userId, context);
  activeScanSessions.set(userId, session);

  executeLiveDemoScan(userId, session.id).catch(() => {});

  return {
    started: true,
    session: getSerializableSession(session),
    scan: clone(session.scan)
  };
}

async function runScan({ userId }) {
  const result = await startScan({ userId });
  return result.scan;
}

function getScanSession(userId) {
  return getSerializableSession(activeScanSessions.get(userId) || null);
}

async function getCurrentScan(userId) {
  const activeSession = activeScanSessions.get(userId);

  if (activeSession) {
    return clone(activeSession.scan);
  }

  return getLatestScan(userId);
}

async function getLatestScan(userId) {
  const latestScan = await store.getLatestScan(userId);

  if (latestScan) {
    return latestScan;
  }

  const context = await getUserScanContext(userId);

  if (context.user?.accountType === "demo") {
    return runDemoScan({ userId });
  }

  if (!hasConnectedCloud(context)) {
    return buildEmptyScan({ userId, mode: "disconnected" });
  }

  return buildEmptyScan({ userId, mode: "ready" });
}

module.exports = {
  buildEmptyScan,
  buildOverview,
  getCurrentScan,
  getLatestScan,
  getScanSession,
  runScan,
  startScan
};
