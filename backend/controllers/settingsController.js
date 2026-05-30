const store = require("../services/storeService");
const { sanitizeUser } = require("../services/authService");
const {
  encryptCloudConfig,
  normalizeCloudConfigForStorage,
  normalizeCloudProvider,
  testCloudConnection
} = require("../services/cloudService");
const { logEvent } = require("../services/logService");

async function getSettings(req, res, next) {
  try {
    const [settings, user] = await Promise.all([store.getSettings(req.user.id), store.findUserById(req.user.id)]);
    res.json({
      settings,
      user: user ? sanitizeUser(user) : null
    });
  } catch (error) {
    next(error);
  }
}

async function updateSettings(req, res, next) {
  try {
    const allowedUpdates = {
      autoHealEnabled: req.body.autoHealEnabled,
      realTimeAlerting: req.body.realTimeAlerting,
      extendedAuditLogs: req.body.extendedAuditLogs,
      selectedCloudProvider: req.body.selectedCloudProvider,
      onboardingComplete: req.body.onboardingComplete
    };

    Object.keys(allowedUpdates).forEach((key) => {
      if (typeof allowedUpdates[key] === "undefined") {
        delete allowedUpdates[key];
      }
    });

    let user = await store.findUserById(req.user.id);
    let cloudConnection = null;

    if (req.body.cloudProvider || req.body.cloudConfig) {
      const provider = normalizeCloudProvider(req.body.cloudProvider || user?.cloudProvider);
      const cloudConfig = normalizeCloudConfigForStorage(provider, req.body.cloudConfig || {});
      cloudConnection = await testCloudConnection(provider, cloudConfig);

      user = await store.updateUser(req.user.id, {
        cloudProvider: provider,
        cloudConfigEncrypted: encryptCloudConfig(cloudConfig),
        cloudConnected: cloudConnection.success,
        cloudConnectedAt: cloudConnection.success ? new Date().toISOString() : null,
        cloudConnectionMode: cloudConnection.mode || null
      });

      allowedUpdates.selectedCloudProvider = provider;
    }

    const settings = await store.saveSettings(req.user.id, allowedUpdates);

    await logEvent({
      userId: req.user.id,
      category: "settings",
      level: "success",
      message: "settings updated",
      metadata: {
        ...allowedUpdates,
        cloudProvider: user?.cloudProvider || null
      }
    });

    res.json({
      settings,
      user: user ? sanitizeUser(user) : null,
      cloudConnection
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getSettings,
  updateSettings
};
