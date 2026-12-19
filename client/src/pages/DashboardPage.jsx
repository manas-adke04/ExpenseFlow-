import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Plus,
  Receipt,
  Target,
} from "lucide-react";
import CategoryIcon from "../components/CategoryIcon.jsx";
import MonthSwitcher from "../components/MonthSwitcher.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusPill from "../components/StatusPill.jsx";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews.jsx";
import { transactionsApi } from "../api/client.js";
import { categoryColor } from "../constants.js";
import {
  formatCurrency,
  formatDate,
  formatMonth,
  formatSignedAmount,
  getCurrentMonth,
  pluralize,
} from "../utils/format.js";

function StatCard({ icon: Icon, tone, label, value, hint, valueClass = "" }) {
  return (
    <article className="card stat-card">
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <span className={`stat-icon ${tone}`}>
          <Icon size={19} />
        </span>
      </div>
      <div className={`stat-value ${valueClass}`}>{value}</div>
      <div className="stat-hint">{hint}</div>
    </article>
  );
}

export default function DashboardPage() {
  const [month, setMonth] = useState(getCurrentMonth());
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [breakdownType, setBreakdownType] = useState("expense");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setSummary(null);

    transactionsApi
      .summary(month)
      .then((data) => {
        if (!cancelled) setSummary(data);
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

  const displayMonth = formatMonth(month);

  return (
    <div className="dashboard-page">
      <PageHeader title="Dashboard" subtitle={`Your money at a glance for ${displayMonth}.`}>
        <MonthSwitcher month={month} onChange={setMonth} />
      </PageHeader>

      {loading && !summary ? (
        <div className="card">
          <LoadingState label="Crunching your numbers..." />
        </div>
      ) : error ? (
        <div className="card">
          <ErrorState message={error} onRetry={() => setReloadKey((key) => key + 1)} />
        </div>
      ) : summary ? (
        <DashboardContent
          summary={summary}
          month={month}
          displayMonth={displayMonth}
          breakdownType={breakdownType}
          setBreakdownType={setBreakdownType}
        />
      ) : null}
    </div>
  );
}

function DashboardContent({ summary, month, displayMonth, breakdownType, setBreakdownType }) {
  const incomeCount = summary.incomeByCategory.reduce((sum, row) => sum + row.count, 0);
  const expenseCount = summary.expenseByCategory.reduce((sum, row) => sum + row.count, 0);
  const budgetsToWatch = summary.budgets.filter((budget) => budget.status !== "ok").length;
  const breakdownItems =
    breakdownType === "expense" ? summary.expenseByCategory : summary.incomeByCategory;

  return (
    <>
      <section className="stats-grid" aria-label="Monthly summary">
        <StatCard
          icon={ArrowUpRight}
          tone="income"
          label="Total Income"
          value={formatCurrency(summary.income)}
          valueClass="positive"
          hint={`${pluralize(incomeCount, "credit")} in ${formatMonth(month, { short: true })}`}
        />
        <StatCard
          icon={ArrowDownRight}
          tone="expense"
          label="Total Expenses"
          value={formatCurrency(summary.expense)}
          valueClass="negative"
          hint={`${pluralize(expenseCount, "debit")} in ${formatMonth(month, { short: true })}`}
        />
        <StatCard
          icon={ArrowUpRight}
          tone="brand"
          label="Net Balance"
          value={formatCurrency(summary.balance)}
          valueClass={summary.balance >= 0 ? "positive" : "negative"}
          hint={
            summary.savingsRate !== null
              ? `Savings rate ${summary.savingsRate}% of income`
              : "No income recorded this month"
          }
        />
        <StatCard
          icon={Target}
          tone="amber"
          label="Budgets to Watch"
          value={summary.budgets.length === 0 ? "—" : `${budgetsToWatch}`}
          hint={
            summary.budgets.length === 0
              ? "No budgets set for this month"
              : budgetsToWatch === 0
                ? `All ${pluralize(summary.budgets.length, "budget")} on track`
                : `${budgetsToWatch} of ${pluralize(summary.budgets.length, "budget")} need attention`
          }
        />
      </section>

      <section className="dashboard-grid">
        <div className="card card-pad breakdown-card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Spending breakdown</h2>
              <p className="card-subtitle">Where your money moved in {displayMonth}</p>
            </div>
            <div className="segmented" role="group" aria-label="Breakdown type">
              <button
                type="button"
                className={breakdownType === "expense" ? "active" : ""}
                onClick={() => setBreakdownType("expense")}
              >
                Expenses
              </button>
              <button
                type="button"
                className={breakdownType === "income" ? "active" : ""}
                onClick={() => setBreakdownType("income")}
              >
                Income
              </button>
            </div>
          </div>

          {breakdownItems.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title={`No ${breakdownType === "expense" ? "expenses" : "income"} recorded`}
              message={`Nothing logged for ${displayMonth} yet.`}
            >
              <Link to="/transactions/new" className="btn btn-primary btn-sm">
                <Plus size={16} /> Add Transaction
              </Link>
            </EmptyState>
          ) : (
            <div className="breakdown-list">
              {breakdownItems.map((item) => {
                const color = categoryColor(item.category);
                return (
                  <div className="breakdown-row" key={item.category}>
                    <CategoryIcon category={item.category} size="lg" />
                    <div className="breakdown-body">
                      <div className="breakdown-line">
                        <div className="breakdown-label">
                          <span className="breakdown-name">{item.category}</span>
                          <span className="breakdown-meta">
                            {pluralize(item.count, "transaction")}
                          </span>
                        </div>
                        <div className="breakdown-amount">
                          {formatCurrency(item.total)}
                          <span className="breakdown-percent">{item.percent}%</span>
                        </div>
                      </div>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{
                            width: `${Math.max(item.percent, 2)}%`,
                            background: `linear-gradient(90deg, ${color}, ${color}cc)`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card card-pad budgets-watch-card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Budget watch</h2>
              <p className="card-subtitle">Limits closest to the edge</p>
            </div>
            <Link to={`/budgets?month=${month}`} className="link-arrow">
              Manage <ArrowRight size={15} />
            </Link>
          </div>

          {summary.budgets.length === 0 ? (
            <EmptyState
              icon={Target}
              title="No budgets yet"
              message={`Set a monthly limit for a category in ${displayMonth}.`}
            >
              <Link to={`/budgets?month=${month}`} className="btn btn-ghost btn-sm">
                Create budget
              </Link>
            </EmptyState>
          ) : (
            <div className="budget-mini-list">
              {summary.budgets.slice(0, 4).map((budget) => (
                <div className="budget-mini" key={budget._id}>
                  <div className="budget-mini-top">
                    <span className="budget-mini-name">{budget.category}</span>
                    <StatusPill status={budget.status} />
                  </div>
                  <div className="bar-track">
                    <div
                      className={`bar-fill status-${budget.status}`}
                      style={{ width: `${Math.min(budget.percentUsed, 100)}%` }}
                    />
                  </div>
                  <div className="budget-mini-meta">
                    <span>
                      {formatCurrency(budget.spent)} of {formatCurrency(budget.limit)}
                    </span>
                    <span className="budget-mini-pct">{budget.percentUsed}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="card card-pad recent-card">
        <div className="card-head">
          <div>
            <h2 className="card-title">Recent transactions</h2>
            <p className="card-subtitle">Latest activity in {displayMonth}</p>
          </div>
          <Link to={`/transactions?month=${month}`} className="link-arrow">
            View all <ArrowRight size={15} />
          </Link>
        </div>

        {summary.recentTransactions.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="Nothing here yet"
            message={`No transactions recorded in ${displayMonth}.`}
          >
            <Link to="/transactions/new" className="btn btn-primary btn-sm">
              <Plus size={16} /> Add Transaction
            </Link>
          </EmptyState>
        ) : (
          <div className="tx-list">
            {summary.recentTransactions.map((transaction) => (
              <div className="tx-row" key={transaction._id}>
                <CategoryIcon category={transaction.category} />
                <div className="tx-main">
                  <div className="tx-title">{transaction.note || transaction.category}</div>
                  <div className="tx-sub">
                    <span>{transaction.note ? transaction.category : "No note added"}</span>
                    <span className="dot-sep">·</span>
                    <span>{formatDate(transaction.date)}</span>
                  </div>
                </div>
                <div className={`tx-amount ${transaction.type}`}>
                  {formatSignedAmount(transaction.amount, transaction.type)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
