const request = require("supertest");
const app = require("../src/app");
const Budget = require("../src/models/Budget");
const Transaction = require("../src/models/Transaction");
const { startTestDatabase, stopTestDatabase } = require("./helpers");

let mongod;

beforeAll(async () => {
  mongod = await startTestDatabase();
});

afterEach(async () => {
  await Transaction.deleteMany({});
  await Budget.deleteMany({});
});

afterAll(async () => {
  await stopTestDatabase(mongod);
});

const api = request(app);

const findFieldError = (res, field) =>
  (res.body.errors || []).find((error) => error.field === field);

async function postTransaction(payload) {
  const res = await api.post("/api/transactions").send(payload);
  expect(res.status).toBe(201);
  return res.body.data;
}

async function postBudget(payload) {
  const res = await api.post("/api/budgets").send(payload);
  expect(res.status).toBe(201);
  return res.body.data;
}

/**
 * December 2026 fixture:
 *   Income  : Salary 30000 + Freelance 5000           = 35000
 *   Expense : Rent 7000 + Food 2000 + Transport 500
 *             + Shopping 300.50                       = 9800.50
 *   Balance : 25199.50 (savings rate 72%)
 *   Budgets : Food 1800 (over), Rent 7000 (warning at 100%), Transport 1000 (ok)
 * November 2026 fixture:
 *   Income  : Salary 28000
 *   Expense : Food 1000
 *   Budget  : Food 3000 (ok) - must not appear in the December summary.
 */
async function seedFixture() {
  // December 2026
  await postTransaction({ type: "income", category: "Salary / Stipend", amount: 30000, date: "2026-12-01", method: "bank", note: "Monthly stipend" });
  await postTransaction({ type: "income", category: "Freelance", amount: 5000, date: "2026-12-10", method: "upi", note: "Logo design" });
  await postTransaction({ type: "expense", category: "Rent", amount: 7000, date: "2026-12-03", method: "bank", note: "PG rent" });
  await postTransaction({ type: "expense", category: "Food & Dining", amount: 1200, date: "2026-12-02", method: "upi", note: "Groceries" });
  await postTransaction({ type: "expense", category: "Food & Dining", amount: 800, date: "2026-12-08", method: "card", note: "Dinner" });
  await postTransaction({ type: "expense", category: "Transport", amount: 500, date: "2026-12-05", method: "upi", note: "Metro" });
  await postTransaction({ type: "expense", category: "Shopping", amount: 300.5, date: "2026-12-09", method: "card", note: "T-shirt" });

  await postBudget({ category: "Food & Dining", month: "2026-12", limit: 1800 });
  await postBudget({ category: "Rent", month: "2026-12", limit: 7000 });
  await postBudget({ category: "Transport", month: "2026-12", limit: 1000 });

  // November 2026
  await postTransaction({ type: "income", category: "Salary / Stipend", amount: 28000, date: "2026-11-01", method: "bank", note: "Monthly stipend" });
  await postTransaction({ type: "expense", category: "Food & Dining", amount: 1000, date: "2026-11-15", method: "upi", note: "Groceries" });
  await postBudget({ category: "Food & Dining", month: "2026-11", limit: 3000 });
}

