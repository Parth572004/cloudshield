const severityRiskMap = {
  critical: "high",
  warning: "medium",
  high: "high",
  medium: "medium",
  low: "low"
};

const severityOrder = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1
};

function normalizePolicyInput(input) {
  if (input.isMarkdown) {
    return {
      policyName: input.policyName,
      isMarkdown: true,
      content: input.content,
      active: true
    };
  }

  return {
    policyName: input.policyName || input.policy_name,
    resource: String(input.resource || "").trim().toLowerCase(),
    condition: input.condition || {},
    action: input.action || "make_private",
    severity: String(input.severity || "warning").trim().toLowerCase(),
    active: input.active !== false
  };
}

function computeRiskScore(severity) {
  return severityRiskMap[severity] || "medium";
}

function parseAutoHealThreshold(policies) {
  for (const policy of policies) {
    if (policy.isMarkdown && policy.content) {
      const match = policy.content.match(/Auto-Heal Threshold:\s*(low|medium|high|critical)/i);
      if (match) {
        return match[1].toLowerCase();
      }
    }
  }
  return "critical"; // Default to only critical if no policy overrides it
}

function matchesResource(policyResource, resource) {
  if (!policyResource) {
    return true;
  }

  const candidates = [
    resource.type,
    resource.service,
    resource.provider
  ]
    .filter(Boolean)
    .map((value) => String(value).toLowerCase());

  return candidates.includes(String(policyResource).toLowerCase());
}

function matchesCondition(resource, condition = {}) {
  return Object.entries(condition).every(([key, expectedValue]) => resource[key] === expectedValue);
}

function evaluatePolicies(resources, policies) {
  const violations = [];
  const healThreshold = parseAutoHealThreshold(policies);
  const healLevel = severityOrder[healThreshold] || 4;

  for (const resource of resources) {
    for (const rawPolicy of policies) {
      if (rawPolicy.isMarkdown) continue; // Skip raw text policies in direct matching

      const policy = normalizePolicyInput(rawPolicy);

      if (!policy.active) {
        continue;
      }

      if (!matchesResource(policy.resource, resource) || !matchesCondition(resource, policy.condition)) {
        continue;
      }

      const severity = policy.severity;
      const shouldHeal = (severityOrder[severity] || 0) >= healLevel;

      violations.push({
        id: `${resource.id}-${rawPolicy._id || rawPolicy.id || policy.policyName}`,
        policyId: rawPolicy._id || rawPolicy.id,
        policyName: policy.policyName,
        severity: severity,
        riskScore: computeRiskScore(severity),
        action: policy.action,
        resourceId: resource.id,
        resourceName: resource.name,
        resourceType: resource.type,
        provider: resource.provider,
        description: `${resource.name} is violating "${policy.policyName}" policy (${policy.resource} condition: ${JSON.stringify(policy.condition)})`,
        detectedAt: new Date().toISOString(),
        status: "open",
        autoHealed: false,
        shouldHeal: shouldHeal
      });

      // Once a resource is flagged, we stop for this resource to avoid spam
      break;
    }
  }

  return violations;
}

module.exports = {
  computeRiskScore,
  evaluatePolicies,
  normalizePolicyInput,
  parseAutoHealThreshold
};