// src/modules/auth/auth.controller.js
const authService = require("./auth.service");
const { success, failure } = require("../../utils/response");

const REFRESH_COOKIE_NAME = "refreshToken";
const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true, // JS on the frontend can never read this — blocks XSS token theft
  secure: process.env.NODE_ENV === "production", // HTTPS-only in prod; allow http in local dev
  sameSite: "strict", // blocks the cookie being sent on cross-site requests — CSRF defense
  path: "/api/auth", // cookie is only ever sent to auth routes, not every request
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days, mirrors token TTL
};

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE_NAME, token, REFRESH_COOKIE_OPTIONS);
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, { path: "/api/auth" });
}

async function register(req, res) {
  try {
    const user = await authService.registerUser(req.body);
    return success(res, {
      message: "Account created successfully",
      data: { user },
      statusCode: 201,
    });
  } catch (err) {
    if (err instanceof authService.AuthError) {
      return failure(res, { message: err.message, error: err.errorCode, statusCode: err.statusCode });
    }
    throw err; // let the global error handler catch unexpected errors
  }
}

async function login(req, res) {
  try {
    const { user, accessToken, refreshToken } = await authService.loginUser(req.body);

    setRefreshCookie(res, refreshToken);

    return success(res, {
      message: "Logged in successfully",
      data: { user, accessToken }, // access token goes in the body — frontend keeps it in memory
    });
  } catch (err) {
    if (err instanceof authService.AuthError) {
      return failure(res, { message: err.message, error: err.errorCode, statusCode: err.statusCode });
    }
    throw err;
  }
}

async function refresh(req, res) {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

    if (!rawRefreshToken) {
      return failure(res, {
        message: "No refresh token provided",
        error: "MISSING_REFRESH_TOKEN",
        statusCode: 401,
      });
    }

    const { accessToken, refreshToken, user } = await authService.rotateRefreshToken(rawRefreshToken);

    setRefreshCookie(res, refreshToken); // rotation — old cookie value is replaced

    return success(res, {
      message: "Token refreshed",
      data: { user, accessToken },
    });
  } catch (err) {
    if (err instanceof authService.AuthError) {
      // On any refresh failure (including reuse detection), clear the cookie client-side too
      clearRefreshCookie(res);
      return failure(res, { message: err.message, error: err.errorCode, statusCode: err.statusCode });
    }
    throw err;
  }
}

async function logout(req, res) {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    await authService.logoutUser(rawRefreshToken);
    clearRefreshCookie(res);
    return success(res, { message: "Logged out successfully" });
  } catch (err) {
    throw err;
  }
}

async function me(req, res) {
  try {
    // req.user is attached by the `authenticate` middleware — see middleware/authenticate.js
    const user = await authService.getUserById(req.user.sub);
    return success(res, { message: "Current user fetched", data: { user } });
  } catch (err) {
    if (err instanceof authService.AuthError) {
      return failure(res, { message: err.message, error: err.errorCode, statusCode: err.statusCode });
    }
    throw err;
  }
}

// Internal endpoint — for microservice-to-microservice token verification.
// Used by OTHER services (e.g. your media worker, or a future separate frontend BFF)
// to check whether an access token is valid without duplicating JWT verification logic.
async function verifyTokenInternal(req, res) {
  try {
    const { verifyAccessToken } = require("../../utils/tokens");
    const { token } = req.body;

    if (!token) {
      return failure(res, { message: "Token is required", error: "MISSING_TOKEN", statusCode: 400 });
    }

    const decoded = verifyAccessToken(token);
    return success(res, {
      message: "Token is valid",
      data: { userId: decoded.sub, role: decoded.role },
    });
  } catch (err) {
    return failure(res, { message: "Invalid or expired token", error: "INVALID_TOKEN", statusCode: 401 });
  }
}

module.exports = { register, login, refresh, logout, me, verifyTokenInternal };

