const store = require("../services/storeService");
const { sanitizeUser } = require("../services/authService");
const { buildOverview, getCurrentScan } = require("../services/scanService");

async function getOverview(req, res, next) {
  try {
    const scan = await getCurrentScan(req.user.id);
    const policies = await store.getPolicies(req.user.id);
    const logs = await store.getLogs(req.user.id, 5);
    const user = await store.findUserById(req.user.id);
    const overview = buildOverview(scan, policies, logs);

    res.json({
      overview,
      user: user ? sanitizeUser(user) : null,
      recentLogs: logs,
      latestViolations: scan.violations.slice(0, 5),
      resources: scan.resources.slice(0, 5)
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getOverview
};
