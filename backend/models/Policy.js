const mongoose = require("mongoose");

const policySchema = new mongoose.Schema(
  {
    policyName: {
      type: String,
      required: true,
      trim: true
    },
    resource: {
      type: String,
      required: true,
      trim: true,
      lowercase: true
    },
    condition: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    action: {
      type: String,
      required: true,
      trim: true
    },
    severity: {
      type: String,
      enum: ["critical", "warning"],
      required: true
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
