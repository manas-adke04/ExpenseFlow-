/** Formats a number as Indian Rupees, e.g. 25199.5 -> "₹25,199.50". */
export function formatCurrency(value, { showDecimals } = {}) {
  const amount = Number(value) || 0;
  const decimals = showDecimals ?? (Number.isInteger(amount) ? 0 : 2);

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

/** Returns "+₹1,200" for income and "−₹450" for expenses (true minus sign). */
export function formatSignedAmount(amount, type) {
  const sign = type === "income" ? "+" : "−";
  return `${sign}${formatCurrency(Math.abs(Number(amount) || 0))}`;
}

/**
 * Formats a "YYYY-MM-DD" calendar date for display. Dates are treated as UTC
 * calendar dates so they never shift by a day in other timezones.
 */
export function formatDate(dateString, options = { day: "numeric", month: "short", year: "numeric" }) {
  if (!dateString) return "";
  const datePart = String(dateString).slice(0, 10);
  const date = new Date(`${datePart}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return datePart;

  return new Intl.DateTimeFormat("en-IN", { ...options, timeZone: "UTC" }).format(date);
}

/** Formats a "YYYY-MM" key as "December 2026". */
export function formatMonth(monthKey, { short = false } = {}) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(monthKey))) return String(monthKey || "");
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, 1));

  return new Intl.DateTimeFormat("en-IN", {
    month: short ? "short" : "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Returns the month key ("YYYY-MM") for the user's current local month. */
export function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

/** Returns today's local date as "YYYY-MM-DD" (for date inputs & defaults). */
export function todayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Shifts a "YYYY-MM" month key by a number of months (can be negative). */
export function shiftMonth(monthKey, delta) {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function isValidMonthKey(value) {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}
