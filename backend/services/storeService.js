const { randomUUID } = require("crypto");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Policy = require("../models/Policy");
const Log = require("../models/Log");
const Setting = require("../models/Setting");
const ScanRun = require("../models/ScanRun");
const { isMongoConnected } = require("../config/db");
const { getSeedAccountConfigs } = require("../config/appProfiles");

const defaultPolicy = {
  policyName: "No Public Bucket",
  resource: "storage",
  condition: {
    public: true
  },
  action: "make_private",
  severity: "critical",
  active: true,
  createdBy: "system"
};

const memoryStore = {
  users: [],
  policies: [],
  logs: [],
  settings: [],
  scanRuns: []
};

function clone(value) {
  if (value === null || typeof value === "undefined") {
    return value;
  }

  return JSON.parse(JSON.stringify(value));
}

function createId() {
  return randomUUID();
}

function normalizeDoc(doc) {
  if (!doc) {
    return null;
  }

  if (typeof doc.toObject === "function") {
    return doc.toObject();
  }

  return clone(doc);
}

function normalizeEmail(email = "") {
  return String(email).trim().toLowerCase();
}

function defaultSettings(userId, accountOrUser = "standard", includeId = true) {
  const accountType = typeof accountOrUser === "string" ? accountOrUser : accountOrUser?.accountType || "standard";
  const isDemo = accountType === "demo";
  const selectedCloudProvider =
    typeof accountOrUser === "object" && accountOrUser?.cloudProvider
      ? accountOrUser.cloudProvider
      : "gcp";
  const settings = {
    userId,
    autoHealEnabled: true,
    realTimeAlerting: true,
    extendedAuditLogs: isDemo,
    selectedCloudProvider,
    onboardingComplete: isDemo || Boolean(accountOrUser?.cloudConnected),
    organizationDomain: isDemo
      ? "https://cloudshield.io/org/demo-command-center"
      : "https://cloudshield.io/org/connect-your-cloud",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (includeId) {
    settings._id = createId();
  }

  return settings;
}

async function ensurePolicyDefaults() {
  if (isMongoConnected()) {
    const count = await Policy.countDocuments();

    if (count === 0) {
      await Policy.create(defaultPolicy);
    }

    return;
  }

  if (memoryStore.policies.length === 0) {
    memoryStore.policies.push({
      _id: createId(),
      ...clone(defaultPolicy),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  }
}

async function upsertSeedUser(account) {
  const payload = {
    name: account.name,
    email: normalizeEmail(account.email),
    passwordHash: await bcrypt.hash(account.password, 10),
    accountType: account.accountType,
    seeded: true,
    cloudProvider: account.cloudProvider || null,
    cloudConfigEncrypted: account.cloudConfigEncrypted || null,
    cloudConnected: Boolean(account.cloudConnected),
    cloudConnectedAt: account.cloudConnected ? new Date() : null,
    cloudConnectionMode: account.cloudConnectionMode || null
  };

  if (isMongoConnected()) {
    const existingUser = await User.findOne({ email: payload.email });

    if (existingUser) {
      await User.updateOne(
        { _id: existingUser._id },
        {
          $set: payload
        }
      );

      return User.findById(existingUser._id).lean();
    }

    const user = await User.create(payload);
    return normalizeDoc(user);
  }

  const existingIndex = memoryStore.users.findIndex((entry) => entry.email === payload.email);
  const nextUser = {
    _id: existingIndex >= 0 ? memoryStore.users[existingIndex]._id : createId(),
    ...payload,
    createdAt: existingIndex >= 0 ? memoryStore.users[existingIndex].createdAt : new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (existingIndex >= 0) {
    memoryStore.users[existingIndex] = nextUser;
  } else {
    memoryStore.users.push(nextUser);
  }

  return clone(nextUser);
}

async function ensureSettingsForUser(user) {
  const userId = String(user._id);

  if (isMongoConnected()) {
    const existingSettings = await Setting.findOne({ userId }).lean();

    if (existingSettings) {
      return existingSettings;
    }

    const settings = await Setting.create(defaultSettings(userId, user, false));
    return normalizeDoc(settings);
  }

  const existingIndex = memoryStore.settings.findIndex((entry) => entry.userId === userId);

  if (existingIndex >= 0) {
    return clone(memoryStore.settings[existingIndex]);
  }

  const settings = defaultSettings(userId, user);
  memoryStore.settings.push(settings);
  return clone(settings);
}

async function ensureDefaults() {
  await ensurePolicyDefaults();

  const seededUsers = [];

  for (const account of getSeedAccountConfigs()) {
    const user = await upsertSeedUser(account);
    seededUsers.push(user);
  }

  for (const user of seededUsers) {
    await ensureSettingsForUser(user);
  }
}

async function createUser(payload) {
  const normalizedPayload = {
    ...payload,
    email: normalizeEmail(payload.email),
    accountType: payload.accountType || "standard",
    seeded: Boolean(payload.seeded),
    cloudProvider: payload.cloudProvider || null,
    cloudConfigEncrypted: payload.cloudConfigEncrypted || null,
    cloudConnected: Boolean(payload.cloudConnected),
    cloudConnectedAt: payload.cloudConnected ? payload.cloudConnectedAt || new Date().toISOString() : null,
    cloudConnectionMode: payload.cloudConnectionMode || null
  };

  if (isMongoConnected()) {
    const user = await User.create(normalizedPayload);
    return normalizeDoc(user);
  }

  const user = {
    _id: createId(),
    ...normalizedPayload,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  memoryStore.users.push(user);
  return clone(user);
}

async function findUserByEmail(email) {
  const normalizedEmail = normalizeEmail(email);

  if (isMongoConnected()) {
    return User.findOne({ email: normalizedEmail }).lean();
  }

  const user = memoryStore.users.find((entry) => entry.email === normalizedEmail);
  return clone(user);
}

async function findUserById(id) {
  if (isMongoConnected()) {
    return User.findById(id).lean();
  }

  const user = memoryStore.users.find((entry) => entry._id === id);
  return clone(user);
}

async function updateUser(userId, updates = {}) {
  const nextUpdates = {
    ...updates,
    updatedAt: new Date().toISOString()
  };

  if (Object.prototype.hasOwnProperty.call(nextUpdates, "email")) {
    nextUpdates.email = normalizeEmail(nextUpdates.email);
  }

  if (isMongoConnected()) {
    return User.findByIdAndUpdate(
      userId,
      {
        $set: nextUpdates
      },
      {
        new: true
      }
    ).lean();
  }

  const existingIndex = memoryStore.users.findIndex((entry) => entry._id === userId);

  if (existingIndex < 0) {
    return null;
  }

  memoryStore.users[existingIndex] = {
    ...memoryStore.users[existingIndex],
    ...nextUpdates
  };

  return clone(memoryStore.users[existingIndex]);
}

function sortPoliciesForUser(policies, userId) {
  return policies.sort((left, right) => {
    const leftOwned = userId && String(left.createdBy) === String(userId);
    const rightOwned = userId && String(right.createdBy) === String(userId);

    if (leftOwned !== rightOwned) {
      return leftOwned ? -1 : 1;
    }

    return new Date(right.createdAt || 0).getTime() - new Date(left.createdAt || 0).getTime();
  });
}

async function getPolicies(userId) {
  await ensurePolicyDefaults();

  if (isMongoConnected()) {
    const filters = {
      active: true
    };

    if (userId) {
      filters.createdBy = { $in: [String(userId), "system"] };
    }

    const policies = await Policy.find(filters).lean();
    return sortPoliciesForUser(policies, userId);
  }

  const policies = memoryStore.policies.filter((policy) => {
    if (policy.active === false) {
      return false;
    }

    if (!userId) {
      return true;
    }

    return String(policy.createdBy) === String(userId) || policy.createdBy === "system";
  });

  return clone(sortPoliciesForUser(policies, userId));
}

async function createPolicy(payload) {
  if (isMongoConnected()) {
    const policy = await Policy.create(payload);
    return normalizeDoc(policy);
  }

  const policy = {
    _id: createId(),
    ...payload,
    active: payload.active !== false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  memoryStore.policies.unshift(policy);
  return clone(policy);
}

async function getSettings(userId) {
  if (isMongoConnected()) {
    let settings = await Setting.findOne({ userId }).lean();

    if (!settings) {
      const user = await findUserById(userId);
      settings = await Setting.create(defaultSettings(userId, user, false));
      return normalizeDoc(settings);
    }

    return settings;
  }

  let settings = memoryStore.settings.find((entry) => entry.userId === userId);

  if (!settings) {
    const user = await findUserById(userId);
    settings = defaultSettings(userId, user);
    memoryStore.settings.push(settings);
  }

  return clone(settings);
}

async function saveSettings(userId, updates) {
  const current = await getSettings(userId);
  const next = {
    ...current,
    ...updates,
    userId,
    updatedAt: new Date().toISOString()
  };

  delete next._id;

  if (isMongoConnected()) {
    return Setting.findOneAndUpdate(
      { userId },
      {
        $set: next
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true
      }
    ).lean();
  }

  memoryStore.settings = memoryStore.settings.filter((entry) => entry.userId !== userId);
  memoryStore.settings.push(next);
  return clone(next);
}

async function addLog(entry) {
  const payload = {
    userId: entry.userId || "system",
    timestamp: entry.timestamp || new Date(),
    category: entry.category || "system",
    level: entry.level || "info",
    message: entry.message,
    metadata: entry.metadata || {}
  };

  if (isMongoConnected()) {
    const log = await Log.create(payload);
    return normalizeDoc(log);
  }

  const log = {
    _id: createId(),
    ...payload
  };

  memoryStore.logs.unshift(log);
  return clone(log);
}

async function getLogs(userId, limit = 100) {
  if (isMongoConnected()) {
    return Log.find({ userId }).sort({ timestamp: -1 }).limit(limit).lean();
  }

  return clone(memoryStore.logs.filter((entry) => entry.userId === userId).slice(0, limit));
}

async function saveScanRun(scanRun) {
  if (isMongoConnected()) {
    const saved = await ScanRun.create(scanRun);
    return normalizeDoc(saved);
  }

  const record = {
    _id: createId(),
    ...scanRun,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  memoryStore.scanRuns.unshift(record);
  return clone(record);
}

async function getLatestScan(userId) {
  if (isMongoConnected()) {
    return ScanRun.findOne({ initiatedBy: userId }).sort({ startedAt: -1 }).lean();
  }

  return clone(memoryStore.scanRuns.find((entry) => entry.initiatedBy === userId) || null);
}

module.exports = {
  addLog,
  createPolicy,
  createUser,
  ensureDefaults,
  findUserByEmail,
  findUserById,
  getLatestScan,
  getLogs,
  getPolicies,
  getSettings,
  updateUser,
  saveScanRun,
  saveSettings
};
