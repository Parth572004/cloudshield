const { validationResult } = require("express-validator");
const store = require("../services/storeService");
const { normalizePolicyInput, prepareUploadedPolicies } = require("../services/policyEngineService");
const { logEvent } = require("../services/logService");

async function listPolicies(req, res, next) {
  try {
    const policies = await store.getPolicies(req.user.id);
    res.json({ policies });
  } catch (error) {
    next(error);
  }
}

async function createPolicy(req, res, next) {
  const result = validationResult(req);

  if (!result.isEmpty()) {
    return res.status(400).json({
      message: result.array()[0].msg
    });
  }

  try {
    const normalized = normalizePolicyInput(req.body);
    const policy = await store.createPolicy({
      ...normalized,
      createdBy: req.user.id
    });

    await logEvent({
      userId: req.user.id,
      category: "policy",
      level: "success",
      message: "policy uploaded",
      metadata: {
        policyName: policy.policyName
      }
    });

    return res.status(201).json({ policy });
  } catch (error) {
    return next(error);
  }
}

async function uploadPolicy(req, res, next) {
  try {
    const upload = prepareUploadedPolicies(req.body);
    const policies = [];

    for (const policyPayload of upload.policies) {
      const createdPolicy = await store.createPolicy({
        ...policyPayload,
        createdBy: req.user.id
      });
      policies.push(createdPolicy);
    }

    await logEvent({
      userId: req.user.id,
      category: "policy",
      level: "success",
      message: "policy upload completed",
      metadata: {
        format: upload.detectedFormat,
        policyCount: policies.length
      }
    });

    return res.status(201).json({
      message: "Policy uploaded successfully.",
      policies,
      parsedRules: upload.parsedRules,
      detectedFormat: upload.detectedFormat
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createPolicy,
  listPolicies,
  uploadPolicy
};
