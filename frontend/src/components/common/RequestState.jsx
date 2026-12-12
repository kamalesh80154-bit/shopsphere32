import { AlertCircle, RefreshCw } from 'lucide-react';

export default function RequestState({ state, children }) {
  if (state.loading)
    return (
      <div role="status" className="grid gap-4 py-4 sm:grid-cols-3">
        <span className="sr-only">Loading</span>
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3"
          >
            <div className="h-4 w-24 rounded-full bg-slate-200/80 motion-safe:animate-pulse" />
            <div className="h-7 w-3/4 rounded-xl bg-slate-200 motion-safe:animate-pulse" />
            <div className="h-3 w-1/2 rounded-full bg-slate-100 motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    );
  if (state.error)
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-red-200 bg-red-50/70 p-6 text-red-900 shadow-sm"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
            <AlertCircle size={20} />
          </div>
          <div>
            <p className="font-semibold text-red-900">Unable to load this section</p>
            <p className="mt-0.5 text-sm text-red-700">{state.error.message}</p>
          </div>
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 transition-colors"
          onClick={state.retry}
        >
          <RefreshCw size={15} />
          Try again
        </button>
      </div>
    );
  return children;
}
