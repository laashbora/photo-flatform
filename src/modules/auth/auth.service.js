// src/modules/auth/auth.service.js
// Business logic only — no req/res here. Controllers call these functions.
// This separation means you can unit test auth logic without mocking Express,
// and you can reuse this logic from a CLI script, a worker, or a test suite.

const bcrypt = require("bcrypt");
const { prisma } = require("../../config/prisma.js");
const {
  signAccessToken,
  generateRefreshToken,
  hashToken,
  getRefreshTokenExpiry,
} = require("../../utils/tokens");

const SALT_ROUNDS = 12;

class AuthError extends Error {
  constructor(message, statusCode, errorCode) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

async function registerUser({ name, email, password }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AuthError("An account with this email already exists", 409, "EMAIL_TAKEN");
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await prisma.user.create({
    data: { name, email, password: hashedPassword }, // role defaults to "member" via schema
  });

  return sanitizeUser(user);
}

async function loginUser({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });

  // Deliberately vague error message — "Invalid credentials" not "user not found".
  // This prevents email enumeration: an attacker shouldn't be able to tell whether
  // an email exists in your system just from the error message they get back.
  if (!user || user.isDeleted) {
    throw new AuthError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  }

  const passwordMatches = await bcrypt.compare(password, user.password);
  if (!passwordMatches) {
    throw new AuthError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  }

  const { accessToken, refreshToken } = await issueTokenPair(user);

  return { user: sanitizeUser(user), accessToken, refreshToken };
}

// Issues a fresh access + refresh token pair, storing the HASHED refresh token in the DB.
async function issueTokenPair(user) {
  const accessToken = signAccessToken(user);
  const rawRefreshToken = generateRefreshToken();

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      token: hashToken(rawRefreshToken),
      expiresAt: getRefreshTokenExpiry(),
    },
  });

  return { accessToken, refreshToken: rawRefreshToken };
}

// REFRESH TOKEN ROTATION WITH REUSE DETECTION
// ---------------------------------------------
// Every time a refresh token is used, we:
//   1. Look it up by its hash
//   2. If not found OR already revoked → someone is reusing a stolen/old token.
//      We treat this as a security incident: revoke ALL of that user's sessions.
//   3. If valid → revoke the OLD token and issue a brand new one (rotation).
// This means a refresh token is single-use. If an attacker steals one and uses it,
// the legitimate user's NEXT refresh attempt will fail (because the old token is now
// revoked), which tips you off that a theft happened — at which point reuse detection
// has already nuked every session for that user as a precaution.
async function rotateRefreshToken(rawRefreshToken) {
  const tokenHash = hashToken(rawRefreshToken);

  const storedToken = await prisma.refreshToken.findUnique({
    where: { token: tokenHash },
    include: { user: true },
  });

  if (!storedToken) {
    throw new AuthError("Invalid refresh token", 401, "INVALID_REFRESH_TOKEN");
  }

  if (storedToken.revoked || storedToken.expiresAt < new Date()) {
    // Reuse of an already-revoked or expired token → possible token theft.
    // Nuke every session this user has, forcing a fresh login everywhere.
    await prisma.refreshToken.updateMany({
      where: { userId: storedToken.userId, revoked: false },
      data: { revoked: true },
    });
    throw new AuthError(
      "Refresh token reuse detected — all sessions revoked",
      401,
      "TOKEN_REUSE_DETECTED"
    );
  }

  // Valid token — rotate: revoke this one, issue a new pair.
  await prisma.refreshToken.update({
    where: { id: storedToken.id },
    data: { revoked: true },
  });

  const { accessToken, refreshToken } = await issueTokenPair(storedToken.user);

  return { accessToken, refreshToken, user: sanitizeUser(storedToken.user) };
}

async function logoutUser(rawRefreshToken) {
  if (!rawRefreshToken) return; // already logged out / no cookie present

  const tokenHash = hashToken(rawRefreshToken);

  // Best-effort revoke. Don't throw if the token doesn't exist — logout should always
  // succeed from the client's perspective, even if the token was already gone.
  await prisma.refreshToken.updateMany({
    where: { token: tokenHash },
    data: { revoked: true },
  });
}

async function getUserById(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.isDeleted) {
    throw new AuthError("User not found", 404, "USER_NOT_FOUND");
  }
  return sanitizeUser(user);
}

// Never send the password hash to the client, ever, under any circumstances.
function sanitizeUser(user) {
  const { password, ...safeUser } = user;
  return safeUser;
}

module.exports = {
  AuthError,
  registerUser,
  loginUser,
  rotateRefreshToken,
  logoutUser,
  getUserById,
};