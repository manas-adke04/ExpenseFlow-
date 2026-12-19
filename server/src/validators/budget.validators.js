const { body, query } = require("express-validator");
const { EXPENSE_CATEGORIES, MAX_AMOUNT } = require("../config/constants");
const { isValidMonth } = require("../utils/dates");

const hasAtMostTwoDecimals = (value) => /^\d+(\.\d{1,2})?$/.test(String(value));

const isNumericInput = (value) =>
  typeof value !== "boolean" && String(value).trim() !== "" && Number.isFinite(Number(value));

/** Shared validation chain for the `limit` field. */
const limitRules = body("limit")
  .exists({ values: "null" })
  .withMessage("Limit is required")
  .bail()
  .custom(isNumericInput)
  .withMessage("Limit must be a number")
  .bail()
  .custom((value) => Number(value) > 0)
  .withMessage("Limit must be greater than 0")
  .bail()
  .custom((value) => Number(value) <= MAX_AMOUNT)
  .withMessage(`Limit cannot exceed ${MAX_AMOUNT}`)
  .bail()
  .custom(hasAtMostTwoDecimals)
  .withMessage("Limit can have at most 2 decimal places");

const createBudgetRules = [
  body("category")
    .exists({ values: "null" })
    .withMessage("Category is required")
    .bail()
    .isString()
    .withMessage("Category must be a string")
    .bail()
    .trim()
    .isIn(EXPENSE_CATEGORIES)
    .withMessage("Category must be a valid expense category"),

  body("month")
    .exists({ values: "null" })
    .withMessage("Month is required")
    .bail()
    .custom(isValidMonth)
    .withMessage("Month must be in YYYY-MM format"),

  limitRules,
];

// Only the limit can be edited; category and month identify the budget.
const updateBudgetRules = [limitRules];

const listBudgetsQueryRules = [
  query("month")
    .optional({ values: "falsy" })
    .custom(isValidMonth)
    .withMessage("Month must be in YYYY-MM format"),
];

module.exports = { createBudgetRules, updateBudgetRules, listBudgetsQueryRules };
