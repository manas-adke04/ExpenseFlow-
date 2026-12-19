const mongoose = require("mongoose");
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
  await Budget.deleteMany({});
  await Transaction.deleteMany({});
});

afterAll(async () => {
  await stopTestDatabase(mongod);
});

const validBudget = { category: "Food & Dining", month: "2026-12", limit: 5000 };

const postBudget = (payload) => request(app).post("/api/budgets").send(payload);

const findFieldError = (res, field) =>
  (res.body.errors || []).find((error) => error.field === field);

async function addTransaction(overrides = {}) {
  return Transaction.create({
    type: "expense",
    amount: 100,
    category: "Food & Dining",
    date: new Date("2026-12-05T00:00:00.000Z"),
    method: "upi",
    note: "",
    ...overrides,
  });
}

describe("POST /api/budgets", () => {
  test("creates a budget with zero spending and an ok status", async () => {
    const res = await postBudget(validBudget);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      category: "Food & Dining",
      month: "2026-12",
      limit: 5000,
      spent: 0,
      remaining: 5000,
      percentUsed: 0,
      status: "ok",
    });
    expect(res.body.data._id).toMatch(/^[a-f\d]{24}$/);
  });

  test("rejects a duplicate budget for the same category and month", async () => {
    await postBudget(validBudget);
    const res = await postBudget({ ...validBudget, limit: 6000 });

    expect(res.status).toBe(409);
    expect(res.body.message).toContain("already exists");
    expect(await Budget.countDocuments()).toBe(1);
  });

  test("allows the same category in a different month", async () => {
    await postBudget(validBudget);
    const res = await postBudget({ ...validBudget, month: "2026-11" });

    expect(res.status).toBe(201);
    expect(await Budget.countDocuments()).toBe(2);
  });

  test("rejects an income category", async () => {
    const res = await postBudget({ ...validBudget, category: "Salary / Stipend" });

    expect(res.status).toBe(400);
    expect(findFieldError(res, "category").message).toBe("Category must be a valid expense category");
  });

  test("rejects an unknown category", async () => {
    const res = await postBudget({ ...validBudget, category: "Groceries" });

    expect(res.status).toBe(400);
    expect(findFieldError(res, "category").message).toBe("Category must be a valid expense category");
  });

  test.each(["2026-13", "2026-00", "2026-1", "12-2026", "not-a-month"])(
    "rejects an invalid month (%p)",
    async (month) => {
      const res = await postBudget({ ...validBudget, month });

      expect(res.status).toBe(400);
      expect(findFieldError(res, "month").message).toBe("Month must be in YYYY-MM format");
    }
  );

  test.each([
    [undefined, "Limit is required"],
    [0, "Limit must be greater than 0"],
    [-100, "Limit must be greater than 0"],
    ["abc", "Limit must be a number"],
    [10.999, "Limit can have at most 2 decimal places"],
  ])("rejects an invalid limit (%p)", async (limit, expectedMessage) => {
    const payload = { ...validBudget, limit };
    const res = await postBudget(payload);

    expect(res.status).toBe(400);
    expect(findFieldError(res, "limit").message).toBe(expectedMessage);
  });
});

