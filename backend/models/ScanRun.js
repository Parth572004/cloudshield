const mongoose = require("mongoose");

const scanRunSchema = new mongoose.Schema(
  {
    startedAt: {
      type: Date,
      required: true
    },
    completedAt: {
      type: Date,
      required: true
    },
    mode: {
      type: String,
      enum: ["live", "demo", "disconnected"],
      default: "demo"
    },
    resources: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },
    violations: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },
    healedActions: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },
    summary: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    initiatedBy: {
      type: String,
      default: "system"
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("ScanRun", scanRunSchema);
