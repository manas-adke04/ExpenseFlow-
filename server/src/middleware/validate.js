const { validationResult } = require("express-validator");
const AppError = require("../utils/AppError");

/**
 * Turns express-validator errors into a single 400 AppError whose `errors`
 * array lists the first error per field, e.g.
 *   { field: "amount", message: "Amount must be greater than 0" }
 */
function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array({ onlyFirstError: true }).map((error) => ({
    field: error.path,
    message: error.msg,
  }));

  return next(new AppError("Validation failed", 400, errors));
}

module.exports = validate;