describe("GET /api/budgets", () => {
  async function seedBudgetsAndSpending() {
    await Budget.insertMany([
      { category: "Food & Dining", month: "2026-12", limit: 5000 },
      { category: "Transport", month: "2026-12", limit: 1000 },
      { category: "Entertainment", month: "2026-12", limit: 1000 },
      { category: "Health", month: "2026-12", limit: 1000 },
      { category: "Other", month: "2026-12", limit: 1000 },
      { category: "Food & Dining", month: "2026-11", limit: 9000 },
    ]);

    // Food & Dining: 5200 spent of 5000 -> over
    await addTransaction({ category: "Food & Dining", amount: 5000 });
    await addTransaction({ category: "Food & Dining", amount: 200, date: new Date("2026-12-12T00:00:00.000Z") });
    // Transport: 850 of 1000 -> warning
    await addTransaction({ category: "Transport", amount: 850 });
    // Entertainment: 400 of 1000 -> ok
    await addTransaction({ category: "Entertainment", amount: 400 });
    // Other: an income must NOT count towards the budget, only the 200 expense.
    await addTransaction({ category: "Other", amount: 200 });
    await addTransaction({ type: "income", category: "Other", amount: 5000, date: new Date("2026-12-06T00:00:00.000Z") });
    // Previous month must not leak into December.
    await addTransaction({ category: "Transport", amount: 900, date: new Date("2026-11-10T00:00:00.000Z") });
    // Category without a budget is simply ignored.
    await addTransaction({ category: "Shopping", amount: 3000 });
  }

  test("computes spending, remaining amount, percentage and status per budget", async () => {
    await seedBudgetsAndSpending();

    const res = await request(app).get("/api/budgets").query({ month: "2026-12" });

    expect(res.status).toBe(200);
    expect(res.body.month).toBe("2026-12");
    expect(res.body.count).toBe(5);

    const byCategory = Object.fromEntries(res.body.data.map((budget) => [budget.category, budget]));

    expect(byCategory["Food & Dining"]).toMatchObject({
      limit: 5000,
      spent: 5200,
      remaining: -200,
      percentUsed: 104,
      status: "over",
    });
    expect(byCategory.Transport).toMatchObject({
      limit: 1000,
      spent: 850,
      remaining: 150,
      percentUsed: 85,
      status: "warning",
    });
    expect(byCategory.Entertainment).toMatchObject({
      spent: 400,
      remaining: 600,
      percentUsed: 40,
      status: "ok",
    });
    expect(byCategory.Other).toMatchObject({
      spent: 200,
      remaining: 800,
      percentUsed: 20,
      status: "ok",
    });
    expect(byCategory.Health).toMatchObject({
      spent: 0,
      remaining: 1000,
      percentUsed: 0,
      status: "ok",
    });

    // Sorted by usage, most urgent first.
    expect(res.body.data.map((budget) => budget.category)).toEqual([
      "Food & Dining",
      "Transport",
      "Entertainment",
      "Other",
      "Health",
    ]);
  });

  test("uses 80% as the warning threshold and only flags 'over' above 100%", async () => {
    await Budget.insertMany([
      { category: "Health", month: "2026-12", limit: 1000 },
      { category: "Education", month: "2026-12", limit: 1000 },
      { category: "Shopping", month: "2026-12", limit: 1000 },
    ]);
    await addTransaction({ category: "Health", amount: 799 }); // 79.9% -> ok
    await addTransaction({ category: "Education", amount: 1000 }); // exactly 100% -> warning
    await addTransaction({ category: "Shopping", amount: 1000.01 }); // just over -> over

    const res = await request(app).get("/api/budgets").query({ month: "2026-12" });
    const byCategory = Object.fromEntries(res.body.data.map((budget) => [budget.category, budget]));

    expect(byCategory.Health).toMatchObject({ percentUsed: 79.9, status: "ok" });
    expect(byCategory.Education).toMatchObject({ percentUsed: 100, remaining: 0, status: "warning" });
    expect(byCategory.Shopping).toMatchObject({ remaining: -0.01, status: "over" });
  });

  test("returns an empty list for a month without budgets", async () => {
    await Budget.create({ ...validBudget });

    const res = await request(app).get("/api/budgets").query({ month: "2026-10" });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.count).toBe(0);
  });

  test("defaults to the current month when no month is provided", async () => {
    const currentMonth = new Date().toISOString().slice(0, 7);
    await postBudget({ category: "Other", month: currentMonth, limit: 500 });

    const res = await request(app).get("/api/budgets");

    expect(res.status).toBe(200);
    expect(res.body.month).toBe(currentMonth);
    expect(res.body.count).toBe(1);
    expect(res.body.data[0]).toMatchObject({ category: "Other", limit: 500 });
  });

  test("rejects an invalid month query", async () => {
    const res = await request(app).get("/api/budgets").query({ month: "2026-1" });

    expect(res.status).toBe(400);
    expect(findFieldError(res, "month")).toBeDefined();
  });
});

describe("PUT /api/budgets/:id", () => {
  test("updates the limit and recomputes spending insights", async () => {
    const created = await postBudget(validBudget);
    await addTransaction({ category: "Food & Dining", amount: 5200 });

    const res = await request(app)
      .put(`/api/budgets/${created.body.data._id}`)
      .send({ limit: 6000 });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      category: "Food & Dining",
      limit: 6000,
      spent: 5200,
      remaining: 800,
      percentUsed: 86.7,
      status: "warning",
    });

    const stored = await Budget.findById(created.body.data._id);
    expect(stored.limit).toBe(6000);
  });

  test("does not allow changing the category or month", async () => {
    const created = await postBudget(validBudget);

    const res = await request(app)
      .put(`/api/budgets/${created.body.data._id}`)
      .send({ limit: 7000, category: "Rent", month: "2026-11" });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ category: "Food & Dining", month: "2026-12", limit: 7000 });
  });

  test("validates the new limit", async () => {
    const created = await postBudget(validBudget);

    const res = await request(app)
      .put(`/api/budgets/${created.body.data._id}`)
      .send({ limit: -10 });

    expect(res.status).toBe(400);
    expect(findFieldError(res, "limit").message).toBe("Limit must be greater than 0");
  });

  test("returns 404 for an unknown budget", async () => {
    const res = await request(app)
      .put(`/api/budgets/${new mongoose.Types.ObjectId()}`)
      .send({ limit: 7000 });

    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Budget not found");
  });

  test("returns 400 for a malformed id", async () => {
    const res = await request(app).put("/api/budgets/abc").send({ limit: 7000 });

    expect(res.status).toBe(400);
  });
});

describe("DELETE /api/budgets/:id", () => {
  test("deletes a budget and returns 204", async () => {
    const created = await postBudget(validBudget);
    const id = created.body.data._id;

    const res = await request(app).delete(`/api/budgets/${id}`);
    expect(res.status).toBe(204);

    const list = await request(app).get("/api/budgets").query({ month: "2026-12" });
    expect(list.body.data).toHaveLength(0);
  });

  test("returns 404 when deleting a missing budget", async () => {
    const res = await request(app).delete(`/api/budgets/${new mongoose.Types.ObjectId()}`);
    expect(res.status).toBe(404);
  });

  test("returns 400 for a malformed id", async () => {
    const res = await request(app).delete("/api/budgets/123");
    expect(res.status).toBe(400);
  });
});
