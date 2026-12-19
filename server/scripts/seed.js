require("dotenv").config();

const mongoose = require("mongoose");
const { connectDB } = require("../src/config/db");
const Transaction = require("../src/models/Transaction");
const Budget = require("../src/models/Budget");

/**
 * Returns the calendar date and month key for a given day in a month relative
 * to the current UTC month. For the current month, dates are clamped to today
 * so sample data never contains future transactions.
 */
function dateInMonth(monthOffset, day) {
  const now = new Date();
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthOffset, 1));
  const year = base.getUTCFullYear();
  const monthIndex = base.getUTCMonth();

  const lastDayOfMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  let resolvedDay = Math.min(day, lastDayOfMonth);
  if (monthOffset === 0) {
    resolvedDay = Math.min(resolvedDay, now.getUTCDate());
  }

  const date = new Date(Date.UTC(year, monthIndex, Math.max(1, resolvedDay)));
  return {
    date: date.toISOString().slice(0, 10),
    month: `${year}-${String(monthIndex + 1).padStart(2, "0")}`,
  };
}

// Sample transactions for the current month and the two months before it.
const SAMPLE_TRANSACTIONS = {
  0: [
    { day: 1, type: "income", category: "Salary / Stipend", amount: 25000, method: "bank", note: "Monthly stipend" },
    { day: 5, type: "income", category: "Freelance", amount: 6500, method: "upi", note: "Landing page project for a client" },
    { day: 12, type: "income", category: "Refund", amount: 899, method: "upi", note: "Returned headphones" },

    { day: 3, type: "expense", category: "Rent", amount: 6500, method: "bank", note: "PG rent" },

    { day: 2, type: "expense", category: "Food & Dining", amount: 450, method: "upi", note: "Groceries - DMart" },
    { day: 4, type: "expense", category: "Food & Dining", amount: 180, method: "upi", note: "Canteen lunch" },
    { day: 6, type: "expense", category: "Food & Dining", amount: 620, method: "card", note: "Dinner with friends" },
    { day: 8, type: "expense", category: "Food & Dining", amount: 320, method: "upi", note: "Swiggy order" },
    { day: 10, type: "expense", category: "Food & Dining", amount: 275, method: "upi", note: "Cafe study session" },
    { day: 11, type: "expense", category: "Food & Dining", amount: 540, method: "upi", note: "Groceries" },
    { day: 13, type: "expense", category: "Food & Dining", amount: 260, method: "upi", note: "Lunch" },
    { day: 14, type: "expense", category: "Food & Dining", amount: 720, method: "card", note: "Weekend brunch" },
    { day: 15, type: "expense", category: "Food & Dining", amount: 380, method: "upi", note: "Zomato" },
    { day: 16, type: "expense", category: "Food & Dining", amount: 420, method: "upi", note: "Groceries" },
    { day: 17, type: "expense", category: "Food & Dining", amount: 310, method: "upi", note: "Dinner" },
    { day: 18, type: "expense", category: "Food & Dining", amount: 650, method: "upi", note: "Groceries" },
    { day: 19, type: "expense", category: "Food & Dining", amount: 245, method: "upi", note: "Snacks" },

    { day: 3, type: "expense", category: "Transport", amount: 120, method: "upi", note: "Metro card recharge" },
    { day: 7, type: "expense", category: "Transport", amount: 450, method: "upi", note: "Auto to campus" },
    { day: 11, type: "expense", category: "Transport", amount: 90, method: "upi", note: "Bus pass" },
    { day: 14, type: "expense", category: "Transport", amount: 180, method: "upi", note: "Auto" },
    { day: 18, type: "expense", category: "Transport", amount: 140, method: "upi", note: "Cab share" },

    { day: 9, type: "expense", category: "Shopping", amount: 2100, method: "card", note: "Winter jacket" },
    { day: 15, type: "expense", category: "Shopping", amount: 1750, method: "upi", note: "Sneakers on sale" },
    { day: 17, type: "expense", category: "Shopping", amount: 640, method: "upi", note: "T-shirt" },

    { day: 6, type: "expense", category: "Bills & Utilities", amount: 320, method: "upi", note: "Mobile recharge" },
    { day: 10, type: "expense", category: "Bills & Utilities", amount: 799, method: "card", note: "Internet bill" },

    { day: 8, type: "expense", category: "Entertainment", amount: 349, method: "card", note: "Spotify subscription" },
    { day: 13, type: "expense", category: "Entertainment", amount: 500, method: "upi", note: "Movie ticket" },
    { day: 16, type: "expense", category: "Entertainment", amount: 199, method: "upi", note: "Game top-up" },

    { day: 12, type: "expense", category: "Health", amount: 450, method: "cash", note: "Medicines" },
    { day: 15, type: "expense", category: "Education", amount: 1299, method: "upi", note: "MERN stack course" },
  ],
  1: [
    { day: 1, type: "income", category: "Salary / Stipend", amount: 25000, method: "bank", note: "Monthly stipend" },
    { day: 14, type: "income", category: "Freelance", amount: 4000, method: "upi", note: "Poster design gig" },

    { day: 2, type: "expense", category: "Rent", amount: 6500, method: "bank", note: "PG rent" },
    { day: 3, type: "expense", category: "Food & Dining", amount: 420, method: "upi", note: "Groceries" },
    { day: 6, type: "expense", category: "Food & Dining", amount: 260, method: "upi", note: "Canteen lunch" },
    { day: 9, type: "expense", category: "Food & Dining", amount: 540, method: "card", note: "Dinner with friends" },
    { day: 12, type: "expense", category: "Food & Dining", amount: 310, method: "upi", note: "Swiggy order" },
    { day: 15, type: "expense", category: "Food & Dining", amount: 680, method: "upi", note: "Groceries" },
    { day: 18, type: "expense", category: "Food & Dining", amount: 720, method: "card", note: "Birthday dinner" },
    { day: 8, type: "expense", category: "Transport", amount: 120, method: "upi", note: "Metro card recharge" },
    { day: 13, type: "expense", category: "Transport", amount: 350, method: "upi", note: "Auto fare" },
    { day: 20, type: "expense", category: "Transport", amount: 250, method: "upi", note: "Cab to station" },
    { day: 10, type: "expense", category: "Shopping", amount: 1899, method: "card", note: "Backpack" },
    { day: 7, type: "expense", category: "Bills & Utilities", amount: 799, method: "upi", note: "Internet bill" },
    { day: 16, type: "expense", category: "Entertainment", amount: 500, method: "card", note: "Movie night" },
    { day: 11, type: "expense", category: "Health", amount: 300, method: "cash", note: "Pharmacy" },
  ],
  2: [
    { day: 1, type: "income", category: "Salary / Stipend", amount: 25000, method: "bank", note: "Monthly stipend" },

    { day: 2, type: "expense", category: "Rent", amount: 6500, method: "bank", note: "PG rent" },
    { day: 4, type: "expense", category: "Food & Dining", amount: 380, method: "upi", note: "Groceries" },
    { day: 8, type: "expense", category: "Food & Dining", amount: 520, method: "upi", note: "Dinner with friends" },
    { day: 13, type: "expense", category: "Food & Dining", amount: 290, method: "upi", note: "Canteen lunch" },
    { day: 17, type: "expense", category: "Food & Dining", amount: 610, method: "upi", note: "Groceries" },
    { day: 6, type: "expense", category: "Transport", amount: 240, method: "upi", note: "Metro card recharge" },
    { day: 15, type: "expense", category: "Transport", amount: 180, method: "upi", note: "Auto" },
    { day: 9, type: "expense", category: "Bills & Utilities", amount: 799, method: "card", note: "Internet bill" },
    { day: 19, type: "expense", category: "Entertainment", amount: 650, method: "card", note: "Concert tickets" },
    { day: 21, type: "expense", category: "Education", amount: 1500, method: "upi", note: "DSA course" },
  ],
};

