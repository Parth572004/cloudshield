const mongoose = require("mongoose");

const logSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      default: "system"
    },
    timestamp: {
      type: Date,
      default: Date.now
    },
    category: {
      type: String,
      required: true,
      trim: true
    },
    level: {
      type: String,
      enum: ["info", "warning", "critical", "success", "error"],
      required: true
    },
    message: {
      type: String,
      required: true,
      trim: true
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    versionKey: false
  }
);

module.exports = mongoose.model("Log", logSchema);
