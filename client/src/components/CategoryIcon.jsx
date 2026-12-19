import { categoryColor, categoryIcon } from "../constants.js";

/** Colored rounded square with the category's icon. */
export default function CategoryIcon({ category, size = "md" }) {
  const Icon = categoryIcon(category);
  const color = categoryColor(category);

  return (
    <span
      className={`category-icon category-icon--${size}`}
      style={{ backgroundColor: `${color}1f`, color }}
      aria-hidden="true"
    >
      <Icon size={size === "sm" ? 15 : size === "lg" ? 20 : 17} />
    </span>
  );
}

/** Icon + category name, used in tables and cards. */
export function CategoryBadge({ category }) {
  return (
    <span className="category-badge">
      <CategoryIcon category={category} size="sm" />
      <span>{category}</span>
    </span>
  );
}
