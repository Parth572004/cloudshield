const crypto = require("crypto");
const { scanGCPResources } = require("./gcpScannerService");

const PROVIDER_LABELS = {
  aws: "AWS",
  gcp: "GCP",
  azure: "Azure"
};

function clone(value) {
  if (value === null || typeof value === "undefined") {
    return value;
  }

  return JSON.parse(JSON.stringify(value));
}

function normalizeCloudProvider(value = "") {
  const normalized = String(value || "").trim().toLowerCase();

  if (!["aws", "gcp", "azure"].includes(normalized)) {
    return null;
  }

  return normalized;
}

function parseJsonMaybe(value, fieldName) {
  if (typeof value === "object" && value !== null) {
    return clone(value);
  }

  if (typeof value !== "string" || !value.trim()) {
    const error = new Error(`${fieldName} is required.`);
    error.statusCode = 400;
    throw error;
  }

  try {
    return JSON.parse(value);
  } catch (error) {
    const parseError = new Error(`${fieldName} must be valid JSON.`);
    parseError.statusCode = 400;
    throw parseError;
  }
}

function normalizeCloudConfigForStorage(provider, rawConfig = {}) {
  const normalizedProvider = normalizeCloudProvider(provider);

  if (!normalizedProvider) {
    const error = new Error("A supported cloud provider is required.");
    error.statusCode = 400;
    throw error;
  }

  if (normalizedProvider === "aws") {
    const accessKey = String(rawConfig.accessKey || "").trim();
    const secretKey = String(rawConfig.secretKey || "").trim();
    const region = String(rawConfig.region || "").trim();

    if (!accessKey || !secretKey || !region) {
      const error = new Error("AWS credentials require access key, secret key, and region.");
      error.statusCode = 400;
      throw error;
    }

    return {
      accessKey,
      secretKey,
      region
    };
  }

  if (normalizedProvider === "gcp") {
    const serviceAccount = parseJsonMaybe(
      rawConfig.serviceAccountJson || rawConfig.serviceAccount || rawConfig.credentials,
      "Service Account JSON"
    );

    if (!serviceAccount.client_email || !serviceAccount.private_key || !serviceAccount.project_id) {
      const error = new Error("GCP Service Account JSON must include client_email, private_key, and project_id.");
      error.statusCode = 400;
      throw error;
    }

    return {
      serviceAccount
    };
  }

  const tenantId = String(rawConfig.tenantId || "").trim();
  const clientId = String(rawConfig.clientId || "").trim();
  const clientSecret = String(rawConfig.clientSecret || "").trim();
  const subscriptionId = String(rawConfig.subscriptionId || "").trim();

  if (!tenantId || !clientId || !clientSecret || !subscriptionId) {
    const error = new Error("Azure credentials require tenant ID, client ID, client secret, and subscription ID.");
    error.statusCode = 400;
    throw error;
  }

  return {
    tenantId,
    clientId,
    clientSecret,
    subscriptionId
  };
}

function encryptionKey() {
  return crypto
    .createHash("sha256")
    .update(process.env.CLOUD_CONFIG_SECRET || process.env.JWT_SECRET || "cloudshield-demo-secret")
    .digest();
}

function encryptCloudConfig(config) {
  if (!config) {
    return null;
  }

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(config), "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [iv.toString("base64"), authTag.toString("base64"), encrypted.toString("base64")].join(".");
}

function decryptCloudConfig(payload) {
  if (!payload) {
    return null;
  }

  try {
    const [ivB64, authTagB64, encryptedB64] = String(payload).split(".");
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      encryptionKey(),
      Buffer.from(ivB64, "base64")
    );
    decipher.setAuthTag(Buffer.from(authTagB64, "base64"));

    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encryptedB64, "base64")),
      decipher.final()
    ]);

    return JSON.parse(decrypted.toString("utf8"));
  } catch (error) {
    return null;
  }
}

function maskValue(value = "", visibleChars = 4) {
  const text = String(value || "");

  if (!text) {
    return "";
  }

  if (text.length <= visibleChars) {
    return "*".repeat(text.length);
  }

  return `${"*".repeat(Math.max(4, text.length - visibleChars))}${text.slice(-visibleChars)}`;
}

function summarizeCloudConfig(provider, config) {
  const normalizedProvider = normalizeCloudProvider(provider);

  if (!normalizedProvider) {
    return null;
  }

  if (normalizedProvider === "aws") {
    return {
      accessKey: maskValue(config?.accessKey),
      region: config?.region || ""
    };
  }

  if (normalizedProvider === "gcp") {
    return {
      clientEmail: config?.serviceAccount?.client_email || "",
      projectId: config?.serviceAccount?.project_id || ""
    };
  }

  return {
    tenantId: maskValue(config?.tenantId),
    clientId: maskValue(config?.clientId),
    subscriptionId: maskValue(config?.subscriptionId)
  };
}

