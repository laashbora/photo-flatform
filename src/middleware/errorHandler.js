// src/middleware/errorHandler.js
const { ZodError } = require("zod");
const { Prisma } = require("@prisma/client");

// This must be registered LAST in app.js, after all routes:
//   app.use(errorHandler);
// Express recognizes it as an error handler specifically because it takes 4 arguments.
function errorHandler(err, req, res, next) {
  // Zod validation errors that slipped through (e.g. thrown manually, not via `validate` middleware)
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      data: null,
      error: "VALIDATION_ERROR",
      details: err.flatten().fieldErrors,
    });
  }

  // Prisma known request errors — these have stable error codes across versions.
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      // Unique constraint violation (e.g. duplicate email, duplicate like)
      return res.status(409).json({
        success: false,
        message: `A record with this ${err.meta?.target?.join(", ") || "value"} already exists`,
        data: null,
        error: "DUPLICATE_RECORD",
      });
    }
    if (err.code === "P2025") {
      // Record not found (e.g. update/delete on a non-existent row)
      return res.status(404).json({
        success: false,
        message: "Record not found",
        data: null,
        error: "NOT_FOUND",
      });
    }
  }

  // JWT errors that escape the authenticate middleware's own try/catch
  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
      data: null,
      error: "INVALID_TOKEN",
    });
  }

  // Anything else — log full detail server-side, never leak stack traces to the client
  console.error("[Unhandled Error]", err);

  return res.status(500).json({
    success: false,
    message: "An unexpected error occurred",
    data: null,
    error: "INTERNAL_ERROR",
  });
}

module.exports = errorHandler;
