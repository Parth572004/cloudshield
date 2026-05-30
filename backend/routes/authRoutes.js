const express = require("express");
const { body } = require("express-validator");
const { login, register } = require("../controllers/authController");

const router = express.Router();

router.post(
  "/register",
  [
    body("name").trim().isLength({ min: 2 }).withMessage("Name must be at least 2 characters."),
    body("email").trim().isEmail().withMessage("Enter a valid email address.").normalizeEmail(),
    body("password")
      .isLength({ min: 8 })
      .withMessage("Password must be at least 8 characters."),
    body("cloudProvider")
      .trim()
      .isIn(["aws", "gcp", "azure"])
      .withMessage("Select AWS, GCP, or Azure."),
    body("cloudConfig").isObject().withMessage("Cloud credentials are required.")
  ],
  register
);

router.post(
  "/login",
  [
    body("email").trim().isEmail().withMessage("Enter a valid email address.").normalizeEmail(),
    body("password").notEmpty().withMessage("Password is required.")
  ],
  login
);

module.exports = router;
