import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Check,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Target,
  Trash2,
  X,
} from "lucide-react";
import CategoryIcon from "../components/CategoryIcon.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import MonthSwitcher from "../components/MonthSwitcher.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusPill from "../components/StatusPill.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews.jsx";
import { budgetsApi } from "../api/client.js";
import { EXPENSE_CATEGORIES } from "../constants.js";
import {
  formatCurrency,
  formatMonth,
  getCurrentMonth,
  isValidMonthKey,
} from "../utils/format.js";

const LIMIT_REGEX = /^\d+(\.\d{1,2})?$/;

function validateLimit(value) {
  const trimmed = value.trim();
  if (!trimmed) return "Limit is required";
  if (!LIMIT_REGEX.test(trimmed) || Number(trimmed) <= 0) {
    return "Enter a limit greater than 0 with up to 2 decimals";
  }
  return null;
}

export default function BudgetsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const monthParam = searchParams.get("month");
  const month = isValidMonthKey(monthParam) ? monthParam : getCurrentMonth();

  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [flash, setFlash] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // "Create budget" form state
  const [addForm, setAddForm] = useState({ category: "", limit: "" });
  const [addErrors, setAddErrors] = useState({});
  const [addError, setAddError] = useState(null);
  const [adding, setAdding] = useState(false);

  // Inline "edit limit" state
  const [editingId, setEditingId] = useState(null);
  const [editLimit, setEditLimit] = useState("");
  const [editError, setEditError] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const setMonth = (value) => {
    if (!isValidMonthKey(value)) return;
    const next = new URLSearchParams(searchParams);
    next.set("month", value);
    setSearchParams(next, { replace: true });
    setFlash(null);
    setDeleteTarget(null);
    cancelEdit();
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    budgetsApi
      .list(month)
      .then((data) => {
        if (!cancelled) setBudgets(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [month, reloadKey]);

  const refresh = () => setReloadKey((key) => key + 1);

  const usedCategories = useMemo(
    () => new Set(budgets.map((budget) => budget.category)),
    [budgets]
  );
  const availableCategories = useMemo(
    () => EXPENSE_CATEGORIES.filter((category) => !usedCategories.has(category)),
    [usedCategories]
  );

  // Keep the category dropdown on a sensible value as budgets are added/removed.
  useEffect(() => {
    setAddForm((previous) => {
      if (previous.category && availableCategories.includes(previous.category)) {
        return previous;
      }
      return { ...previous, category: availableCategories[0] || "" };
    });
  }, [availableCategories]);

  const totals = useMemo(
    () =>
      budgets.reduce(
        (acc, budget) => ({ limit: acc.limit + budget.limit, spent: acc.spent + budget.spent }),
        { limit: 0, spent: 0 }
      ),
    [budgets]
  );
  const remainingTotal = totals.limit - totals.spent;

  const handleAdd = async (event) => {
    event.preventDefault();
    setAddError(null);

    const errors = {};
    if (!addForm.category) errors.category = "Category is required";
    const limitError = validateLimit(addForm.limit);
    if (limitError) errors.limit = limitError;

    if (Object.keys(errors).length > 0) {
      setAddErrors(errors);
      return;
    }

    setAdding(true);
    try {
      await budgetsApi.create({
        category: addForm.category,
        month,
        limit: Number(addForm.limit.trim()),
      });
      setAddForm((previous) => ({ ...previous, limit: "" }));
      setAddErrors({});
      setFlash("Budget created.");
      refresh();
    } catch (err) {
      if (err.errors?.length) {
        const mapped = {};
        err.errors.forEach(({ field, message }) => {
          mapped[field] = message;
        });
        setAddErrors(mapped);
        setAddError("Please fix the highlighted fields and try again.");
      } else {
        setAddError(err.message || "Could not create the budget. Please try again.");
      }
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (budget) => {
    setEditingId(budget._id);
    setEditLimit(String(budget.limit));
    setEditError(null);
  };

  function cancelEdit() {
    setEditingId(null);
    setEditLimit("");
    setEditError(null);
  }

  const saveEdit = async (budget) => {
    const limitError = validateLimit(editLimit);
    if (limitError) {
      setEditError(limitError);
      return;
    }

    setSavingEdit(true);
    try {
      await budgetsApi.update(budget._id, { limit: Number(editLimit.trim()) });
      cancelEdit();
      setFlash("Budget updated.");
      refresh();
    } catch (err) {
      setEditError(err.message || "Could not update the budget. Please try again.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    await budgetsApi.remove(deleteTarget._id);
    setDeleteTarget(null);
    setFlash("Budget deleted.");
    refresh();
  };

  const displayMonth = formatMonth(month);

  return (
    <div className="budgets-page">
      <PageHeader
        title="Budgets"
        subtitle="Set monthly limits per category and track how close you are."
      >
        <MonthSwitcher month={month} onChange={setMonth} />
      </PageHeader>

      {flash && (
        <div className="banner banner-success" role="status">
          <CheckCircle2 size={18} />
          <span>{flash}</span>
          <button
            type="button"
            className="banner-close"
            onClick={() => setFlash(null)}
            aria-label="Dismiss message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <section className="card card-pad budget-add-card">
        <div className="card-head">
          <div>
            <h2 className="card-title">Create a budget</h2>
            <p className="card-subtitle">
              Set a monthly spending limit for an expense category in {displayMonth}.
            </p>
          </div>
        </div>

        {availableCategories.length === 0 ? (
          <p className="muted-note">
            Every expense category already has a budget for {displayMonth}. Edit a limit or
            remove a budget to free up a category.
          </p>
        ) : (
          <form className="budget-add-form" onSubmit={handleAdd} noValidate>
            <div className="field">
              <label className="field-label" htmlFor="budget-category">
                Category
              </label>
              <select
                id="budget-category"
                name="category"
                className={`select${addErrors.category ? " has-error" : ""}`}
                value={addForm.category}
                onChange={(event) => {
                  setAddForm((previous) => ({ ...previous, category: event.target.value }));
                  setAddErrors((previous) => ({ ...previous, category: undefined }));
                }}
              >
                {availableCategories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              {addErrors.category && <p className="field-error">{addErrors.category}</p>}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="budget-limit">
                Monthly limit
              </label>
              <div className="input-affix">
                <span className="prefix">₹</span>
                <input
                  id="budget-limit"
                  name="limit"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="e.g. 5000"
                  className={`input${addErrors.limit ? " has-error" : ""}`}
                  value={addForm.limit}
                  onChange={(event) => {
                    setAddForm((previous) => ({ ...previous, limit: event.target.value }));
                    setAddErrors((previous) => ({ ...previous, limit: undefined }));
                  }}
                />
              </div>
              {addErrors.limit && <p className="field-error">{addErrors.limit}</p>}
            </div>

            <button
              type="submit"
              className="btn btn-primary budget-add-btn"
              disabled={adding}
            >
              {adding ? <Loader2 size={17} className="spin" /> : <Plus size={17} />}
              {adding ? "Adding..." : "Add budget"}
            </button>
          </form>
        )}

        {addError && (
          <div className="banner banner-error" role="alert">
            {addError}
          </div>
        )}
      </section>

      {loading ? (
        <div className="card">
          <LoadingState label="Loading budgets..." />
        </div>
      ) : error ? (
        <div className="card">
          <ErrorState message={error} onRetry={refresh} />
        </div>
      ) : budgets.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Target}
            title={`No budgets for ${displayMonth}`}
            message="Use the form above to set your first limit. You can add a budget for every expense category."
          />
        </div>
      ) : (
        <>
          <div className="budget-summary">
            <div className="card mini-stat">
              <span>Total budgeted</span>
              <strong>{formatCurrency(totals.limit)}</strong>
            </div>
            <div className="card mini-stat">
              <span>Total spent</span>
              <strong>{formatCurrency(totals.spent)}</strong>
            </div>
            <div className={`card mini-stat${remainingTotal < 0 ? " negative" : ""}`}>
              <span>{remainingTotal < 0 ? "Over budget by" : "Remaining"}</span>
              <strong>{formatCurrency(Math.abs(remainingTotal))}</strong>
            </div>
          </div>

          <div className="budget-grid">
            {budgets.map((budget) => {
              const isEditing = editingId === budget._id;

              return (
                <article className={`card budget-card status-${budget.status}`} key={budget._id}>
                  <div className="budget-card-head">
                    <span className="budget-card-cat">
                      <CategoryIcon category={budget.category} size="sm" />
                      {budget.category}
                    </span>
                    <StatusPill status={budget.status} />
                  </div>

                  {isEditing ? (
                    <form
                      className="budget-edit-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        saveEdit(budget);
                      }}
                      noValidate
                    >
                      <label className="field-label" htmlFor={`edit-limit-${budget._id}`}>
                        New monthly limit
                      </label>
                      <div className="budget-edit-row">
                        <div className="input-affix">
                          <span className="prefix">₹</span>
                          <input
                            id={`edit-limit-${budget._id}`}
                            name="editLimit"
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            className={`input${editError ? " has-error" : ""}`}
                            value={editLimit}
                            onChange={(event) => {
                              setEditLimit(event.target.value);
                              setEditError(null);
                            }}
                            autoFocus
                          />
                        </div>
                        <button
                          type="submit"
                          className="btn btn-primary btn-sm"
                          disabled={savingEdit}
                        >
                          {savingEdit ? <Loader2 size={15} className="spin" /> : <Check size={15} />}
                          Save
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={cancelEdit}
                          disabled={savingEdit}
                        >
                          <X size={15} /> Cancel
                        </button>
                      </div>
                      {editError && <p className="field-error">{editError}</p>}
                    </form>
                  ) : (
                    <>
                      <div className="budget-card-amount">
                        <strong>{formatCurrency(budget.spent)}</strong>
                        <span>spent of {formatCurrency(budget.limit)}</span>
                      </div>

                      <div className="bar-track">
                        <div
                          className={`bar-fill status-${budget.status}`}
                          style={{ width: `${Math.min(budget.percentUsed, 100)}%` }}
                        />
                      </div>

                      <div className="budget-card-meta">
                        <span>{budget.percentUsed}% used</span>
                        <span className={budget.remaining < 0 ? "over-text" : ""}>
                          {budget.remaining < 0
                            ? `${formatCurrency(Math.abs(budget.remaining))} over`
                            : `${formatCurrency(budget.remaining)} left`}
                        </span>
                      </div>

                      <div className="budget-card-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => startEdit(budget)}
                        >
                          <Pencil size={14} /> Edit limit
                        </button>
                        <button
                          type="button"
                          className="btn-icon danger"
                          title="Delete budget"
                          aria-label={`Delete ${budget.category} budget`}
                          onClick={() => setDeleteTarget(budget)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this budget?"
        message={
          deleteTarget
            ? `The ${deleteTarget.category} budget of ${formatCurrency(deleteTarget.limit)} for ${displayMonth} will be removed. Your transactions will not be affected.`
            : ""
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
