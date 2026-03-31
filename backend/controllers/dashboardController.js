const store = require("../services/storeService");
const { buildOverview, getCurrentScan } = require("../services/scanService");

async function getOverview(req, res, next) {
  try {
    const scan = await getCurrentScan(req.user.id);
    const policies = await store.getPolicies();
    const logs = await store.getLogs(req.user.id, 5);
    const overview = buildOverview(scan, policies, logs);

    res.json({
      overview,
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