const SAMPLE_BUDGETS = {
  0: [
    { category: "Food & Dining", limit: 5000 },
    { category: "Rent", limit: 7000 },
    { category: "Shopping", limit: 5000 },
    { category: "Transport", limit: 3000 },
    { category: "Bills & Utilities", limit: 1500 },
    { category: "Entertainment", limit: 2000 },
    { category: "Health", limit: 1000 },
    { category: "Education", limit: 2000 },
  ],
  1: [
    { category: "Food & Dining", limit: 3500 },
    { category: "Rent", limit: 7000 },
    { category: "Shopping", limit: 3000 },
    { category: "Transport", limit: 2000 },
    { category: "Bills & Utilities", limit: 1500 },
    { category: "Entertainment", limit: 1500 },
  ],
  2: [
    { category: "Food & Dining", limit: 2500 },
    { category: "Rent", limit: 7000 },
    { category: "Transport", limit: 1500 },
    { category: "Bills & Utilities", limit: 1500 },
  ],
};

function buildSampleData() {
  const transactions = [];
  const budgets = [];

  for (const offset of [0, 1, 2]) {
    for (const item of SAMPLE_TRANSACTIONS[offset]) {
      const { date } = dateInMonth(offset, item.day);
      transactions.push({
        type: item.type,
        amount: item.amount,
        category: item.category,
        date: new Date(`${date}T00:00:00.000Z`),
        method: item.method,
        note: item.note,
      });
    }

    const month = dateInMonth(offset, 1).month;
    for (const item of SAMPLE_BUDGETS[offset]) {
      budgets.push({ ...item, month });
    }
  }

  return { transactions, budgets };
}

async function seed() {
  await connectDB();
  console.log("Connected to MongoDB. Seeding sample data...");

  const { transactions, budgets } = buildSampleData();

  await Promise.all([Transaction.deleteMany({}), Budget.deleteMany({})]);

  const insertedTransactions = await Transaction.insertMany(transactions);
  const insertedBudgets = await Budget.insertMany(budgets);

  const currentMonth = dateInMonth(0, 1).month;
  console.log(`Cleared existing transactions and budgets.`);
  console.log(`Inserted ${insertedTransactions.length} transactions and ${insertedBudgets.length} budgets.`);
  console.log(`Open the app and view the ${currentMonth} dashboard to see the sample data.`);
}

seed()
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.connection.close();
  });