describe("GET /api/transactions/summary", () => {
  describe("with sample data", () => {
    beforeEach(seedFixture);

    test("computes totals, category breakdowns, budgets and recent transactions for the month", async () => {
      const res = await api.get("/api/transactions/summary").query({ month: "2026-12" });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const summary = res.body.data;
      expect(summary.month).toBe("2026-12");
      expect(summary.income).toBe(35000);
      expect(summary.expense).toBe(9800.5);
      expect(summary.balance).toBe(25199.5);
      expect(summary.transactionCount).toBe(7);
      expect(summary.savingsRate).toBe(72);

      expect(summary.expenseByCategory).toEqual([
        { category: "Rent", total: 7000, count: 1, percent: 71.4 },
        { category: "Food & Dining", total: 2000, count: 2, percent: 20.4 },
        { category: "Transport", total: 500, count: 1, percent: 5.1 },
        { category: "Shopping", total: 300.5, count: 1, percent: 3.1 },
      ]);

      expect(summary.incomeByCategory).toEqual([
        { category: "Salary / Stipend", total: 30000, count: 1, percent: 85.7 },
        { category: "Freelance", total: 5000, count: 1, percent: 14.3 },
      ]);

      // Budgets with live spending, most urgent first.
      expect(summary.budgets.map((budget) => budget.category)).toEqual([
        "Food & Dining",
        "Rent",
        "Transport",
      ]);
      const budgets = Object.fromEntries(summary.budgets.map((budget) => [budget.category, budget]));
      expect(budgets["Food & Dining"]).toMatchObject({
        limit: 1800,
        spent: 2000,
        remaining: -200,
        percentUsed: 111.1,
        status: "over",
      });
      expect(budgets.Rent).toMatchObject({
        limit: 7000,
        spent: 7000,
        remaining: 0,
        percentUsed: 100,
        status: "warning",
      });
      expect(budgets.Transport).toMatchObject({
        limit: 1000,
        spent: 500,
        remaining: 500,
        percentUsed: 50,
        status: "ok",
      });

      // Top 5 transactions ordered by date, newest first, dates serialized.
      expect(summary.recentTransactions).toHaveLength(5);
      expect(summary.recentTransactions.map((tx) => tx.date)).toEqual([
        "2026-12-10",
        "2026-12-09",
        "2026-12-08",
        "2026-12-05",
        "2026-12-03",
      ]);
      expect(summary.recentTransactions[0]).toMatchObject({
        type: "income",
        category: "Freelance",
        amount: 5000,
        date: "2026-12-10",
        note: "Logo design",
      });
    });

    test("only includes data belonging to the requested month", async () => {
      const res = await api.get("/api/transactions/summary").query({ month: "2026-11" });

      expect(res.status).toBe(200);
      const summary = res.body.data;

      expect(summary.month).toBe("2026-11");
      expect(summary.income).toBe(28000);
      expect(summary.expense).toBe(1000);
      expect(summary.balance).toBe(27000);
      expect(summary.transactionCount).toBe(2);
      expect(summary.savingsRate).toBe(96.4);

      expect(summary.expenseByCategory).toEqual([
        { category: "Food & Dining", total: 1000, count: 1, percent: 100 },
      ]);
      expect(summary.incomeByCategory).toEqual([
        { category: "Salary / Stipend", total: 28000, count: 1, percent: 100 },
      ]);

      // Only the November budget is included - and its spending is calculated
      // from November transactions, not December ones.
      expect(summary.budgets).toHaveLength(1);
      expect(summary.budgets[0]).toMatchObject({
        category: "Food & Dining",
        month: "2026-11",
        limit: 3000,
        spent: 1000,
        remaining: 2000,
        percentUsed: 33.3,
        status: "ok",
      });

      expect(summary.recentTransactions.map((tx) => tx.date)).toEqual(["2026-11-15", "2026-11-01"]);
    });
  });

  test("returns zeros and empty lists for a month without activity", async () => {
    const res = await api.get("/api/transactions/summary").query({ month: "2025-01" });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      month: "2025-01",
      income: 0,
      expense: 0,
      balance: 0,
      savingsRate: null,
      transactionCount: 0,
      expenseByCategory: [],
      incomeByCategory: [],
      budgets: [],
      recentTransactions: [],
    });
  });

  test("defaults to the current month when no month is provided", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const currentMonth = today.slice(0, 7);

    await postTransaction({ type: "income", category: "Pocket Money", amount: 100, date: today });
    await postTransaction({ type: "expense", category: "Other", amount: 40, date: today });

    const res = await api.get("/api/transactions/summary");

    expect(res.status).toBe(200);
    expect(res.body.data.month).toBe(currentMonth);
    expect(res.body.data.income).toBe(100);
    expect(res.body.data.expense).toBe(40);
    expect(res.body.data.balance).toBe(60);
    expect(res.body.data.transactionCount).toBe(2);
  });

  test("rejects an invalid month", async () => {
    const res = await api.get("/api/transactions/summary").query({ month: "2026-13" });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Validation failed");
    expect(findFieldError(res, "month").message).toBe("Month must be in YYYY-MM format");
  });

  test("is not swallowed by the /transactions/:id route", async () => {
    const res = await api.get("/api/transactions/summary").query({ month: "2026-12" });

    expect(res.status).toBe(200);
    expect(res.body.data.month).toBe("2026-12");
  });
});

describe("API health", () => {
  test("GET /api/health reports the API as running", async () => {
    const res = await api.get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, message: "ExpenseFlow API is up and running" });
  });
});