async function testCloudConnection(provider, config) {
  const normalizedProvider = normalizeCloudProvider(provider);

  if (!normalizedProvider) {
    const error = new Error("A supported cloud provider is required.");
    error.statusCode = 400;
    throw error;
  }

  if (normalizedProvider === "gcp") {
    return {
      success: true,
      simulated: true,
      mode: "live",
      message: `Accepted ${config?.serviceAccount?.project_id || "project"} service account for GCP scanning.`
    };
  }

  return {
    success: true,
    simulated: true,
    mode: "mock",
    message: `${PROVIDER_LABELS[normalizedProvider]} mock scanner is ready.`
  };
}

function normalizeResource(provider, resource = {}) {
  const normalizedProvider = normalizeCloudProvider(provider) || String(resource.provider || "").toLowerCase() || "gcp";
  const providerLabel = PROVIDER_LABELS[normalizedProvider] || normalizedProvider.toUpperCase();
  const publicValue = Boolean(resource.public);

  return {
    id: resource.id || `${normalizedProvider}-${crypto.randomUUID()}`,
    name: resource.name || `${providerLabel.toLowerCase()}-resource`,
    provider: normalizedProvider,
    service: resource.service || resource.type || "resource",
    type: resource.type || resource.service || "resource",
    cloudLabel: resource.cloudLabel || providerLabel,
    region: resource.region || "global",
    public: publicValue,
    autoHealed: Boolean(resource.autoHealed),
    status: resource.status || (publicValue ? "warning" : "secure"),
    activityLabel: resource.activityLabel || (publicValue ? "Public exposure detected" : "Policy verified"),
    lastActivity: resource.lastActivity || new Date().toISOString()
  };
}

function mockAwsResources() {
  const now = new Date();

  return [
    normalizeResource("aws", {
      id: "aws-demo-public-bucket",
      name: "cloudshield-aws-public-assets",
      service: "storage",
      type: "storage",
      region: "us-east-1",
      public: true,
      activityLabel: "Public bucket ACL"
    }),
    normalizeResource("aws", {
      id: "aws-demo-private-bucket",
      name: "cloudshield-aws-private-archive",
      service: "storage",
      type: "storage",
      region: "us-west-2",
      public: false,
      lastActivity: new Date(now.getTime() - 12 * 60 * 1000).toISOString(),
      activityLabel: "SSE-S3 enforced"
    })
  ];
}

function mockAzureResources() {
  const now = new Date();

  return [
    normalizeResource("azure", {
      id: "azure-demo-public-container",
      name: "cloudshield-azure-public-container",
      service: "storage",
      type: "storage",
      region: "centralindia",
      public: true,
      activityLabel: "Anonymous blob access enabled"
    }),
    normalizeResource("azure", {
      id: "azure-demo-private-container",
      name: "cloudshield-azure-private-logs",
      service: "storage",
      type: "storage",
      region: "eastus2",
      public: false,
      lastActivity: new Date(now.getTime() - 8 * 60 * 1000).toISOString(),
      activityLabel: "Private endpoint enforced"
    })
  ];
}

async function scanAWS() {
  return {
    mode: "mock",
    resources: mockAwsResources()
  };
}

async function scanAzure() {
  return {
    mode: "mock",
    resources: mockAzureResources()
  };
}

async function scanGCP(config) {
  const output = await scanGCPResources({
    serviceAccount: config?.serviceAccount
  });

  return {
    ...output,
    resources: (output.resources || []).map((resource) => normalizeResource("gcp", resource))
  };
}

function getUserCloudProfile(user) {
  const provider = normalizeCloudProvider(user?.cloudProvider);
  const config = decryptCloudConfig(user?.cloudConfigEncrypted);

  return {
    cloudProvider: provider,
    cloudConnected: Boolean(user?.cloudConnected),
    cloudConnectionMode: user?.cloudConnectionMode || (provider === "gcp" ? "live" : provider ? "mock" : null),
    cloudConfigSummary: summarizeCloudConfig(provider, config),
    providerLabel: provider ? PROVIDER_LABELS[provider] : null
  };
}

module.exports = {
  PROVIDER_LABELS,
  decryptCloudConfig,
  encryptCloudConfig,
  getUserCloudProfile,
  normalizeCloudConfigForStorage,
  normalizeCloudProvider,
  normalizeResource,
  scanAWS,
  scanAzure,
  scanGCP,
  summarizeCloudConfig,
  testCloudConnection
};
