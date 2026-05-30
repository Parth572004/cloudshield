const severityRiskMap = {
  critical: "high",
  high: "high",
  warning: "medium",
  medium: "medium",
  low: "low"
};

const severityOrder = {
  critical: 4,
  high: 3,
  warning: 2,
  medium: 2,
  low: 1
};

function normalizeSeverity(value = "warning") {
  const normalized = String(value || "").trim().toLowerCase();

  if (["critical", "high", "medium", "low", "warning"].includes(normalized)) {
    return normalized;
  }

  if (normalized === "warn") {
    return "warning";
  }

  return "warning";
}

function coerceLiteral(value) {
  if (typeof value === "boolean" || typeof value === "number") {
    return value;
  }

  const normalized = String(value || "").trim();

  if (/^(true|false)$/i.test(normalized)) {
    return normalized.toLowerCase() === "true";
  }

  if (/^-?\d+(\.\d+)?$/.test(normalized)) {
    return Number(normalized);
  }

  return normalized;
}

function parseConditionInput(value = {}) {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value;
  }

  const text = String(value || "").trim();

  if (!text) {
    return {};
  }

  if (text.startsWith("{")) {
    return JSON.parse(text);
  }

  return text
    .split(/[;,]/)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .reduce((accumulator, pair) => {
      const [rawKey, ...rest] = pair.split(/=|:/);
      const key = String(rawKey || "").trim();
      const nextValue = rest.join(":").trim();

      if (key) {
        accumulator[key] = coerceLiteral(nextValue);
      }

      return accumulator;
    }, {});
}

function normalizePolicyInput(input = {}) {
  if (input.isMarkdown) {
    return {
      policyName: input.policyName,
      fileName: input.fileName,
      sourceType: input.sourceType || "markdown",
      isMarkdown: true,
      content: String(input.content || "").trim(),
      parsedRules: Array.isArray(input.parsedRules) ? input.parsedRules.map((rule) => normalizePolicyInput(rule)) : [],
      autoHealThreshold: input.autoHealThreshold ? normalizeSeverity(input.autoHealThreshold) : undefined,
      active: input.active !== false
    };
  }

  return {
    policyName: input.policyName || input.policy_name || "Uploaded Policy",
    fileName: input.fileName,
    sourceType: input.sourceType || "json",
    resource: String(input.resource || "").trim().toLowerCase(),
    condition: parseConditionInput(input.condition || {}),
    action: String(input.action || "make_private").trim(),
    severity: normalizeSeverity(input.severity || "warning"),
    active: input.active !== false
  };
}

function computeRiskScore(severity) {
  return severityRiskMap[normalizeSeverity(severity)] || "medium";
}

function parseMarkdownDirectives(content, options = {}) {
  const text = String(content || "");
  const lines = text.split(/\r?\n/);
  const parsedRules = [];
  let autoHealThreshold = null;
  let currentRule = {};

  const pushCurrentRule = () => {
    if (!currentRule.resource || !currentRule.action) {
      currentRule = {};
      return;
    }

    parsedRules.push(
      normalizePolicyInput({
        policyName:
          currentRule.policyName ||
          `${options.policyName || options.fileName || "Markdown Policy"} Rule ${parsedRules.length + 1}`,
        resource: currentRule.resource,
        condition: currentRule.condition || {},
        action: currentRule.action,
        severity: currentRule.severity || "warning",
        active: true
      })
    );

    currentRule = {};
  };

  for (const line of lines) {
    const match = line.match(
      /^\s*(?:[-*]\s*)?(policy(?:\s+name)?|resource|condition|action|severity|auto-heal threshold)\s*:\s*(.+?)\s*$/i
    );

    if (!match) {
      continue;
    }

    const key = match[1].trim().toLowerCase();
    const value = match[2].trim();

    if (key === "auto-heal threshold") {
      autoHealThreshold = normalizeSeverity(value);
      continue;
    }

    if (key === "policy" || key === "policy name") {
      if (currentRule.resource || currentRule.action) {
        pushCurrentRule();
      }

      currentRule.policyName = value;
      continue;
    }

    if (key === "resource") {
      currentRule.resource = value.toLowerCase();
      continue;
    }

    if (key === "condition") {
      currentRule.condition = parseConditionInput(value);
      continue;
    }

    if (key === "action") {
      currentRule.action = value;
      continue;
    }

    if (key === "severity") {
      currentRule.severity = normalizeSeverity(value);
    }
  }

  pushCurrentRule();

  const previewItems = [];

  if (autoHealThreshold) {
    previewItems.push({
      type: "directive",
      directive: "auto_heal_threshold",
      value: autoHealThreshold
    });
  }

  for (const rule of parsedRules) {
    previewItems.push({
      type: "rule",
      ...rule
    });
  }

  return {
    autoHealThreshold,
    parsedRules,
    previewItems
  };
}

