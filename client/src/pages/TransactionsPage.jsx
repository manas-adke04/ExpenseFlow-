import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Pencil, Plus, Receipt, Search, Trash2, X } from "lucide-react";
import CategoryIcon, { CategoryBadge } from "../components/CategoryIcon.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import MethodPill from "../components/MethodPill.jsx";
import MonthSwitcher from "../components/MonthSwitcher.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews.jsx";
import { transactionsApi } from "../api/client.js";
import { ALL_CATEGORIES, categoriesForType } from "../constants.js";
import {
  formatCurrency,
  formatDate,
  formatMonth,
  formatSignedAmount,
  getCurrentMonth,
  isValidMonthKey,
  pluralize,
} from "../utils/format.js";

export default function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const monthParam = searchParams.get("month");
  const month = isValidMonthKey(monthParam) ? monthParam : getCurrentMonth();

  const setMonth = (value) => {
    if (!isValidMonthKey(value)) return;
    const next = new URLSearchParams(searchParams);
    next.set("month", value);
    setSearchParams(next, { replace: true });
  };

  const [type, setType] = useState("all");
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [flash, setFlash] = useState(location.state?.flash || null);

  // Show a one-time success message passed from the form page, then clear the
  // navigation state so refreshing the page does not repeat it.
  useEffect(() => {
    if (location.state?.flash) {
      setFlash(location.state.flash);
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
  }, [location.state, location.pathname, location.search, navigate]);

  // Debounce the search box so we do not fire a request on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    transactionsApi
      .list({
        month,
        type: type === "all" ? undefined : type,
        category: category === "all" ? undefined : category,
        search: debouncedSearch || undefined,
      })
      .then((data) => {
        if (!cancelled) setTransactions(data);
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
  }, [month, type, category, debouncedSearch, reloadKey]);

  const categoryOptions = useMemo(() => {
    if (type === "income") return categoriesForType("income");
    if (type === "expense") return categoriesForType("expense");
    return ALL_CATEGORIES;
  }, [type]);

  const filtersActive = type !== "all" || category !== "all" || search.trim() !== "";

  const changeType = (nextType) => {
    setType(nextType);
    if (nextType !== "all" && category !== "all" && !categoriesForType(nextType).includes(category)) {
      setCategory("all");
    }
  };

  const clearFilters = () => {
    setType("all");
    setCategory("all");
    setSearch("");
  };

  const totals = useMemo(
    () =>
      transactions.reduce(
        (acc, transaction) => {
          if (transaction.type === "income") acc.income += transaction.amount;
          else acc.expense += transaction.amount;
          return acc;
        },
        { income: 0, expense: 0 }
      ),
    [transactions]
  );

  const handleDelete = async () => {
    const target = deleteTarget;
    await transactionsApi.remove(target._id);
    setDeleteTarget(null);
    setTransactions((previous) => previous.filter((item) => item._id !== target._id));
    setFlash("Transaction deleted.");
  };

  return (
    <div className="transactions-page">
      <PageHeader
        title="Transactions"
        subtitle="Search, filter and manage every income and expense entry."
      >
        <MonthSwitcher month={month} onChange={setMonth} />
        <Link to="/transactions/new" className="btn btn-primary">
          <Plus size={18} /> Add Transaction
        </Link>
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

      <div className="card filters-card">
        <div className="search-field">
          <Search size={17} className="search-icon" />
          <input
            type="search"
            name="search"
            className="input search-input"
            placeholder="Search notes or categories..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search transactions"
          />
        </div>

        <div className="segmented" role="group" aria-label="Filter by type">
          {[
            ["all", "All"],
            ["expense", "Expenses"],
            ["income", "Income"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={type === value ? "active" : ""}
              onClick={() => changeType(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          name="category"
          className="select filter-select"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          aria-label="Filter by category"
        >
          <option value="all">All categories</option>
          {categoryOptions.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        {filtersActive && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
            <X size={15} /> Clear filters
          </button>
        )}
      </div>

      <div className="list-summary">
        <span className="list-summary-count">
          {loading
            ? "Loading..."
            : `${pluralize(transactions.length, "transaction")} in ${formatMonth(month)}`}
        </span>
        {!loading && !error && transactions.length > 0 && (
          <div className="list-totals">
            <span className="total-chip income">Income {formatCurrency(totals.income)}</span>
            <span className="total-chip expense">
              Expenses {formatCurrency(totals.expense)}
            </span>
            <span className="total-chip">Net {formatCurrency(totals.income - totals.expense)}</span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="card">
          <LoadingState label="Fetching transactions..." />
        </div>
      ) : error ? (
        <div className="card">
          <ErrorState message={error} onRetry={() => setReloadKey((key) => key + 1)} />
        </div>
      ) : transactions.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Receipt}
            title={
              filtersActive
                ? "No matching transactions"
                : `No transactions in ${formatMonth(month)}`
            }
            message={
              filtersActive
                ? "Try adjusting or clearing your filters."
                : "Add your first income or expense for this month to get started."
            }
          >
            {filtersActive ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
                Clear filters
              </button>
            ) : (
              <Link to="/transactions/new" className="btn btn-primary btn-sm">
                <Plus size={16} /> Add Transaction
              </Link>
            )}
          </EmptyState>
        </div>
      ) : (
        <div className="card table-card">
          <div className="table-wrap">
            <table className="tx-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Note</th>
                  <th>Method</th>
                  <th className="align-right">Amount</th>
                  <th className="align-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((transaction) => (
                  <tr key={transaction._id}>
                    <td className="tx-date">{formatDate(transaction.date)}</td>
                    <td>
                      <CategoryBadge category={transaction.category} />
                    </td>
                    <td className="tx-note">
                      {transaction.note || <span className="muted">—</span>}
                    </td>
                    <td>
                      <MethodPill method={transaction.method} />
                    </td>
                    <td className={`align-right tx-amount ${transaction.type}`}>
                      {formatSignedAmount(transaction.amount, transaction.type)}
                    </td>
                    <td className="align-right">
                      <div className="row-actions">
                        <Link
                          to={`/transactions/${transaction._id}/edit`}
                          className="btn-icon"
                          title="Edit transaction"
                          aria-label={`Edit ${transaction.category} transaction`}
                        >
                          <Pencil size={16} />
                        </Link>
                        <button
                          type="button"
                          className="btn-icon danger"
                          title="Delete transaction"
                          aria-label={`Delete ${transaction.category} transaction`}
                          onClick={() => setDeleteTarget(transaction)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this transaction?"
        message={
          deleteTarget
            ? `"${deleteTarget.note || deleteTarget.category}" (${formatCurrency(deleteTarget.amount)}, ${formatDate(deleteTarget.date)}) will be permanently removed. This can't be undone.`
            : ""
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
