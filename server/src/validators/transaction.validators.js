const { body, query } = require("express-validator");
const {
  TRANSACTION_TYPES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  MAX_AMOUNT,
} = require("../config/constants");
const { isValidMonth, isValidDateOnly } = require("../utils/dates");

const hasAtMostTwoDecimals = (value) => /^\d+(\.\d{1,2})?$/.test(String(value));

const isNumericInput = (value) =>
  typeof value !== "boolean" && String(value).trim() !== "" && Number.isFinite(Number(value));

/** Rules shared by POST /transactions and PUT /transactions/:id (full replace). */
const transactionBodyRules = [
  body("type")
    .exists({ values: "null" })
    .withMessage("Type is required")
    .bail()
    .isIn(TRANSACTION_TYPES)
    .withMessage(`Type must be one of: ${TRANSACTION_TYPES.join(", ")}`),

  body("amount")
    .exists({ values: "null" })
    .withMessage("Amount is required")
    .bail()
    .custom(isNumericInput)
    .withMessage("Amount must be a number")
    .bail()
    .custom((value) => Number(value) > 0)
    .withMessage("Amount must be greater than 0")
    .bail()
    .custom((value) => Number(value) <= MAX_AMOUNT)
    .withMessage(`Amount cannot exceed ${MAX_AMOUNT}`)
    .bail()
    .custom(hasAtMostTwoDecimals)
    .withMessage("Amount can have at most 2 decimal places"),

  body("category")
    .exists({ values: "null" })
    .withMessage("Category is required")
    .bail()
    .isString()
    .withMessage("Category must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Category is required")
    .bail()
    .custom((category, { req }) => {
      const isIncome = req.body.type === "income";
      const allowed = isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      if (!allowed.includes(category)) {
        throw new Error(`Category must be a valid ${isIncome ? "income" : "expense"} category`);
      }
      return true;
    }),

  body("date")
    .exists({ values: "null" })
    .withMessage("Date is required")
    .bail()
    .isString()
    .withMessage("Date must be a YYYY-MM-DD string")
    .bail()
    .custom(isValidDateOnly)
    .withMessage("Date must be a valid calendar date in YYYY-MM-DD format"),

  body("method")
    .optional({ values: "falsy" })
    .isIn(PAYMENT_METHODS)
    .withMessage(`Method must be one of: ${PAYMENT_METHODS.join(", ")}`),

  body("note")
    .optional({ values: "null" })
    .isString()
    .withMessage("Note must be a string")
    .bail()
    .trim()
    .isLength({ max: 200 })
    .withMessage("Note cannot exceed 200 characters"),
];

/** Query rules for GET /transactions (all filters are optional). */
const listTransactionsQueryRules = [
  query("month")
    .optional({ values: "falsy" })
    .custom(isValidMonth)
    .withMessage("Month must be in YYYY-MM format"),

  query("type")
    .optional({ values: "falsy" })
    .isIn(TRANSACTION_TYPES)
    .withMessage(`Type must be one of: ${TRANSACTION_TYPES.join(", ")}`),

  query("category")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("Category must be a string")
    .bail()
    .trim()
    .isLength({ max: 60 })
    .withMessage("Category is too long"),

  query("search")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("Search must be a string")
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage("Search cannot exceed 100 characters"),

  query("limit")
    .optional({ values: "falsy" })
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be an integer between 1 and 100"),
];

/** Query rules for GET /transactions/summary. */
const summaryQueryRules = [
  query("month")
    .optional({ values: "falsy" })
    .custom(isValidMonth)
    .withMessage("Month must be in YYYY-MM format"),
];

module.exports = {
  transactionBodyRules,
  listTransactionsQueryRules,
  summaryQueryRules,
};
