const { Storage } = require("@google-cloud/storage");
const { hasCredentials } = require("./gcpScannerService");

async function makeBucketPrivate(bucketName) {
  const storage = new Storage({
    projectId: process.env.GCP_PROJECT_ID || undefined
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

async function autoHealViolation(violation) {
  if (violation.action !== "make_private") {
    return {
      success: false,
      skipped: true,
      message: `Unsupported action: ${violation.action}`
    };
  }

  if (!hasCredentials()) {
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

  await makeBucketPrivate(violation.resourceName);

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
