const mongoose = require("mongoose");

const settingSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      unique: true
    },
    autoHealEnabled: {
      type: Boolean,
      default: true
    },
    realTimeAlerting: {
      type: Boolean,
      default: true
    },
    extendedAuditLogs: {
      type: Boolean,
      default: false
    },
    selectedCloudProvider: {
      type: String,
      default: "gcp"
    },
    onboardingComplete: {
      type: Boolean,
      default: false
    },
    organizationDomain: {
      type: String,
      default: "https://cloudshield.io/org/enterprise-alpha"
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Setting", settingSchema);
