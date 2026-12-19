/**
 * Frontend domain constants.
 * These mirror server/src/config/constants.js - the backend remains the
 * source of truth and rejects anything outside these vocabularies.
 */
import {
  Utensils,
  Home,
  Car,
  ShoppingBag,
  Receipt,
  Film,
  HeartPulse,
  GraduationCap,
  MoreHorizontal,
  Wallet,
  Laptop,
  Gift,
  TrendingUp,
  RotateCcw,
  Tag,
  Smartphone,
  CreditCard,
  Banknote,
  Landmark,
  CircleDollarSign,
} from "lucide-react";

export const EXPENSE_CATEGORIES = [
  "Food & Dining",
  "Rent",
  "Transport",
  "Shopping",
  "Bills & Utilities",
  "Entertainment",
  "Health",
  "Education",
  "Other",
];

export const INCOME_CATEGORIES = [
  "Salary / Stipend",
  "Freelance",
  "Pocket Money",
  "Interest",
  "Refund",
  "Other",
];

export const ALL_CATEGORIES = [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])];

export const PAYMENT_METHODS = [
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "cash", label: "Cash" },
  { value: "bank", label: "Bank Transfer" },
  { value: "other", label: "Other" },
];

export const METHOD_LABELS = Object.fromEntries(PAYMENT_METHODS.map((m) => [m.value, m.label]));

export const METHOD_ICONS = {
  upi: Smartphone,
  card: CreditCard,
  cash: Banknote,
  bank: Landmark,
  other: CircleDollarSign,
};

export const CATEGORY_COLORS = {
  "Food & Dining": "#f97316",
  Rent: "#8b5cf6",
  Transport: "#0ea5e9",
  Shopping: "#ec4899",
  "Bills & Utilities": "#eab308",
  Entertainment: "#f43f5e",
  Health: "#14b8a6",
  Education: "#6366f1",
  Other: "#64748b",
  "Salary / Stipend": "#10b981",
  Freelance: "#22c55e",
  "Pocket Money": "#84cc16",
  Interest: "#06b6d4",
  Refund: "#a855f7",
};

export const CATEGORY_ICONS = {
  "Food & Dining": Utensils,
  Rent: Home,
  Transport: Car,
  Shopping: ShoppingBag,
  "Bills & Utilities": Receipt,
  Entertainment: Film,
  Health: HeartPulse,
  Education: GraduationCap,
  Other: MoreHorizontal,
  "Salary / Stipend": Wallet,
  Freelance: Laptop,
  "Pocket Money": Gift,
  Interest: TrendingUp,
  Refund: RotateCcw,
};

export const categoryColor = (category) => CATEGORY_COLORS[category] || "#64748b";

export const categoryIcon = (category) => CATEGORY_ICONS[category] || Tag;

/** Categories valid for a given transaction type. */
export const categoriesForType = (type) =>
  type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
