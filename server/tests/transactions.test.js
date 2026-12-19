const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../src/app");
const Transaction = require("../src/models/Transaction");
const { startTestDatabase, stopTestDatabase } = require("./helpers");

let mongod;

beforeAll(async () => {
  mongod = await startTestDatabase();
});

afterEach(async () => {
  await Transaction.deleteMany({});
});

afterAll(async () => {
  await stopTestDatabase(mongod);
});

const validExpense = {
  type: "expense",
  amount: 450.5,
  category: "Food & Dining",
  date: "2026-12-05",
  method: "upi",
  note: "Groceries at DMart",
};

const postTransaction = (payload) => request(app).post("/api/transactions").send(payload);

const findFieldError = (res, field) =>
  (res.body.errors || []).find((error) => error.field === field);

async function seedSampleTransactions() {
  await Transaction.insertMany([
    {
      type: "expense",
      amount: 450,
      category: "Food & Dining",
      date: new Date("2026-12-05T00:00:00.000Z"),
      method: "upi",
      note: "Groceries at DMart",
    },
    {
      type: "expense",
      amount: 200,
      category: "Transport",
      date: new Date("2026-12-10T00:00:00.000Z"),
      method: "upi",
      note: "Metro card recharge",
    },
    {
      type: "expense",
      amount: 120,
      category: "Food & Dining",
      date: new Date("2026-11-20T00:00:00.000Z"),
      method: "cash",
      note: "Cafe coffee",
    },
    {
      type: "income",
      amount: 25000,
      category: "Salary / Stipend",
      date: new Date("2026-12-01T00:00:00.000Z"),
      method: "bank",
      note: "Monthly stipend",
    },
  ]);
}

describe("POST /api/transactions", () => {
  test("creates an expense and returns the normalized transaction", async () => {
    const res = await postTransaction(validExpense);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      type: "expense",
      amount: 450.5,
      category: "Food & Dining",
      date: "2026-12-05",
      method: "upi",
      note: "Groceries at DMart",
    });
    expect(res.body.data._id).toMatch(/^[a-f\d]{24}$/);
    expect(res.body.data.createdAt).toBeDefined();

    const stored = await Transaction.findById(res.body.data._id);
    expect(stored.amount).toBe(450.5);
    expect(stored.date.toISOString()).toBe("2026-12-05T00:00:00.000Z");
  });

  test("creates an income and applies default method and note", async () => {
    const res = await postTransaction({
      type: "income",
      amount: 25000,
      category: "Salary / Stipend",
      date: "2026-12-01",
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      type: "income",
      method: "other",
      note: "",
    });
  });

  test("trims whitespace from note and category", async () => {
    const res = await postTransaction({
      ...validExpense,
      category: "  Food & Dining  ",
      note: "  padded note  ",
    });

    expect(res.status).toBe(201);
    expect(res.body.data.category).toBe("Food & Dining");
    expect(res.body.data.note).toBe("padded note");
  });

  test("rejects a missing amount", async () => {
    const { amount, ...payload } = validExpense;
    const res = await postTransaction({ ...payload });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe("Validation failed");
    expect(findFieldError(res, "amount").message).toBe("Amount is required");
  });

  test.each([
    [0, "Amount must be greater than 0"],
    [-50, "Amount must be greater than 0"],
    ["abc", "Amount must be a number"],
    [10.999, "Amount can have at most 2 decimal places"],
  ])("rejects an invalid amount (%p)", async (amount, expectedMessage) => {
    const res = await postTransaction({ ...validExpense, amount });

    expect(res.status).toBe(400);
    expect(findFieldError(res, "amount").message).toBe(expectedMessage);
    expect(await Transaction.countDocuments()).toBe(0);
  });

  test("rejects an unsupported transaction type", async () => {
    const res = await postTransaction({ ...validExpense, type: "transfer" });

    expect(res.status).toBe(400);
    expect(findFieldError(res, "type").message).toBe("Type must be one of: income, expense");
  });

  test("rejects an expense category that is not an expense category", async () => {
    const res = await postTransaction({ ...validExpense, category: "Freelance" });

    expect(res.status).toBe(400);
    expect(findFieldError(res, "category").message).toBe("Category must be a valid expense category");
  });

  test("rejects an income category that is not an income category", async () => {
    const res = await postTransaction({
      type: "income",
      amount: 500,
      category: "Rent",
      date: "2026-12-05",
    });

    expect(res.status).toBe(400);
    expect(findFieldError(res, "category").message).toBe("Category must be a valid income category");
  });

  test.each(["2026-02-31", "05-12-2026", "2026-12-05T10:00:00Z", "not-a-date"])(
    "rejects an invalid date (%p)",
    async (date) => {
      const res = await postTransaction({ ...validExpense, date });

      expect(res.status).toBe(400);
      expect(findFieldError(res, "date").message).toBe(
        "Date must be a valid calendar date in YYYY-MM-DD format"
      );
    }
  );

  test("rejects an unsupported payment method", async () => {
    const res = await postTransaction({ ...validExpense, method: "crypto" });

    expect(res.status).toBe(400);
    expect(findFieldError(res, "method").message).toContain("Method must be one of");
  });

  test("rejects a note longer than 200 characters", async () => {
    const res = await postTransaction({ ...validExpense, note: "x".repeat(201) });

    expect(res.status).toBe(400);
    expect(findFieldError(res, "note").message).toBe("Note cannot exceed 200 characters");
  });

  test("reports every missing required field", async () => {
    const res = await postTransaction({});

    expect(res.status).toBe(400);
    const fields = res.body.errors.map((error) => error.field).sort();
    expect(fields).toEqual(["amount", "category", "date", "type"]);
  });

  test("returns a clean 400 when the JSON body is malformed", async () => {
    const res = await request(app)
      .post("/api/transactions")
      .set("Content-Type", "application/json")
      .send('{"type": "expense"');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: "Request body contains invalid JSON" });
  });
});

