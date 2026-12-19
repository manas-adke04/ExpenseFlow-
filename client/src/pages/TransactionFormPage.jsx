import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Loader2,
  Save,
} from "lucide-react";
import PageHeader from "../components/PageHeader.jsx";
import { ErrorState, LoadingState } from "../components/StateViews.jsx";
import { ApiError, transactionsApi } from "../api/client.js";
import { PAYMENT_METHODS, categoriesForType } from "../constants.js";
import { todayISO } from "../utils/format.js";

const AMOUNT_REGEX = /^\d+(\.\d{1,2})?$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const emptyForm = () => ({
  type: "expense",
  amount: "",
  category: "",
  date: todayISO(),
  method: "upi",
  note: "",
});

/** Client-side validation mirrors the server rules for instant feedback. */
function validateForm(form) {
  const errors = {};

  const amount = form.amount.trim();
  if (!amount) {
    errors.amount = "Amount is required";
  } else if (!AMOUNT_REGEX.test(amount) || Number(amount) <= 0) {
    errors.amount = "Enter an amount greater than 0 with up to 2 decimals";
  }

  if (!form.category) {
    errors.category = "Category is required";
  } else if (!categoriesForType(form.type).includes(form.category)) {
    errors.category = "Choose a category that matches the transaction type";
  }

  if (!form.date) {
    errors.date = "Date is required";
  } else if (!DATE_REGEX.test(form.date)) {
    errors.date = "Use a valid date in YYYY-MM-DD format";
  }

  if (!form.method) {
    errors.method = "Payment method is required";
  }

  if (form.note.length > 200) {
    errors.note = "Note cannot exceed 200 characters";
  }

  return errors;
}

