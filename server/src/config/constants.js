/**
 * Shared domain constants used by models, validators and controllers.
 * Keeping them in one place guarantees the API, the database schema and the
 * frontend all agree on the same set of categories and payment methods.
 */

const TRANSACTION_TYPES = ["income", "expense"];

const EXPENSE_CATEGORIES = [
  "Food & Dining",
  "Rent",
  "Transport",
  "Shopping",
  "Bills & Utilities",
  "Entertainment",
  "Health",
  "Education",
  "Other",
];

const INCOME_CATEGORIES = [
  "Salary / Stipend",
  "Freelance",
  "Pocket Money",
  "Interest",
  "Refund",
  "Other",
];

const PAYMENT_METHODS = ["upi", "card", "cash", "bank", "other"];

/** Maximum amount (in INR) accepted by the API to catch typos / abuse. */
const MAX_AMOUNT = 1_000_000_000;

module.exports = {
  TRANSACTION_TYPES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  MAX_AMOUNT,
};