describe("GET /api/transactions", () => {
  beforeEach(seedSampleTransactions);

  test("lists all transactions sorted by date, newest first", async () => {
    const res = await request(app).get("/api/transactions");

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(4);
    expect(res.body.data.map((item) => item.date)).toEqual([
      "2026-12-10",
      "2026-12-05",
      "2026-12-01",
      "2026-11-20",
    ]);
  });

  test("filters by month", async () => {
    const res = await request(app).get("/api/transactions").query({ month: "2026-12" });

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(3);
    res.body.data.forEach((item) => expect(item.date.startsWith("2026-12")).toBe(true));
  });

  test("filters by type", async () => {
    const res = await request(app).get("/api/transactions").query({ type: "income" });

    expect(res.body.count).toBe(1);
    expect(res.body.data[0].category).toBe("Salary / Stipend");
  });

  test("filters by category", async () => {
    const res = await request(app)
      .get("/api/transactions")
      .query({ category: "Food & Dining" });

    expect(res.body.count).toBe(2);
    expect(res.body.data.every((item) => item.category === "Food & Dining")).toBe(true);
  });

  test("searches notes case-insensitively", async () => {
    const res = await request(app).get("/api/transactions").query({ search: "METRO" });

    expect(res.body.count).toBe(1);
    expect(res.body.data[0].note).toBe("Metro card recharge");
  });

  test("search also matches category names", async () => {
    const res = await request(app).get("/api/transactions").query({ search: "food" });

    expect(res.body.count).toBe(2);
  });

  test("treats search input literally (escapes regex characters)", async () => {
    await postTransaction({ ...validExpense, note: "Snacks. Chips" });

    // Without escaping, "." would act as a wildcard and match every note.
    const res = await request(app).get("/api/transactions").query({ search: "." });

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(1);
    expect(res.body.data[0].note).toBe("Snacks. Chips");
  });

  test("combines month, type and category filters", async () => {
    const res = await request(app)
      .get("/api/transactions")
      .query({ month: "2026-12", type: "expense", category: "Food & Dining" });

    expect(res.body.count).toBe(1);
    expect(res.body.data[0].note).toBe("Groceries at DMart");
  });

  test("supports a limit parameter", async () => {
    const res = await request(app).get("/api/transactions").query({ limit: 2 });

    expect(res.body.count).toBe(2);
    expect(res.body.data.map((item) => item.date)).toEqual(["2026-12-10", "2026-12-05"]);
  });

  test("returns an empty list when nothing matches", async () => {
    const res = await request(app).get("/api/transactions").query({ search: "zzzz-no-match" });

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(0);
    expect(res.body.data).toEqual([]);
  });

  test.each([
    ["month", "2026-13"],
    ["month", "2026-1"],
    ["type", "transfer"],
    ["limit", "0"],
    ["limit", "abc"],
  ])("rejects invalid %s filter value %p", async (key, value) => {
    const res = await request(app).get("/api/transactions").query({ [key]: value });

    expect(res.status).toBe(400);
    expect(findFieldError(res, key)).toBeDefined();
  });
});

