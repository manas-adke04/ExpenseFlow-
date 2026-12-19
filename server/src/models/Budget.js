const mongoose = require("mongoose");
const { EXPENSE_CATEGORIES, MAX_AMOUNT } = require("../config/constants");

const budgetSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      required: [true, "Category is required"],
      enum: { values: EXPENSE_CATEGORIES, message: "Category must be a valid expense category" },
    },
    month: {
      type: String,
      required: [true, "Month is required"],
      match: [/^\d{4}-(0[1-9]|1[0-2])$/, "Month must be in YYYY-MM format"],
    },
    limit: {
      type: Number,
      required: [true, "Limit is required"],
      min: [1, "Limit must be at least 1"],
      max: [MAX_AMOUNT, `Limit cannot exceed ${MAX_AMOUNT}`],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// A user can define at most one budget per category per month. The compound
// unique index enforces this at the database level, even under concurrent requests.
budgetSchema.index({ category: 1, month: 1 }, { unique: true });

module.exports = mongoose.model("Budget", budgetSchema);
