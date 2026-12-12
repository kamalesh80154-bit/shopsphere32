import { FolderTree, Plus, Trash2 } from 'lucide-react';
import StatusBadge from '../ui/StatusBadge';
import { ecommerceApi } from '../../services/api';

const api = ecommerceApi.admin;

export default function AdminCategoriesPanel({ items = [], submit, act }) {
  return (
    <div className="space-y-4">
      <details className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <summary className="cursor-pointer font-bold text-slate-900 flex items-center gap-2">
          <Plus size={17} className="text-blue-600" />
          Create new category
        </summary>
        <form
          className="mt-4 grid gap-3 sm:grid-cols-2"
          onSubmit={submit((b, form) => {
            form.reset();
            return api.createCategory({
              name: b.name,
              slug: b.slug || undefined,
              description: b.description || null,
              sortOrder: b.sortOrder ? Number(b.sortOrder) : 0,
              isActive: true,
            });
          }, 'Category created')}
        >
          <label className="text-sm font-medium">
            Name
            <input
              required
              name="name"
              placeholder="Electronics"
              className="mt-1 w-full rounded-2xl border p-2.5"
            />
          </label>
          <label className="text-sm font-medium">
            Slug (optional)
            <input
              name="slug"
              placeholder="electronics"
              pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
              className="mt-1 w-full rounded-2xl border p-2.5"
            />
          </label>
          <label className="text-sm font-medium">
            Sort order
            <input
              type="number"
              min="0"
              defaultValue="0"
              name="sortOrder"
              className="mt-1 w-full rounded-2xl border p-2.5"
            />
          </label>
          <label className="text-sm font-medium">
            Description
            <input name="description" className="mt-1 w-full rounded-2xl border p-2.5" />
          </label>
          <button className="rounded-full bg-blue-600 py-2.5 font-semibold text-white hover:bg-blue-700 sm:col-span-2">
            Create Category
          </button>
        </form>
      </details>

      {!items.length && (
        <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
          No categories found.
        </div>
      )}

      {items.map((cat) => (
        <article
          key={cat.id}
          className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                <FolderTree size={18} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-slate-900">{cat.name}</h2>
                  <StatusBadge
                    status={cat.isActive ? 'active' : 'draft'}
                    label={cat.isActive ? 'Active' : 'Inactive'}
                  />
                </div>
                <p className="text-xs text-slate-500">
                  Slug: {cat.slug} · Sort: {cat.sortOrder ?? 0}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  act(
                    () => api.updateCategory(cat.id, { isActive: !cat.isActive }),
                    'Category updated',
                  )
                }
                className="rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {cat.isActive ? 'Disable' : 'Enable'}
              </button>
              <button
                type="button"
                onClick={() =>
                  window.confirm(`Archive/delete category "${cat.name}"?`) &&
                  act(() => api.deleteCategory(cat.id, '?archive=true'), 'Category archived')
                }
                className="inline-flex items-center gap-1 rounded-full border border-rose-200 px-3.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 size={13} />
                Archive
              </button>
            </div>
          </div>

          <form
            className="grid gap-3 sm:grid-cols-3 border-t border-slate-100 pt-3"
            onSubmit={submit((b) =>
              api.updateCategory(cat.id, {
                name: b.name,
                sortOrder: Number(b.sortOrder),
                description: b.description || null,
              }),
            )}
          >
            <label className="text-xs font-semibold text-slate-600">
              Name
              <input
                name="name"
                required
                defaultValue={cat.name}
                className="mt-1 w-full rounded-2xl border p-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Sort order
              <input
                name="sortOrder"
                type="number"
                min="0"
                defaultValue={cat.sortOrder ?? 0}
                className="mt-1 w-full rounded-2xl border p-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Description
              <input
                name="description"
                defaultValue={cat.description || ''}
                className="mt-1 w-full rounded-2xl border p-2 text-sm"
              />
            </label>
            <button className="rounded-full bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-blue-600 transition sm:col-span-3">
              Update Category
            </button>
          </form>
        </article>
      ))}
    </div>
  );
}