function prepareUploadedPolicies(input = {}) {
  const fileName = String(input.fileName || "").trim();
  const text = String(input.fileContent || input.content || input.rawText || "").trim();

  if (!text) {
    const error = new Error("Policy content is required.");
    error.statusCode = 400;
    throw error;
  }

  const looksLikeJson = fileName.toLowerCase().endsWith(".json") || /^[\[{]/.test(text);

  if (looksLikeJson) {
    try {
      const parsed = JSON.parse(text);
      const policyList = Array.isArray(parsed) ? parsed : [parsed];
      const normalizedPolicies = policyList.map((policy) =>
        normalizePolicyInput({
          ...policy,
          fileName,
          sourceType: "json"
        })
      );

      return {
        detectedFormat: "json",
        policies: normalizedPolicies,
        parsedRules: normalizedPolicies.map((policy) => ({
          type: "rule",
          ...policy
        }))
      };
    } catch (error) {
      if (fileName.toLowerCase().endsWith(".json")) {
        const parseError = new Error("The uploaded JSON policy file is invalid.");
        parseError.statusCode = 400;
        throw parseError;
      }
    }
  }

  const markdown = parseMarkdownDirectives(text, {
    policyName: input.policyName,
    fileName
  });

  return {
    detectedFormat: "markdown",
    policies: [
      normalizePolicyInput({
        policyName: input.policyName || fileName || "Markdown Policy",
        fileName,
        sourceType: "markdown",
        isMarkdown: true,
        content: text,
        parsedRules: markdown.parsedRules,
        autoHealThreshold: markdown.autoHealThreshold,
        active: true
      })
    ],
    parsedRules: markdown.previewItems
  };
}

function parseAutoHealThreshold(policies = []) {
  for (const policy of policies) {
    if (policy.autoHealThreshold) {
      return normalizeSeverity(policy.autoHealThreshold);
    }

    if (policy.isMarkdown && policy.content) {
      const match = policy.content.match(/Auto-Heal Threshold:\s*(low|medium|warning|high|critical)/i);

      if (match) {
        return normalizeSeverity(match[1]);
      }
    }
  }

  return "critical";
}

function extractExecutableRules(policies = []) {
  const executableRules = [];

  for (const rawPolicy of policies) {
    if (rawPolicy.active === false) {
      continue;
    }

    if (rawPolicy.isMarkdown) {
      for (const parsedRule of rawPolicy.parsedRules || []) {
        executableRules.push({
          ...normalizePolicyInput(parsedRule),
          policyId: rawPolicy._id || rawPolicy.id,
          sourcePolicyName: rawPolicy.policyName,
          createdBy: rawPolicy.createdBy
        });
      }

      continue;
    }

    executableRules.push({
      ...normalizePolicyInput(rawPolicy),
      policyId: rawPolicy._id || rawPolicy.id,
      sourcePolicyName: rawPolicy.policyName,
      createdBy: rawPolicy.createdBy
    });
  }

  return executableRules;
}

function matchesResource(policyResource, resource) {
  if (!policyResource) {
    return true;
  }

  const candidates = [resource.type, resource.service, resource.provider]
    .filter(Boolean)
    .map((value) => String(value).toLowerCase());

  return candidates.includes(String(policyResource).toLowerCase());
}

function matchesCondition(resource, condition = {}) {
  return Object.entries(condition).every(([key, expectedValue]) => resource[key] === expectedValue);
}

function evaluatePolicies(resources = [], policies = []) {
  const violations = [];
  const healThreshold = parseAutoHealThreshold(policies);
  const healLevel = severityOrder[healThreshold] || 4;
  const executableRules = extractExecutableRules(policies);

  for (const resource of resources) {
    for (const policy of executableRules) {
      if (!policy.active) {
        continue;
      }

      if (!matchesResource(policy.resource, resource) || !matchesCondition(resource, policy.condition)) {
        continue;
      }

      const severity = normalizeSeverity(policy.severity);
      const shouldHeal = (severityOrder[severity] || 0) >= healLevel;

      violations.push({
        id: `${resource.id}-${policy.policyId || policy.policyName}`,
        policyId: policy.policyId,
        policyName: policy.policyName,
        sourcePolicyName: policy.sourcePolicyName || policy.policyName,
        severity,
        riskScore: computeRiskScore(severity),
        action: policy.action,
        resourceId: resource.id,
        resourceName: resource.name,
        resourceType: resource.type,
        provider: resource.provider,
        description: `${resource.name} matched policy "${policy.policyName}"`,
        detectedAt: new Date().toISOString(),
        status: "open",
        autoHealed: false,
        shouldHeal,
        triggered: true,
        threshold: healThreshold
      });

      break;
    }
  }

  return violations;
}

module.exports = {
  computeRiskScore,
  evaluatePolicies,
  extractExecutableRules,
  normalizePolicyInput,
  parseAutoHealThreshold,
  parseConditionInput,
  parseMarkdownDirectives,
  prepareUploadedPolicies
};
