const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const store = require("./storeService");
const {
  encryptCloudConfig,
  getUserCloudProfile,
  normalizeCloudConfigForStorage,
  normalizeCloudProvider,
  testCloudConnection
} = require("./cloudService");

function jwtSecret() {
  return process.env.JWT_SECRET || "cloudshield-demo-secret";
}

function sanitizeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    accountType: user.accountType || "standard",
    ...getUserCloudProfile(user)
  };
}

function createToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      name: user.name,
      accountType: user.accountType || "standard",
      cloudProvider: user.cloudProvider || null,
      cloudConnected: Boolean(user.cloudConnected)
    },
    jwtSecret(),
    {
      expiresIn: "7d"
    }
  );
}

async function registerUser({ name, email, password, cloudProvider, cloudConfig }) {
  const existingUser = await store.findUserByEmail(email);

  if (existingUser) {
    const error = new Error("An account already exists for this email.");
    error.statusCode = 409;
    throw error;
  }

  const normalizedProvider = normalizeCloudProvider(cloudProvider);
  const normalizedCloudConfig = normalizeCloudConfigForStorage(normalizedProvider, cloudConfig || {});
  const connection = await testCloudConnection(normalizedProvider, normalizedCloudConfig);
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await store.createUser({
    name,
    email,
    passwordHash,
    accountType: "standard",
    cloudProvider: normalizedProvider,
    cloudConfigEncrypted: encryptCloudConfig(normalizedCloudConfig),
    cloudConnected: connection.success,
    cloudConnectedAt: connection.success ? new Date().toISOString() : null,
    cloudConnectionMode: connection.mode || null
  });

  return {
    user: sanitizeUser(user),
    token: createToken(user),
    cloudConnection: connection
  };
}

async function loginUser({ email, password }) {
  const user = await store.findUserByEmail(email);

  if (!user) {
    const error = new Error("Invalid email or password.");
    error.statusCode = 401;
    throw error;
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);

  if (!passwordMatches) {
    const error = new Error("Invalid email or password.");
    error.statusCode = 401;
    throw error;
  }

  return {
    user: sanitizeUser(user),
    token: createToken(user)
  };
}

module.exports = {
  loginUser,
  registerUser,
  sanitizeUser
};
