import { useMemo } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { formatMonth, getCurrentMonth, isValidMonthKey, shiftMonth } from "../utils/format.js";

/**
 * Month picker with previous/next arrows and a dropdown of recent months.
 * Purely controlled: the parent owns the selected "YYYY-MM" value.
 */
export default function MonthSwitcher({ month, onChange }) {
  const options = useMemo(() => {
    const current = getCurrentMonth();
    const months = [];
    for (let offset = -11; offset <= 1; offset += 1) {
      months.push(shiftMonth(current, offset));
    }
    // Keep an out-of-range month (e.g. opened from an old link) selectable.
    if (!months.includes(month)) months.push(month);
    return [...new Set(months)].sort().reverse();
  }, [month]);

  const select = (value) => {
    if (isValidMonthKey(value)) onChange(value);
  };

  return (
    <div className="month-switcher" role="group" aria-label="Select month">
      <button
        type="button"
        className="month-arrow"
        onClick={() => select(shiftMonth(month, -1))}
        aria-label="Previous month"
      >
        <ChevronLeft size={18} />
      </button>

      <div className="month-select-wrap">
        <CalendarDays size={15} />
        <select
          id="month-select"
          name="month"
          value={month}
          onChange={(event) => select(event.target.value)}
          aria-label="Month"
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {formatMonth(option)}
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        className="month-arrow"
        onClick={() => select(shiftMonth(month, 1))}
        aria-label="Next month"
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
