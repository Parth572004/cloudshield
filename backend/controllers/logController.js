const store = require("../services/storeService");

async function getLogs(req, res, next) {
  try {
    const limit = Number(req.query.limit || 100);
    const logs = await store.getLogs(req.user.id, limit);
    res.json({ logs });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getLogs
};
