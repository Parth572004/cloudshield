const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const store = require("./storeService");

function jwtSecret() {
  return process.env.JWT_SECRET || "cloudshield-demo-secret";
}

function sanitizeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    accountType: user.accountType || "standard"
  };
}

function createToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      name: user.name,
      accountType: user.accountType || "standard"
    },
    jwtSecret(),
    {
      expiresIn: "7d"
    }
  );
}

async function registerUser({ name, email, password }) {
  const existingUser = await store.findUserByEmail(email);

  if (existingUser) {
    const error = new Error("An account already exists for this email.");
    error.statusCode = 409;
    throw error;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await store.createUser({
    name,
    email,
    passwordHash,
    accountType: "standard"
  });

  return {
    user: sanitizeUser(user),
    token: createToken(user)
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
  registerUser
};
