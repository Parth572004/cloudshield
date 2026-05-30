const { validationResult } = require("express-validator");
const { loginUser, registerUser } = require("../services/authService");
const { logEvent } = require("../services/logService");

function validationErrorResponse(req, res) {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return null;
  }

  return res.status(400).json({
    message: result.array()[0].msg
  });
}

async function register(req, res, next) {
  const validationError = validationErrorResponse(req, res);

  if (validationError) {
    return validationError;
  }

  try {
    const { name, email, password, cloudProvider, cloudConfig } = req.body;
    const payload = await registerUser({ name, email, password, cloudProvider, cloudConfig });

    await logEvent({
      userId: payload.user.id,
      category: "auth",
      level: "success",
      message: "user registered",
      metadata: {
        email,
        accountType: payload.user.accountType,
        cloudProvider: payload.user.cloudProvider
      }
    });

    return res.status(201).json(payload);
  } catch (error) {
    return next(error);
  }
}

async function login(req, res, next) {
  const validationError = validationErrorResponse(req, res);

  if (validationError) {
    return validationError;
  }

  try {
    const { email, password } = req.body;
    const payload = await loginUser({ email, password });

    await logEvent({
      userId: payload.user.id,
      category: "auth",
      level: "success",
      message: "login success",
      metadata: {
        email,
        accountType: payload.user.accountType
      }
    });

    return res.json(payload);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  login,
  register
};
