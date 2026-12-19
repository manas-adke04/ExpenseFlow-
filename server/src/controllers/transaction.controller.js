const Transaction = require("../models/Transaction");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const { dateOnlyToUTC, getCurrentMonth, getMonthRange } = require("../utils/dates");
const { escapeRegex } = require("../utils/regex");
const { buildMonthlySummary } = require("../services/summary.service");

/** Converts a validated request body into a Transaction document payload. */
function toTransactionPayload(body) {
  return {
    type: body.type,
    amount: Number(body.amount),
    category: body.category,
    date: dateOnlyToUTC(body.date),
    method: body.method || "other",
    note: typeof body.note === "string" ? body.note : "",
  };
}

/** Translates query-string filters into a MongoDB filter object. */
function buildTransactionFilter(query) {
  const filter = {};

  if (query.month) {
    const { start, end } = getMonthRange(query.month);
    filter.date = { $gte: start, $lt: end };
  }

  if (query.type) {
    filter.type = query.type;
  }

  if (query.category) {
    filter.category = query.category;
  }

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ note: pattern }, { category: pattern }];
  }

  return filter;
}

// GET /api/transactions?month=YYYY-MM&type=&category=&search=&limit=
const listTransactions = asyncHandler(async (req, res) => {
  const filter = buildTransactionFilter({
    month: req.query.month,
    type: req.query.type,
    category: req.query.category,
    search: req.query.search,
  });

  let query = Transaction.find(filter).sort({ date: -1, createdAt: -1 });
  if (req.query.limit) {
    query = query.limit(Number(req.query.limit));
  }

  const transactions = await query;
  res.json({ success: true, count: transactions.length, data: transactions });
});

// GET /api/transactions/summary?month=YYYY-MM
const getSummary = asyncHandler(async (req, res) => {
  const month = req.query.month || getCurrentMonth();
  const summary = await buildMonthlySummary(month);
  res.json({ success: true, data: summary });
});

// GET /api/transactions/:id
const getTransaction = asyncHandler(async (req, res) => {
  const transaction = await Transaction.findById(req.params.id);
  if (!transaction) throw new AppError("Transaction not found", 404);
  res.json({ success: true, data: transaction });
});

// POST /api/transactions
const createTransaction = asyncHandler(async (req, res) => {
  const transaction = await Transaction.create(toTransactionPayload(req.body));
  res.status(201).json({ success: true, data: transaction });
});

// PUT /api/transactions/:id  (full replace of editable fields)
const updateTransaction = asyncHandler(async (req, res) => {
  const transaction = await Transaction.findById(req.params.id);
  if (!transaction) throw new AppError("Transaction not found", 404);

  Object.assign(transaction, toTransactionPayload(req.body));
  await transaction.save();

  res.json({ success: true, data: transaction });
});

// DELETE /api/transactions/:id
const deleteTransaction = asyncHandler(async (req, res) => {
  const transaction = await Transaction.findByIdAndDelete(req.params.id);
  if (!transaction) throw new AppError("Transaction not found", 404);
  res.status(204).send();
});

module.exports = {
  listTransactions,
  getSummary,
  getTransaction,
  createTransaction,
  updateTransaction,
  deleteTransaction,
};
