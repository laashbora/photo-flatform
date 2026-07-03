const { verifyAccessToken } = require("../utils/tokens");
const { failure } = require("../utils/response");

// Verifies the access token from the Authorization header and attaches the decoded
// payload to req.user. Does NOT hit the database — that's the point of using JWTs for
// access tokens: fast, stateless checks on every request, no DB round-trip.
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return failure(res, {
      message: "Authentication required",
      error: "MISSING_TOKEN",
      statusCode: 401,
    });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = verifyAccessToken(token);
    req.user = decoded; // { sub: userId, role, iat, exp }
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return failure(res, {
        message: "Access token expired",
        error: "TOKEN_EXPIRED",
        statusCode: 401,
      });
    }
    return failure(res, {
      message: "Invalid access token",
      error: "INVALID_TOKEN",
      statusCode: 401,
    });
  }
}

module.exports = authenticate;