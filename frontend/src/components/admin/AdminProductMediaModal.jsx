import { useEffect, useState } from 'react';
import { ImagePlus, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import RequestState from '../common/RequestState';
import useRemote from '../../hooks/useRemote';
import useTask from '../../hooks/useTask';
import { ecommerceApi } from '../../services/api';

const api = ecommerceApi.admin;

export default function AdminProductMediaModal({ productId, productName, onClose, onChanged }) {
  const state = useRemote(productId ? `/products/${productId}` : null);
  const { busy, run } = useTask();
  const [imageUrl, setImageUrl] = useState('');
  const [altText, setAltText] = useState('');

  useEffect(() => {
    if (!productId) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [productId, onClose]);

  if (!productId) return null;

  const images = state.data?.images || [];

  function handleAddUrl(e) {
    e.preventDefault();
    run(async () => {
      await api.uploadProductImage(productId, {
        url: imageUrl.trim(),
        altText: altText.trim() || productName,
        isPrimary: images.length === 0,
      });
      toast.success('Image added');
      setImageUrl('');
      setAltText('');
      state.retry();
      onChanged?.();
    });
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);
    if (altText.trim()) fd.append('altText', altText.trim());
    if (images.length === 0) fd.append('isPrimary', 'true');
    run(async () => {
      await api.uploadProductImage(productId, fd);
      toast.success('Image uploaded');
      e.target.value = '';
      state.retry();
      onChanged?.();
    });
  }

  function handleDelete(imageId) {
    if (!window.confirm('Delete this image?')) return;
    run(async () => {
      await api.deleteProductImage(productId, imageId);
      toast.success('Image deleted');
      state.retry();
      onChanged?.();
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-media-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600">
              <ImagePlus size={19} />
            </div>
            <div>
              <h2 id="admin-media-title" className="text-lg font-bold text-slate-900">
                Product Media
              </h2>
              <p className="text-xs text-slate-500">{productName}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close media manager"
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        <RequestState state={state}>
          <div className="grid gap-3 sm:grid-cols-3">
            {images.map((img) => (
              <div
                key={img.id}
                className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50"
              >
                <img
                  src={img.url}
                  alt={img.altText || productName}
                  className="aspect-square w-full object-cover"
                />
                {img.isPrimary && (
                  <span className="absolute left-2 top-2 rounded-full bg-blue-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                    Primary
                  </span>
                )}
                <button
                  type="button"
                  disabled={busy}
                  aria-label="Delete image"
                  onClick={() => handleDelete(img.id)}
                  className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-rose-600 shadow-sm hover:bg-rose-600 hover:text-white transition-colors"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            {!images.length && (
              <p className="sm:col-span-3 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                No images uploaded yet.
              </p>
            )}
          </div>
        </RequestState>

        <div className="space-y-4 border-t border-slate-100 pt-4">
          <form onSubmit={handleAddUrl} className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600">
              Image URL
              <input
                type="url"
                required
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1 w-full rounded-2xl border p-2.5 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Alt text (optional)
              <input
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder="Front view"
                className="mt-1 w-full rounded-2xl border p-2.5 text-sm"
              />
            </label>
            <button
              disabled={busy}
              className="rounded-full bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-blue-600 sm:col-span-2"
            >
              Add Image by URL
            </button>
          </form>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-blue-300 bg-blue-50/50 py-3 text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors">
            <Upload size={15} />
            <span>Or upload local image file (PNG/JPG/WebP)</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy}
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
