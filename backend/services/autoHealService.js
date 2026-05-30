const { Storage } = require("@google-cloud/storage");
const { hasCredentials } = require("./gcpScannerService");

async function makeBucketPrivate(bucketName, options = {}) {
  const serviceAccount = options.serviceAccount || null;
  const storage = new Storage({
    projectId: serviceAccount?.project_id || process.env.GCP_PROJECT_ID || undefined,
    credentials: serviceAccount || undefined
  });
  const bucket = storage.bucket(bucketName);
  const [policy] = await bucket.iam.getPolicy({ requestedPolicyVersion: 3 });

  policy.bindings = (policy.bindings || [])
    .map((binding) => ({
      ...binding,
      members: (binding.members || []).filter(
        (member) => member !== "allUsers" && member !== "allAuthenticatedUsers"
      )
    }))
    .filter((binding) => (binding.members || []).length > 0);

  await bucket.iam.setPolicy(policy);
}

async function autoHealViolation(violation, options = {}) {
  if (violation.action !== "make_private") {
    return {
      success: false,
      skipped: true,
      message: `Unsupported action: ${violation.action}`
    };
  }

  if (violation.provider !== "gcp") {
    return {
      success: true,
      simulated: true,
      resource: {
        public: false,
        autoHealed: true,
        status: "secure",
        activityLabel: `Auto-healed in ${String(violation.provider || "cloud").toUpperCase()} mock mode`
      }
    };
  }

  if (!hasCredentials(options)) {
    return {
      success: true,
      simulated: true,
      resource: {
        public: false,
        autoHealed: true,
        status: "secure",
        activityLabel: "Auto-healed in demo mode"
      }
    };
  }

  await makeBucketPrivate(violation.resourceName, options);

  return {
    success: true,
    simulated: false,
    resource: {
      public: false,
      autoHealed: true,
      status: "secure",
      activityLabel: "Auto-healed via IAM policy"
    }
  };
}

module.exports = {
  autoHealViolation
};
