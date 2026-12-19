const mongoose = require("mongoose");
const AppError = require("../utils/AppError");

/**
 * Central error handler. Every error thrown or passed to `next()` in the app
 * ends up here and leaves the API with one consistent JSON error shape:
 *
 *   { "success": false, "message": "...", "errors"?: [{ field, message }] }
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";
  let errors = err.errors;

  // Mongoose schema validation failure (defence in depth behind request validators).
  if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = "Validation failed";
    errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // Malformed ObjectId / wrong type in a query.
  if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid value for ${err.path}`;
  }

  // Duplicate key (e.g. a budget already exists for that category + month).
  if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyValue || {});
    message = fields.length
      ? `A record with this ${fields.join(" + ")} already exists`
      : "Duplicate record";
  }

  // Body-parser errors (e.g. malformed JSON).
  if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Request body contains invalid JSON";
  }

  if (err.type === "entity.too.large") {
    statusCode = 413;
    message = "Request body is too large";
  } else if (err.statusCode && !(err instanceof AppError) && !err.type) {
    // Other body-parser / client errors that already carry a status code.
    statusCode = err.statusCode;
  }

  if (statusCode >= 500) {
    console.error("Unexpected error:", err);
    if (process.env.NODE_ENV === "production") {
      message = "Internal server error";
    }
  }

  const payload = { success: false, message };
  if (errors) {
    payload.errors = errors;
  }

  return res.status(statusCode).json(payload);
}

module.exports = errorHandler;
