const express = require("express");
const { body } = require("express-validator");
const { createPolicy, listPolicies, uploadPolicy } = require("../controllers/policyController");

const router = express.Router();

router.get("/", listPolicies);
router.post("/upload", uploadPolicy);
router.post(
  "/",
  [
    body().custom((value) => {
      if (!value.policy_name && !value.policyName) {
        throw new Error("policy_name is required.");
      }

      return true;
    }),
    body("policy_name")
      .optional()
      .trim()
      .isLength({ min: 3 })
      .withMessage("policy_name must be at least 3 characters."),
    body("policyName")
      .optional()
      .trim()
      .isLength({ min: 3 })
      .withMessage("policyName must be at least 3 characters."),
    body("resource").trim().notEmpty().withMessage("resource is required."),
    body("action").trim().notEmpty().withMessage("action is required."),
    body("severity")
      .trim()
      .isIn(["critical", "high", "medium", "low", "warning"])
      .withMessage("severity must be critical, high, medium, low, or warning."),
    body("condition").isObject().withMessage("condition must be a JSON object.")
  ],
  createPolicy
);

module.exports = router;
