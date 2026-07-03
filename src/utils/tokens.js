// src/utils/tokens.js
// Handles JWT access tokens and refresh token lifecycle (issue, hash, verify, revoke).
//
// KEY DESIGN: refresh tokens are never stored raw in the DB. We store a SHA-256 hash.
// This means even if your database leaks, the leaked rows are useless to an attacker —
// you can't reverse a hash back into a usable token. This is the same principle as
// bcrypt for passwords, except we use SHA-256 here (not bcrypt) because refresh tokens
// are already high-entropy random strings, not low-entropy human passwords. Bcrypt's
// slow-by-design cost doesn't add security here, it just slows down every token check.

const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const ACCESS_TOKEN_TTL = "15m";
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: ACCESS_TOKEN_TTL }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET);
}

// Refresh tokens are NOT JWTs. They're random opaque strings. This is intentional —
// JWTs are self-verifying (good for access tokens you check on every request without
// hitting the DB), but refresh tokens MUST hit the DB anyway (to check revocation), so
// there's no benefit to JWT's self-verifying property here. A random string is simpler
// and avoids a whole class of JWT-related bugs (alg confusion, etc).
function generateRefreshToken() {
  return crypto.randomBytes(40).toString("hex");
}

function hashToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function getRefreshTokenExpiry() {
  return new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  hashToken,
  getRefreshTokenExpiry,
  REFRESH_TOKEN_TTL_MS,
};
