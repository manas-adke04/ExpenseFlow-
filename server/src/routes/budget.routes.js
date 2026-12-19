const express = require("express");
const validate = require("../middleware/validate");
const validateObjectId = require("../middleware/validateObjectId");
const {
  createBudgetRules,
  updateBudgetRules,
  listBudgetsQueryRules,
} = require("../validators/budget.validators");
const {
  listBudgets,
  createBudget,
  updateBudget,
  deleteBudget,
} = require("../controllers/budget.controller");

const router = express.Router();

router
  .route("/")
  .get(listBudgetsQueryRules, validate, listBudgets)
  .post(createBudgetRules, validate, createBudget);

router
  .route("/:id")
  .put(validateObjectId(), updateBudgetRules, validate, updateBudget)
  .delete(validateObjectId(), deleteBudget);

module.exports = router;
