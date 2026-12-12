const TONES = {
  confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
  processing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  shipped: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  in_transit: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  out_for_delivery: 'bg-sky-50 text-sky-700 border-sky-200',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  captured: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  default: 'bg-blue-50 text-blue-700 border-blue-200',
  pending_payment: 'bg-amber-50 text-amber-800 border-amber-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  packed: 'bg-amber-50 text-amber-800 border-amber-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',
  refunded: 'bg-purple-50 text-purple-700 border-purple-200',
  returned: 'bg-purple-50 text-purple-700 border-purple-200',
};

const DOTS = {
  delivered: 'bg-emerald-500',
  paid: 'bg-emerald-500',
  captured: 'bg-emerald-500',
  active: 'bg-emerald-500',
  confirmed: 'bg-blue-500',
  default: 'bg-blue-500',
  processing: 'bg-indigo-500',
  shipped: 'bg-cyan-500',
  in_transit: 'bg-cyan-500',
  out_for_delivery: 'bg-sky-500',
  pending_payment: 'bg-amber-500',
  pending: 'bg-amber-500',
  packed: 'bg-amber-500',
  cancelled: 'bg-rose-500',
  failed: 'bg-rose-500',
  refunded: 'bg-purple-500',
  returned: 'bg-purple-500',
};

export default function StatusBadge({ status, label }) {
  const key = String(status || '').toLowerCase();
  const tone = TONES[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  const dot = DOTS[key] || 'bg-slate-400';
  const text = label || String(status || 'Unknown').replaceAll('_', ' ');

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold capitalize ${tone}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden="true" />
      {text}
    </span>
  );
}
