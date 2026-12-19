const express = require("express");
const validate = require("../middleware/validate");
const validateObjectId = require("../middleware/validateObjectId");
const {
  transactionBodyRules,
  listTransactionsQueryRules,
  summaryQueryRules,
} = require("../validators/transaction.validators");
const {
  listTransactions,
  getSummary,
  getTransaction,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} = require("../controllers/transaction.controller");

const router = express.Router();

// NOTE: /summary must be registered before /:id, otherwise "summary" would
// be treated as an :id parameter.
router.get("/summary", summaryQueryRules, validate, getSummary);

router
  .route("/")
  .get(listTransactionsQueryRules, validate, listTransactions)
  .post(transactionBodyRules, validate, createTransaction);

router
  .route("/:id")
  .get(validateObjectId(), getTransaction)
  .put(validateObjectId(), transactionBodyRules, validate, updateTransaction)
  .delete(validateObjectId(), deleteTransaction);

module.exports = router;