describe("GET /api/transactions/:id", () => {
  test("returns a single transaction", async () => {
    const created = await postTransaction(validExpense);
    const res = await request(app).get(`/api/transactions/${created.body.data._id}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ ...validExpense });
  });

  test("returns 404 for an unknown transaction", async () => {
    const res = await request(app).get(`/api/transactions/${new mongoose.Types.ObjectId()}`);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: "Transaction not found" });
  });

  test("returns 400 for a malformed id", async () => {
    const res = await request(app).get("/api/transactions/not-an-id");

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Invalid id: expected a 24-character hex ObjectId");
  });
});

describe("PUT /api/transactions/:id", () => {
  test("replaces the editable fields and persists the change", async () => {
    const created = await postTransaction(validExpense);
    const id = created.body.data._id;

    const res = await request(app).put(`/api/transactions/${id}`).send({
      type: "expense",
      amount: 999.99,
      category: "Shopping",
      date: "2026-12-06",
      method: "card",
      note: "Updated purchase",
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      _id: id,
      amount: 999.99,
      category: "Shopping",
      date: "2026-12-06",
      method: "card",
      note: "Updated purchase",
    });
    expect(res.body.data.createdAt).toBe(created.body.data.createdAt);

    const fetched = await request(app).get(`/api/transactions/${id}`);
    expect(fetched.body.data).toMatchObject({ amount: 999.99, category: "Shopping" });
  });

  test("validates the payload on update", async () => {
    const created = await postTransaction(validExpense);

    const res = await request(app)
      .put(`/api/transactions/${created.body.data._id}`)
      .send({ ...validExpense, amount: -5 });

    expect(res.status).toBe(400);
    expect(findFieldError(res, "amount").message).toBe("Amount must be greater than 0");
  });

  test("rejects a category that does not match the new type", async () => {
    const created = await postTransaction(validExpense);

    const res = await request(app)
      .put(`/api/transactions/${created.body.data._id}`)
      .send({ ...validExpense, type: "income" });

    expect(res.status).toBe(400);
    expect(findFieldError(res, "category").message).toBe("Category must be a valid income category");
  });

  test("returns 404 for an unknown transaction", async () => {
    const res = await request(app)
      .put(`/api/transactions/${new mongoose.Types.ObjectId()}`)
      .send(validExpense);

    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/transactions/:id", () => {
  test("deletes a transaction and returns 204", async () => {
    const created = await postTransaction(validExpense);
    const id = created.body.data._id;

    const res = await request(app).delete(`/api/transactions/${id}`);
    expect(res.status).toBe(204);
    expect(res.text).toBe("");

    const fetched = await request(app).get(`/api/transactions/${id}`);
    expect(fetched.status).toBe(404);
  });

  test("returns 404 when deleting a missing transaction", async () => {
    const res = await request(app).delete(`/api/transactions/${new mongoose.Types.ObjectId()}`);
    expect(res.status).toBe(404);
  });

  test("returns 400 for a malformed id", async () => {
    const res = await request(app).delete("/api/transactions/123");
    expect(res.status).toBe(400);
  });
});

describe("unknown routes", () => {
  test("return a structured 404 response", async () => {
    const res = await request(app).get("/api/does-not-exist");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      message: "Route GET /api/does-not-exist not found",
    });
  });
});
