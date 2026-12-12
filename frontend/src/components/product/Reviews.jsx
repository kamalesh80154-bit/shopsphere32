import { useState } from 'react';
import { CheckCircle2, Pencil, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ecommerceApi } from '../../services/api';
import useRemote from '../../hooks/useRemote';
import useAuth from '../../hooks/useAuth';
import RequestState from '../common/RequestState';
import RatingHistogram from './RatingHistogram';

export default function Reviews({ id }) {
  const [page, setPage] = useState(1);
  const [ratingFilter, setRatingFilter] = useState('');
  const [sort, setSort] = useState('newest');
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const { user } = useAuth();

  const qs = new URLSearchParams({
    page: String(page),
    sort,
    ...(ratingFilter ? { rating: ratingFilter } : {}),
  }).toString();

  const state = useRemote(`/products/${id}/reviews?${qs}`);

  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    try {
      const res = await ecommerceApi.products.addReview(id, {
        rating: Number(form.elements.rating.value),
        title: form.elements.title?.value?.trim() || undefined,
        comment: form.elements.comment.value,
      });
      toast.success(res.message);
      form.reset();
      state.retry();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitEdit(e, reviewId) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    try {
      await ecommerceApi.reviews.update(reviewId, {
        rating: Number(form.elements.rating.value),
        title: form.elements.title?.value?.trim() || null,
        comment: form.elements.comment.value,
      });
      toast.success('Review updated');
      setEditingId(null);
      state.retry();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(reviewId) {
    if (!window.confirm('Delete your review?')) return;
    setBusy(true);
    try {
      await ecommerceApi.reviews.remove(reviewId);
      toast.success('Review deleted');
      state.retry();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="text-left w-full space-y-6">
      <RequestState state={state}>
        <RatingHistogram
          summary={state.data?.summary}
          selectedRating={ratingFilter}
          onSelectRating={(val) => {
            setPage(1);
            setRatingFilter(val);
          }}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-slate-700">
            {ratingFilter ? `Showing ${ratingFilter}-star reviews` : 'Customer reviews'}
          </p>
          <select
            aria-label="Sort reviews"
            value={sort}
            onChange={(e) => {
              setPage(1);
              setSort(e.target.value);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600"
          >
            <option value="newest">Newest first</option>
            <option value="highest">Highest rated</option>
            <option value="lowest">Lowest rated</option>
          </select>
        </div>

        <div className="space-y-4">
          {state.data?.items.map((r) => {
            const isOwner = user && (user.id === r.userId || user.id === r.user_id);
            const isEditing = editingId === r.id;

            return (
              <article
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
                key={r.id}
              >
                {isEditing ? (
                  <form className="field" onSubmit={(e) => submitEdit(e, r.id)}>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label>
                        Rating
                        <select name="rating" defaultValue={r.rating}>
                          {[5, 4, 3, 2, 1].map((i) => (
                            <option key={i} value={i}>
                              {i} stars
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Title
                        <input name="title" defaultValue={r.title || ''} maxLength={160} />
                      </label>
                    </div>
                    <label>
                      Comment
                      <textarea
                        name="comment"
                        defaultValue={r.comment || ''}
                        required
                        minLength={3}
                        maxLength={2000}
                        rows={3}
                      />
                    </label>
                    <div className="tools">
                      <button className="action" disabled={busy}>
                        Save changes
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((i) => (
                              <Star
                                key={i}
                                size={14}
                                className={
                                  i <= r.rating
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-200'
                                }
                              />
                            ))}
                          </div>
                          {r.title && <strong className="text-slate-900">{r.title}</strong>}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-slate-700">
                            {r.authorName || 'Customer'}
                          </span>
                          {r.isVerifiedPurchase && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              <CheckCircle2 size={11} />
                              Verified purchase
                            </span>
                          )}
                          {r.createdAt && (
                            <span>{new Date(r.createdAt).toLocaleDateString('en-IN')}</span>
                          )}
                        </div>
                      </div>

                      {isOwner && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingId(r.id)}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            <Pencil size={12} />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDelete(r.id)}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 size={12} />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-sm leading-relaxed text-slate-700">{r.comment}</p>
                  </>
                )}
              </article>
            );
          })}
          {!state.data?.items.length && (
            <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
              No published reviews yet.
            </p>
          )}
        </div>

        {(page > 1 || page < state.pagination?.totalPages) && (
          <div className="tools">
            {page > 1 && (
              <button
                type="button"
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                onClick={() => setPage(page - 1)}
              >
                Previous
              </button>
            )}
            {page < state.pagination?.totalPages && (
              <button
                type="button"
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600"
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            )}
          </div>
        )}
      </RequestState>

      {user && (
        <form
          className="field rounded-2xl border border-slate-200 bg-slate-50/70 p-5"
          onSubmit={submit}
        >
          <h3 className="text-base font-bold text-slate-900">Write a review</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Rating
              <select name="rating" defaultValue="5">
                {[5, 4, 3, 2, 1].map((i) => (
                  <option key={i} value={i}>
                    {i} stars
                  </option>
                ))}
              </select>
            </label>
            <label>
              Headline (optional)
              <input name="title" placeholder="Summarize your experience" maxLength={160} />
            </label>
          </div>
          <label>
            Review details
            <textarea
              name="comment"
              aria-label="Product review"
              placeholder="Share what you liked or disliked about this product..."
              required
              minLength={3}
              maxLength={2000}
              rows={3}
            />
          </label>
          <button className="action sm:w-fit px-6" disabled={busy}>
            Submit review
          </button>
        </form>
      )}
    </div>
  );
}
