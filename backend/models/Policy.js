const mongoose = require("mongoose");

const policySchema = new mongoose.Schema(
  {
    policyName: {
      type: String,
      required: true,
      trim: true
    },
    fileName: {
      type: String,
      trim: true
    },
    sourceType: {
      type: String,
      trim: true,
      lowercase: true,
      default: "json"
    },
    isMarkdown: {
      type: Boolean,
      default: false
    },
    content: {
      type: String
    },
    resource: {
      type: String,
      trim: true,
      lowercase: true
    },
    condition: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    action: {
      type: String,
      trim: true
    },
    severity: {
      type: String,
      enum: ["critical", "high", "medium", "low", "warning"],
      default: "warning"
    },
    parsedRules: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },
    autoHealThreshold: {
      type: String,
      enum: ["critical", "high", "medium", "low", "warning"]
    },
    active: {
      type: Boolean,
      default: true
    },
    createdBy: {
      type: String,
      default: "system"
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Policy", policySchema);
