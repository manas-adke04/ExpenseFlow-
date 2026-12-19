import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  ArrowLeftRight,
  LayoutDashboard,
  Lightbulb,
  Plus,
  Target,
  Wallet,
} from "lucide-react";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/budgets", label: "Budgets", icon: Target },
];

export default function Layout() {
  const location = useLocation();

  // Start each new page at the top of the viewport.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link to="/" className="brand" aria-label="ExpenseFlow home">
          <span className="brand-mark">
            <Wallet size={22} strokeWidth={2.4} />
          </span>
          <span className="brand-text">
            <span className="brand-name">ExpenseFlow</span>
            <span className="brand-tagline">Personal finance tracker</span>
          </span>
        </Link>

        <Link to="/transactions/new" className="btn sidebar-cta">
          <Plus size={18} strokeWidth={2.6} />
          Add Transaction
        </Link>

        <nav className="nav" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-tip">
          <span className="sidebar-tip-icon">
            <Lightbulb size={16} />
          </span>
          <p>Set category budgets to spot overspending before the month ends.</p>
        </div>
      </aside>

      <main className="app-main">
        <div className="page">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
