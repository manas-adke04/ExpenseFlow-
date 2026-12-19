const Transaction = require("../models/Transaction");
const { getMonthRange } = require("../utils/dates");
const { round2 } = require("../utils/numbers");
const { getBudgetsWithStatus } = require("./budget.service");

/**
 * Builds the Dashboard payload for a single month.
 *
 * The heavy lifting is done by ONE MongoDB aggregation with a `$facet`
 * stage so totals and category breakdowns scan the month's documents only
 * once. Budget status is composed from budget.service, and the recent
 * transactions are a lightweight top-5 query.
 */
async function buildMonthlySummary(month) {
  const { start, end } = getMonthRange(month);
  const monthMatch = { date: { $gte: start, $lt: end } };

  const [facet] = await Transaction.aggregate([
    { $match: monthMatch },
    {
      $facet: {
        totals: [{ $group: { _id: "$type", total: { $sum: "$amount" }, count: { $sum: 1 } } }],
        byCategory: [
          {
            $group: {
              _id: { type: "$type", category: "$category" },
              total: { $sum: "$amount" },
              count: { $sum: 1 },
            },
          },
          { $sort: { total: -1, "_id.category": 1 } },
        ],
      },
    },
  ]);

  const totalsByType = new Map(facet.totals.map((row) => [row._id, row]));
  const income = round2(totalsByType.get("income")?.total || 0);
  const expense = round2(totalsByType.get("expense")?.total || 0);
  const transactionCount =
    (totalsByType.get("income")?.count || 0) + (totalsByType.get("expense")?.count || 0);
  const balance = round2(income - expense);
  const savingsRate = income > 0 ? Math.round((balance / income) * 1000) / 10 : null;

  const categoryRows = (type, base) =>
    facet.byCategory
      .filter((row) => row._id.type === type)
      .map((row) => ({
        category: row._id.category,
        total: round2(row.total),
        count: row.count,
        percent: base > 0 ? Math.round((row.total / base) * 1000) / 10 : 0,
      }));

  const [recentTransactions, budgets] = await Promise.all([
    Transaction.find(monthMatch).sort({ date: -1, createdAt: -1 }).limit(5),
    getBudgetsWithStatus(month),
  ]);

  return {
    month,
    income,
    expense,
    balance,
    savingsRate,
    transactionCount,
    expenseByCategory: categoryRows("expense", expense),
    incomeByCategory: categoryRows("income", income),
    budgets,
    recentTransactions,
  };
}

module.exports = { buildMonthlySummary };
