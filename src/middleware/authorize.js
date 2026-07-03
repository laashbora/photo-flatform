const { failure } = require("../utils/response");

// Role hierarchy — used elsewhere too (e.g. filtering Album visibility), so export it.
const ROLE_RANK = { guest: 0, member: 1, alumni: 2, admin: 3 };

// authorize('admin') → only admins pass
// authorize('member', 'alumni') → members OR alumni pass (exact match list)
// Must be used AFTER `authenticate` — it reads req.user, which authenticate sets.
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      // Defensive check — this should never trigger if middleware order is correct,
      // but fails loudly instead of silently if someone forgets `authenticate` first.
      return failure(res, {
        message: "Authentication required before authorization",
        error: "NOT_AUTHENTICATED",
        statusCode: 401,
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return failure(res, {
        message: "You do not have permission to perform this action",
        error: "FORBIDDEN",
        statusCode: 403,
      });
    }

    next();
  };
}

// authorizeMinimum('alumni') → alumni AND admin pass (anything >= alumni in rank).
// Useful for "members_only" style checks where higher roles should always have access.
function authorizeMinimum(minimumRole) {
  return (req, res, next) => {
    if (!req.user) {
      return failure(res, {
        message: "Authentication required before authorization",
        error: "NOT_AUTHENTICATED",
        statusCode: 401,
      });
    }

    const userRank = ROLE_RANK[req.user.role] ?? -1;
    const requiredRank = ROLE_RANK[minimumRole];

    if (userRank < requiredRank) {
      return failure(res, {
        message: "You do not have permission to perform this action",
        error: "FORBIDDEN",
        statusCode: 403,
      });
    }

    next();
  };
}

module.exports = { authorize, authorizeMinimum, ROLE_RANK };

