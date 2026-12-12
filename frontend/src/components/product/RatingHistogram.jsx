import { Star } from 'lucide-react';

export default function RatingHistogram({
  summary,
  selectedRating,
  onSelectRating,
}) {
  if (!summary) return null;

  const total = Number(summary.totalReviews || 0);
  const average = Number(summary.averageRating || 0).toFixed(1);
  const distribution = summary.distribution || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

  return (
    <div className="mb-6 grid gap-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:grid-cols-[200px_1fr] items-center">
      <div className="text-center sm:border-r sm:border-slate-200 sm:pr-6">
        <p className="text-4xl font-extrabold text-slate-900">{average}</p>
        <div className="mt-2 flex items-center justify-center gap-1" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((i) => (
            <Star
              key={i}
              size={16}
              className={
                i <= Math.round(Number(average))
                  ? 'fill-amber-400 text-amber-400'
                  : 'text-slate-300'
              }
            />
          ))}
        </div>
        <p className="mt-1.5 text-xs font-medium text-slate-500">
          {total} published review{total === 1 ? '' : 's'}
        </p>
      </div>

      <div className="space-y-2">
        {[5, 4, 3, 2, 1].map((star) => {
          const count = Number(distribution[star] || 0);
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          const active = Number(selectedRating) === star;
          return (
            <button
              key={star}
              type="button"
              onClick={() => onSelectRating(active ? '' : String(star))}
              className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-1 text-xs transition-colors ${
                active ? 'bg-blue-50 ring-1 ring-blue-300' : 'hover:bg-white'
              }`}
            >
              <span className="flex w-11 items-center gap-1 font-semibold text-slate-700">
                {star}
                <Star size={12} className="fill-amber-400 text-amber-400" />
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="w-10 text-right font-medium text-slate-500">{count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
