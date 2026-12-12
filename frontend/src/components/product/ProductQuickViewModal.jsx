import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Heart, ShoppingCart, Star, X } from 'lucide-react';
import { toast } from 'sonner';
import StatusBadge from '../ui/StatusBadge';
import useCart from '../../hooks/useCart';
import useWishlist from '../../hooks/useWishlist';
import formatPrice from '../../utils/formatPrice';

export default function ProductQuickViewModal({ product, open, onClose }) {
  const { addToCart, getProductQuantity, maxQuantity } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !product) return null;

  const wishlisted = isInWishlist(product.id);
  const cartQty = getProductQuantity(product.id);
  const productPath = `/products/${encodeURIComponent(product.id)}`;

  async function handleQuickAdd() {
    if (cartQty >= Math.min(maxQuantity, product.availableStock)) {
      toast.warning('Maximum quantity reached');
      return;
    }
    if (await addToCart(product, 1)) {
      toast.success('Added to cart', { description: product.name });
      onClose();
    }
  }

  async function handleWishlist() {
    if (await toggleWishlist(product)) {
      toast.success(wishlisted ? 'Removed from wishlist' : 'Added to wishlist', {
        description: product.name,
      });
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-view-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <button
          type="button"
          aria-label="Close quick view"
          onClick={onClose}
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-600 shadow-sm hover:bg-slate-100 hover:text-slate-900"
        >
          <X size={18} />
        </button>

        <div className="grid sm:grid-cols-2">
          <div className="bg-slate-100 aspect-square sm:aspect-auto sm:h-full">
            <img
              src={product.image}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="flex flex-col p-6 space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                {product.category}
              </p>
              <h2 id="quick-view-title" className="mt-1 text-xl font-bold text-slate-900">
                {product.name}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-0.5">
                {Array.from({ length: 5 }, (_, idx) => (
                  <Star
                    key={idx}
                    size={14}
                    className={
                      idx < Math.round(product.rating)
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-300'
                    }
                  />
                ))}
              </div>
              <span className="text-xs font-semibold text-slate-700">{product.rating}</span>
              <span className="text-xs text-slate-400">({product.reviews})</span>
            </div>

            <div className="flex items-baseline gap-2.5">
              <span className="text-2xl font-extrabold text-slate-900">
                {formatPrice(product.price)}
              </span>
              {product.originalPrice > product.price && (
                <span className="text-sm text-slate-400 line-through">
                  {formatPrice(product.originalPrice)}
                </span>
              )}
            </div>

            <StatusBadge
              status={product.availableStock > 0 ? 'active' : 'cancelled'}
              label={
                product.availableStock > 0
                  ? `${product.availableStock} in stock`
                  : 'Out of stock'
              }
            />

            {product.description && (
              <p className="text-sm leading-relaxed text-slate-600 line-clamp-3">
                {product.description}
              </p>
            )}

            <div className="mt-auto space-y-2.5 pt-2">
              {product.variantCount > 0 ? (
                <Link
                  to={productPath}
                  onClick={onClose}
                  className="action w-full gap-2"
                >
                  Choose options
                  <ArrowRight size={16} />
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={!product.availableStock}
                  onClick={handleQuickAdd}
                  className="action w-full gap-2"
                >
                  <ShoppingCart size={17} />
                  {product.availableStock ? 'Add to Cart' : 'Out of stock'}
                </button>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleWishlist}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Heart
                    size={15}
                    className={wishlisted ? 'fill-red-500 text-red-500' : 'text-slate-500'}
                  />
                  {wishlisted ? 'Saved' : 'Wishlist'}
                </button>
                <Link
                  to={productPath}
                  onClick={onClose}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                >
                  Full details
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
