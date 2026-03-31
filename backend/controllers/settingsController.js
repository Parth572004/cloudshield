const store = require("../services/storeService");
const { logEvent } = require("../services/logService");

async function getSettings(req, res, next) {
  try {
    const settings = await store.getSettings(req.user.id);
    res.json({ settings });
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

    const settings = await store.saveSettings(req.user.id, allowedUpdates);

    await logEvent({
      userId: req.user.id,
      category: "settings",
      level: "success",
      message: "settings updated",
      metadata: allowedUpdates
    });

    res.json({ settings });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getSettings,
  updateSettings
};
