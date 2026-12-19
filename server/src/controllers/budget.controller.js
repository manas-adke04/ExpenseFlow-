const Budget = require("../models/Budget");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const { getCurrentMonth } = require("../utils/dates");
const { decorateBudget, getBudgetsWithStatus } = require("../services/budget.service");

// GET /api/budgets?month=YYYY-MM
const listBudgets = asyncHandler(async (req, res) => {
  const month = req.query.month || getCurrentMonth();
  const budgets = await getBudgetsWithStatus(month);
  res.json({ success: true, month, count: budgets.length, data: budgets });
});

// POST /api/budgets
const createBudget = asyncHandler(async (req, res) => {
  const { category, month } = req.body;
  const limit = Number(req.body.limit);

  const existing = await Budget.findOne({ category, month });
  if (existing) {
    throw new AppError(`A budget for ${category} in ${month} already exists`, 409);
  }

  const budget = await Budget.create({ category, month, limit });
  // A freshly created budget has no spending attributed in the response yet;
  // clients should refresh the list to get live spending figures.
  res.status(201).json({ success: true, data: decorateBudget(budget, 0) });
});

// PUT /api/budgets/:id  (only the limit can change)
const updateBudget = asyncHandler(async (req, res) => {
  const budget = await Budget.findById(req.params.id);
  if (!budget) throw new AppError("Budget not found", 404);

  budget.limit = Number(req.body.limit);
  await budget.save();

  // Recompose the response with live spending for this budget's month.
  const budgets = await getBudgetsWithStatus(budget.month);
  const updated = budgets.find((item) => String(item._id) === String(budget._id));
  res.json({ success: true, data: updated });
});

// DELETE /api/budgets/:id
const deleteBudget = asyncHandler(async (req, res) => {
  const budget = await Budget.findByIdAndDelete(req.params.id);
  if (!budget) throw new AppError("Budget not found", 404);
  res.status(204).send();
});

module.exports = { listBudgets, createBudget, updateBudget, deleteBudget };
