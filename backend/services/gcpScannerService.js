const fs = require("fs");
const { Storage } = require("@google-cloud/storage");

function hasCredentials(options = {}) {
  if (options.serviceAccount && typeof options.serviceAccount === "object") {
    return true;
  }

  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  return Boolean(credentialsPath && fs.existsSync(credentialsPath));
}

function mockResources() {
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

function isPublicBinding(member) {
  return member === "allUsers" || member === "allAuthenticatedUsers";
}

async function bucketAccessSummary(bucket) {
  const [metadata] = await bucket.getMetadata();
  const [policy] = await bucket.iam.getPolicy({ requestedPolicyVersion: 3 });
  const bindings = policy.bindings || [];
  const publicBinding = bindings.find((binding) => (binding.members || []).some(isPublicBinding));
  const publicAccessPrevention = metadata?.iamConfiguration?.publicAccessPrevention;

  return {
    public: publicAccessPrevention === "enforced" ? false : Boolean(publicBinding),
    region: metadata.location?.toLowerCase() || "global"
  };
}

async function scanGCPResources(options = {}) {
  if (!hasCredentials(options)) {
    return {
      mode: "demo",
      resources: mockResources()
    };
  }

  try {
    const serviceAccount = options.serviceAccount || null;
    const storage = new Storage({
      projectId: serviceAccount?.project_id || process.env.GCP_PROJECT_ID || undefined,
      credentials: serviceAccount || undefined
    });
    const [buckets] = await storage.getBuckets();
    const resources = [];

    for (const bucket of buckets) {
      const summary = await bucketAccessSummary(bucket);

      resources.push({
        id: `gcp-${bucket.name}`,
        name: bucket.name,
        provider: "gcp",
        service: "storage",
        type: "storage",
        cloudLabel: "GCP",
        region: summary.region,
        public: summary.public,
        autoHealed: false,
        status: summary.public ? "warning" : "secure",
        activityLabel: summary.public ? "Public IAM binding" : "Policy verified",
        lastActivity: new Date().toISOString()
      });
    }

    return {
      mode: "live",
      resources
    };
  } catch (error) {
    const hint = error.message.includes("credential") 
      ? "Check if GOOGLE_APPLICATION_CREDENTIALS in .env points to a valid JSON file."
      : error.message;
    return {
      mode: "demo",
      resources: mockResources(),
      error: `GCP Connection Failed: ${hint}`
    };
  }
}

module.exports = {
  hasCredentials,
  scanGCPResources
};
