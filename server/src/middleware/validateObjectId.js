const mongoose = require("mongoose");
const AppError = require("../utils/AppError");

/** Rejects malformed MongoDB ObjectIds before they reach a query. */
function validateObjectId(paramName = "id") {
  return (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params[paramName])) {
      return next(new AppError(`Invalid ${paramName}: expected a 24-character hex ObjectId`, 400));
    }
    return next();
  };
}

module.exports = validateObjectId;
