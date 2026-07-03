function success(res, { message = "Success", data = null, meta = null, statusCode = 200 } = {}) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    error: null,
    ...(meta && { meta }),
  });
}

function failure(res, { message = "Something went wrong", error = "INTERNAL_ERROR", statusCode = 500 } = {}) {
  return res.status(statusCode).json({
    success: false,
    message,
    data: null,
    error,
  });
}

module.exports = { success, failure };
