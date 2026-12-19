/**
 * Date helpers.
 *
 * Design decision: a transaction date is a *calendar date*, not an instant.
 * We store every date as UTC midnight (e.g. 2026-12-05T00:00:00.000Z) and
 * always filter months using half-open UTC ranges [start, nextMonthStart).
 * That keeps month boundaries stable regardless of the server timezone.
 */

const MONTH_REGEX = /^(\d{4})-(0[1-9]|1[0-2])$/;
const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidMonth(value) {
  return typeof value === "string" && MONTH_REGEX.test(value);
}

function isValidDateOnly(value) {
  if (typeof value !== "string") return false;
  const match = DATE_ONLY_REGEX.exec(value);
  if (!match) return false;

  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  // Reject overflow dates such as 2026-02-31 (JS would roll them into March).
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Converts a validated "YYYY-MM-DD" string to a Date at UTC midnight. */
function dateOnlyToUTC(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/** Converts a Date back to its "YYYY-MM-DD" calendar representation. */
function toDateOnly(date) {
  return new Date(date).toISOString().slice(0, 10);
}

/** Returns the UTC [start, end) range covering a "YYYY-MM" month. */
function getMonthRange(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  return {
    start: new Date(Date.UTC(year, monthNumber - 1, 1)),
    end: new Date(Date.UTC(year, monthNumber, 1)),
  };
}

/** Current month key in UTC, e.g. "2026-12". */
function getCurrentMonth(date = new Date()) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

module.exports = {
  isValidMonth,
  isValidDateOnly,
  dateOnlyToUTC,
  toDateOnly,
  getMonthRange,
  getCurrentMonth,
};
