const express = require("express");
const transactionRoutes = require("./transaction.routes");
const budgetRoutes = require("./budget.routes");

const router = express.Router();

router.get("/health", (req, res) => {
  res.json({ success: true, message: "ExpenseFlow API is up and running" });
});

router.use("/transactions", transactionRoutes);
router.use("/budgets", budgetRoutes);

module.exports = router;
