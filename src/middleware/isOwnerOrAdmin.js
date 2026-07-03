// src/middleware/isOwnerOrAdmin.js
const { failure } = require("../utils/response");

// Generic ownership check. Takes a function that fetches the resource and returns
// the owner's userId — this keeps the middleware reusable across Media, Comment,
// Album, Blog, etc, instead of writing this logic once per module.
//
// Usage example (in media routes):
//   router.delete(
//     "/:id",
//     authenticate,
//     isOwnerOrAdmin(async (req) => {
//       const media = await prisma.media.findUnique({ where: { id: req.params.id } });
//       return media?.uploaderId;
//     }),
//     mediaController.deleteMedia
//   );
function isOwnerOrAdmin(getResourceOwnerId) {
  return async (req, res, next) => {
    if (!req.user) {
      return failure(res, {
        message: "Authentication required",
        error: "NOT_AUTHENTICATED",
        statusCode: 401,
      });
    }

    // Admins bypass the ownership check entirely — full access per the spec.
    if (req.user.role === "admin") {
      return next();
    }

    try {
      const ownerId = await getResourceOwnerId(req);

      if (!ownerId) {
        return failure(res, {
          message: "Resource not found",
          error: "NOT_FOUND",
          statusCode: 404,
        });
      }

      if (ownerId !== req.user.sub) {
        return failure(res, {
          message: "You do not have permission to modify this resource",
          error: "FORBIDDEN",
          statusCode: 403,
        });
      }

      next();
    } catch (err) {
      next(err); // let the global error handler deal with unexpected DB errors
    }
  };
}

module.exports = isOwnerOrAdmin;
