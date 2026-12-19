const Budget = require("../models/Budget");
const Transaction = require("../models/Transaction");
const { getMonthRange } = require("../utils/dates");
const { round2 } = require("../utils/numbers");

/** Spending at or above this percentage of a budget is flagged as "warning". */
const WARNING_THRESHOLD_PERCENT = 80;

/**
 * Adds spending insights to a raw budget document.
 *
 * status:
 *   "ok"      spent <= 79.9% of limit
 *   "warning" spent >= 80% of limit (but not exceeded)
 *   "over"    spent > limit
 */
function decorateBudget(budget, spentAmount = 0) {
  const limit = round2(budget.limit);
  const spent = round2(spentAmount);
  const remaining = round2(limit - spent);
  const percentUsed = limit > 0 ? Math.round((spent / limit) * 1000) / 10 : 0;

  let status = "ok";
  if (spent > limit) status = "over";
  else if (percentUsed >= WARNING_THRESHOLD_PERCENT) status = "warning";

  return {
    _id: budget._id,
    category: budget.category,
    month: budget.month,
    limit,
    spent,
    remaining,
    percentUsed,
    status,
    createdAt: budget.createdAt,
    updatedAt: budget.updatedAt,
  };
}

/**
 * Returns all budgets for a month with actual spending computed from the
 * transactions collection in one aggregation (no N+1 queries).
 */
async function getBudgetsWithStatus(month) {
  const budgets = await Budget.find({ month }).lean();
  if (budgets.length === 0) return [];

  const { start, end } = getMonthRange(month);
  const spending = await Transaction.aggregate([
    {
      $match: {
        type: "expense",
        date: { $gte: start, $lt: end },
        category: { $in: budgets.map((budget) => budget.category) },
      },
    },
    { $group: { _id: "$category", spent: { $sum: "$amount" } } },
  ]);

  const spentByCategory = new Map(spending.map((row) => [row._id, row.spent]));

  return budgets
    .map((budget) => decorateBudget(budget, spentByCategory.get(budget.category) || 0))
    .sort((a, b) => b.percentUsed - a.percentUsed || a.category.localeCompare(b.category));
}

module.exports = { decorateBudget, getBudgetsWithStatus, WARNING_THRESHOLD_PERCENT };
