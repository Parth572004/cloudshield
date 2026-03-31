const { getCurrentScan, getScanSession, startScan } = require("../services/scanService");

async function simulateScan(req, res, next) {
  try {
    const result = await startScan({
      userId: req.user.id
    });

    res.json({
      message: result.session?.status === "running" ? "Scan session started." : "Scan finished.",
      started: result.started,
      session: result.session,
      scan: result.scan
    });
  } catch (error) {
    next(error);
  }
}

async function getResources(req, res, next) {
  try {
    const scan = await getCurrentScan(req.user.id);

    res.json({
      mode: scan.mode,
      lastScanAt: scan.completedAt,
      resources: scan.resources
    });
  } catch (error) {
    next(error);
  }
}

async function getAlerts(req, res, next) {
  try {
    const scan = await getCurrentScan(req.user.id);

    res.json({
      lastScanAt: scan.completedAt,
      alerts: scan.violations
    });
  } catch (error) {
    next(error);
  }
}

async function getSession(req, res, next) {
  try {
    res.json({
      session: getScanSession(req.user.id)
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAlerts,
  getResources,
  getSession,
  simulateScan
};
