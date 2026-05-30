const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    passwordHash: {
      type: String,
      required: true
    },
    accountType: {
      type: String,
      enum: ["standard", "demo"],
      default: "standard"
    },
    seeded: {
      type: Boolean,
      default: false
    },
    cloudProvider: {
      type: String,
      trim: true,
      lowercase: true
    },
    cloudConfigEncrypted: {
      type: String
    },
    cloudConnected: {
      type: Boolean,
      default: false
    },
    cloudConnectedAt: {
      type: Date
    },
    cloudConnectionMode: {
      type: String,
      trim: true,
      lowercase: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("User", userSchema);
