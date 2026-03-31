function errorHandler(error, req, res, next) {
  const statusCode = error.statusCode || 500;

  console.error(error);

  res.status(statusCode).json({
    message: error.message || "Unexpected server error."
  });
}

module.exports = errorHandler;
