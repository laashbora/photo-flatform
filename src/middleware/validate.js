function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      // ZodError is also caught by the global error handler, but validating here lets
      // us return field-level errors before the request ever touches the controller.
      const fieldErrors = result.error.flatten().fieldErrors;
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        data: null,
        error: "VALIDATION_ERROR",
        details: fieldErrors,
      });
    }

    req.body = result.data; // replace with parsed/coerced data
    next();
  };
}

module.exports = validate;
