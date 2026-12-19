const STATUS_META = {
  ok: { label: "On track", className: "pill--ok" },
  warning: { label: "Near limit", className: "pill--warning" },
  over: { label: "Over budget", className: "pill--over" },
};

export default function StatusPill({ status }) {
  const meta = STATUS_META[status] || STATUS_META.ok;
  return <span className={`pill ${meta.className}`}>{meta.label}</span>;
}
