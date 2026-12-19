const mongoose = require("mongoose");
const { TRANSACTION_TYPES, EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS, MAX_AMOUNT } = require("../config/constants");

const transactionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: [true, "Type is required"],
      enum: { values: TRANSACTION_TYPES, message: `Type must be one of: ${TRANSACTION_TYPES.join(", ")}` },
    },
    amount: {
      type: Number,
      required: [true, "Amount is required"],
      min: [0.01, "Amount must be greater than 0"],
      max: [MAX_AMOUNT, `Amount cannot exceed ${MAX_AMOUNT}`],
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      trim: true,
      validate: {
        validator(value) {
          // Incomes and expenses use different category vocabularies.
          const allowed = this.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
          return allowed.includes(value);
        },
        message: "Category is not valid for the selected transaction type",
      },
    },
    date: {
      type: Date,
      required: [true, "Date is required"],
    },
    method: {
      type: String,
      enum: { values: PAYMENT_METHODS, message: `Method must be one of: ${PAYMENT_METHODS.join(", ")}` },
      default: "other",
    },
    note: {
      type: String,
      trim: true,
      maxlength: [200, "Note cannot exceed 200 characters"],
      default: "",
    },
  },
  {
    timestamps: true,
    toJSON: { transform: serialize },
    toObject: { transform: serialize },
  }
);

// Transactions are almost always read newest-first, optionally by type/category.
transactionSchema.index({ date: -1, createdAt: -1 });
transactionSchema.index({ type: 1, category: 1, date: -1 });

/** Exposes dates as calendar dates ("YYYY-MM-DD") instead of full ISO timestamps. */
function serialize(doc, ret) {
  if (ret.date instanceof Date) {
    ret.date = ret.date.toISOString().slice(0, 10);
  }
  delete ret.__v;
  return ret;
}

module.exports = mongoose.model("Transaction", transactionSchema);
