const express = require("express");
const { getAlerts, getResources, getSession, simulateScan } = require("../controllers/scanController");

const router = express.Router();

router.post("/simulate", simulateScan);
router.get("/session", getSession);
router.get("/resources", getResources);
router.get("/alerts", getAlerts);

module.exports = router;
