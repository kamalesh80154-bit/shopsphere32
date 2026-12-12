import { RotateCcw } from 'lucide-react';
import StatusBadge from '../ui/StatusBadge';
import money from '../../utils/formatPrice';

export default function AdminRefundsPanel({ items = [] }) {
  if (!items.length) {
    return (
      <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
        No refunds recorded.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((rf) => (
        <article
          key={rf.id}
          className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-50 text-purple-600">
              <RotateCcw size={18} />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">
                Order #{rf.orderNumber} · {money(rf.amount)}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">{rf.reason}</p>
              <p className="text-[11px] text-slate-400 mt-1">
                Initiated by {rf.initiatedByEmail || 'Admin'} ·{' '}
                {new Date(rf.createdAt).toLocaleString('en-IN')}
              </p>
            </div>
          </div>
          <StatusBadge status={rf.status} />
        </article>
      ))}
    </div>
  );
}