export default function TransactionFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(emptyForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);

  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Edit mode: load the existing transaction into the form.
  useEffect(() => {
    if (!isEdit) return undefined;

    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    transactionsApi
      .get(id)
      .then((transaction) => {
        if (cancelled) return;
        setForm({
          type: transaction.type,
          amount: String(transaction.amount),
          category: transaction.category,
          date: String(transaction.date).slice(0, 10),
          method: transaction.method || "other",
          note: transaction.note || "",
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(
          err.status === 404
            ? "This transaction no longer exists. It may have been deleted."
            : err.message
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, isEdit, reloadKey]);

  const clearFieldError = (name) => {
    setFieldErrors((previous) => {
      if (!previous[name]) return previous;
      const next = { ...previous };
      delete next[name];
      return next;
    });
  };

  const setField = (name, value) => {
    setForm((previous) => ({ ...previous, [name]: value }));
    clearFieldError(name);
  };

  const changeType = (nextType) => {
    setForm((previous) => ({
      ...previous,
      type: nextType,
      category: categoriesForType(nextType).includes(previous.category)
        ? previous.category
        : "",
    }));
    clearFieldError("category");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError(null);

    const errors = validateForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const payload = {
      type: form.type,
      amount: Number(form.amount.trim()),
      category: form.category,
      date: form.date,
      method: form.method,
      note: form.note.trim(),
    };

    setSubmitting(true);
    try {
      const saved = isEdit
        ? await transactionsApi.update(id, payload)
        : await transactionsApi.create(payload);

      const savedMonth = String(saved.date).slice(0, 7);
      navigate(`/transactions?month=${savedMonth}`, {
        state: {
          flash: isEdit
            ? "Transaction updated successfully."
            : "Transaction added successfully.",
        },
      });
    } catch (err) {
      if (err instanceof ApiError && err.errors?.length) {
        const mapped = {};
        err.errors.forEach(({ field, message }) => {
          mapped[field] = message;
        });
        setFieldErrors(mapped);
        setFormError("Please fix the highlighted fields and try again.");
      } else {
        setFormError(err.message || "Could not save the transaction. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const categories = categoriesForType(form.type);

  return (
    <div className="form-page">
      <Link to="/transactions" className="back-link">
        <ArrowLeft size={16} /> Back to transactions
      </Link>

      <PageHeader
        title={isEdit ? "Edit transaction" : "Add transaction"}
        subtitle={
          isEdit
            ? "Update the details of this entry and save your changes."
            : "Log a new expense or income in a few seconds."
        }
      />

      {loading ? (
        <div className="card">
          <LoadingState label="Loading transaction..." />
        </div>
      ) : loadError ? (
        <div className="card">
          <ErrorState message={loadError} onRetry={() => setReloadKey((key) => key + 1)} />
        </div>
      ) : (
        <form className="card form-card" onSubmit={handleSubmit} noValidate>
          {formError && (
            <div className="banner banner-error" role="alert">
              {formError}
            </div>
          )}

          <div className="field">
            <span className="field-label">Transaction type</span>
            <div className="type-toggle" role="group" aria-label="Transaction type">
              <button
                type="button"
                className={`type-option expense${form.type === "expense" ? " active" : ""}`}
                onClick={() => changeType("expense")}
                aria-pressed={form.type === "expense"}
              >
                <ArrowDownRight size={18} /> Expense
              </button>
              <button
                type="button"
                className={`type-option income${form.type === "income" ? " active" : ""}`}
                onClick={() => changeType("income")}
                aria-pressed={form.type === "income"}
              >
                <ArrowUpRight size={18} /> Income
              </button>
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label className="field-label" htmlFor="amount">
                Amount
              </label>
              <div className="input-affix">
                <span className="prefix">₹</span>
                <input
                  id="amount"
                  name="amount"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.00"
                  className={`input${fieldErrors.amount ? " has-error" : ""}`}
                  value={form.amount}
                  onChange={(event) => setField("amount", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.amount)}
                  aria-describedby={fieldErrors.amount ? "amount-error" : undefined}
                  autoFocus={!isEdit}
                />
              </div>
              {fieldErrors.amount && (
                <p className="field-error" id="amount-error">
                  {fieldErrors.amount}
                </p>
              )}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="date">
                Date
              </label>
              <input
                id="date"
                name="date"
                type="date"
                className={`input${fieldErrors.date ? " has-error" : ""}`}
                value={form.date}
                onChange={(event) => setField("date", event.target.value)}
                aria-invalid={Boolean(fieldErrors.date)}
              />
              {fieldErrors.date && <p className="field-error">{fieldErrors.date}</p>}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="category">
                Category
              </label>
              <select
                id="category"
                name="category"
                className={`select${fieldErrors.category ? " has-error" : ""}`}
                value={form.category}
                onChange={(event) => setField("category", event.target.value)}
                aria-invalid={Boolean(fieldErrors.category)}
              >
                <option value="">Select category</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              {fieldErrors.category && <p className="field-error">{fieldErrors.category}</p>}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="method">
                Payment method
              </label>
              <select
                id="method"
                name="method"
                className={`select${fieldErrors.method ? " has-error" : ""}`}
                value={form.method}
                onChange={(event) => setField("method", event.target.value)}
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method.value} value={method.value}>
                    {method.label}
                  </option>
                ))}
              </select>
              {fieldErrors.method && <p className="field-error">{fieldErrors.method}</p>}
            </div>

            <div className="field full">
              <div className="field-label-row">
                <label className="field-label" htmlFor="note">
                  Note <span className="optional">(optional)</span>
                </label>
                <span className={`char-count${form.note.length > 200 ? " over" : ""}`}>
                  {form.note.length}/200
                </span>
              </div>
              <textarea
                id="note"
                name="note"
                rows={3}
                className={`textarea${fieldErrors.note ? " has-error" : ""}`}
                placeholder="e.g. Groceries at DMart"
                value={form.note}
                onChange={(event) => setField("note", event.target.value)}
                aria-invalid={Boolean(fieldErrors.note)}
              />
              {fieldErrors.note && <p className="field-error">{fieldErrors.note}</p>}
            </div>
          </div>

          <div className="form-actions">
            <Link to="/transactions" className="btn btn-ghost">
              Cancel
            </Link>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 size={17} className="spin" /> Saving...
                </>
              ) : (
                <>
                  <Save size={17} /> {isEdit ? "Save changes" : "Add transaction"}
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
