const express = require("express");
const router = express.Router();

const authController = require("./auth.controller");
const validate = require("../../middleware/validate");
const authenticate = require("../../middleware/authenticate");
const authRateLimiter = require("../../middleware/rateLimiter");
const { registerSchema, loginSchema } = require("../../validators/auth.validator");

router.post("/register", authRateLimiter, validate(registerSchema), authController.register);
router.post("/login", authRateLimiter, validate(loginSchema), authController.login);
router.post("/refresh", authController.refresh); // no body to validate — reads cookie
router.post("/logout", authController.logout);
router.get("/me", authenticate, authController.me);

// Internal microservice-to-microservice route — NOT meant to be called by the frontend.
// In production, you'd typically restrict this further (internal network only, or a
// shared service-to-service secret header) — flagging that as a next hardening step.
router.post("/verify-token", authController.verifyTokenInternal);

module.exports = router;
