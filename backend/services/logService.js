const store = require("./storeService");

async function logEvent({ userId, category = "system", level = "info", message, metadata = {} }) {
  return store.addLog({
    userId,
    timestamp: new Date(),
    category,
    level,
    message,
    metadata
  });
}

module.exports = {
  logEvent
};
