import { METHOD_ICONS, METHOD_LABELS } from "../constants.js";

export default function MethodPill({ method }) {
  const Icon = METHOD_ICONS[method] || METHOD_ICONS.other;
  return (
    <span className="method-pill">
      <Icon size={13} />
      {METHOD_LABELS[method] || "Other"}
    </span>
  );
}
