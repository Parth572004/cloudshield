const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { connectDB } = require("./config/db");
const authMiddleware = require("./middleware/authMiddleware");
const errorHandler = require("./middleware/errorHandler");
const store = require("./services/storeService");
const authRoutes = require("./routes/authRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const scanRoutes = require("./routes/scanRoutes");
const policyRoutes = require("./routes/policyRoutes");
const logRoutes = require("./routes/logRoutes");
const settingsRoutes = require("./routes/settingsRoutes");

const app = express();
const port = 5000;

app.use(
  cors({
    origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
    credentials: true
  })
);
app.use(
  helmet({
    crossOriginResourcePolicy: false
  })
);
app.use(express.json({ limit: "4mb" }));

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok"
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/dashboard", authMiddleware, dashboardRoutes);
app.use("/api/scans", authMiddleware, scanRoutes);
app.use("/api/policies", authMiddleware, policyRoutes);
app.use("/api/policy", authMiddleware, policyRoutes);
app.use("/api/logs", authMiddleware, logRoutes);
app.use("/api/settings", authMiddleware, settingsRoutes);

app.use(errorHandler);

async function startServer() {
  await connectDB();
  await store.ensureDefaults();

  app.listen(port, () => {
    console.info(`CloudShield backend running on http://localhost:${port}`);
  });
}

startServer();
