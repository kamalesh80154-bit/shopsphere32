import { lazy, memo, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';

import { Eye, Heart, Star, ShoppingCart, Plus, Minus } from 'lucide-react';

import { toast } from 'sonner';

import useCart from '../../hooks/useCart';
import useWishlist from '../../hooks/useWishlist';
import formatPrice from '../../utils/formatPrice';
import optimizeImageUrl, { buildUnsplashSrcSet } from '../../utils/imageUrl';

const ProductQuickViewModal = lazy(() => import('./ProductQuickViewModal'));

function ProductCard({ product, viewMode = 'grid' }) {
  const { isInWishlist, toggleWishlist } = useWishlist();
  const [quickViewOpen, setQuickViewOpen] = useState(false);

  const isWishlisted = isInWishlist(product.id);

  const { addToCart, updateQuantity, getProductQuantity, maxQuantity } = useCart();

  const cartQuantity = getProductQuantity(product.id);

  const isListView = viewMode === 'list';

  const productPath = `/products/${encodeURIComponent(product.id)}`;

  const discount =
    product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;

  async function handleWishlist() {
    if (!(await toggleWishlist(product))) return;

    if (isWishlisted) {
      toast.info('Removed from wishlist');
    } else {
      toast.success('Added to wishlist', {
        description: product.name,
      });
    }
  }
  async function handleAddToCart() {
    if (cartQuantity >= Math.min(maxQuantity, product.availableStock)) {
      toast.warning('Maximum quantity reached');
      return;
    }

    if (!(await addToCart(product, 1))) return;

    toast.success('Added to cart', {
      description: product.name,
    });
  }

  async function handleRemoveFromCart() {
    if (cartQuantity <= 0) return;

    if (!(await updateQuantity(product.id, cartQuantity - 1))) return;

    if (cartQuantity === 1) {
      toast.info('Removed from cart', {
        description: product.name,
      });
    }
  }

  return (
    <article
      className={`group flex h-full bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-xl motion-safe:hover:-translate-y-1 transition-all duration-300 ${
        isListView ? 'flex-col sm:flex-row' : 'flex-col'
      }`}
    >
      <div
        className={`relative overflow-hidden bg-slate-100 ${
          isListView ? 'w-full sm:w-56 sm:shrink-0 aspect-square' : 'w-full aspect-square'
        }`}
      >
        <Link
          to={productPath}
          aria-label={`View details for ${product.name}`}
          className="block w-full h-full overflow-hidden"
        >
          <img
            src={optimizeImageUrl(product.image, 360)}
            srcSet={buildUnsplashSrcSet(product.image, [280, 360, 480])}
            sizes="(max-width: 639px) 92vw, (max-width: 1023px) 45vw, 290px"
            alt={product.name}
            loading="lazy"
            decoding="async"
            width={360}
            height={360}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        {discount > 0 && (
          <span className="pointer-events-none absolute top-3 left-3 bg-red-600 text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-sm">
            {discount}% OFF
          </span>
        )}

        {product.availableStock > 0 && product.availableStock <= 5 && (
          <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-amber-500/95 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
            Only {product.availableStock} left
          </span>
        )}

        <button
          type="button"
          onClick={handleWishlist}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          aria-pressed={isWishlisted}
          className="absolute top-3 right-3 w-10 h-10 bg-white rounded-full shadow-md flex items-center justify-center hover:scale-110 transition-transform"
        >
          <Heart
            size={20}
            className={isWishlisted ? 'fill-red-500 text-red-500' : 'text-slate-600'}
          />
        </button>

        <button
          type="button"
          onClick={() => setQuickViewOpen(true)}
          aria-label={`Quick view ${product.name}`}
          className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-md opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100 hover:bg-blue-600 hover:text-white transition-all"
        >
          <Eye size={14} />
          Quick view
        </button>
      </div>

      <div className="flex flex-col flex-1 min-w-0 p-5">
        <p className="text-xs font-semibold text-blue-600 uppercase tracking-wide mb-2">
          {product.category}
        </p>

        <h3 className="text-lg font-bold text-slate-900 mb-3">
          <Link to={productPath}>
            <span className="hover:text-blue-600 transition-colors">{product.name}</span>
          </Link>
        </h3>

        <div className="flex flex-wrap items-center gap-2 mb-4">
          <div
            role="img"
            className="flex items-center gap-0.5"
            aria-label={`Rated ${product.rating} out of 5`}
          >
            {Array.from({ length: 5 }, (_, index) => (
              <Star
                key={index}
                size={15}
                aria-hidden="true"
                className={
                  index < Math.round(product.rating)
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-slate-300'
                }
              />
            ))}
          </div>

          <span className="text-sm font-semibold text-slate-700">{product.rating}</span>

          <span className="text-xs text-slate-500">({product.reviews})</span>
        </div>

        {isListView && product.description && (
          <p className="text-sm text-slate-500 mb-4 line-clamp-2">{product.description}</p>
        )}

        <div className="flex flex-wrap items-center gap-3 mb-5">
          <span className="text-2xl font-extrabold text-slate-900">
            {formatPrice(product.price)}
          </span>

          {product.originalPrice > product.price && (
            <span className="text-sm text-slate-500 line-through">
              {formatPrice(product.originalPrice)}
            </span>
          )}
        </div>

        <div className={`mt-auto ${isListView ? 'sm:max-w-xs' : ''}`}>
          {product.variantCount > 0 ? (
            <Link className="action w-full" to={productPath}>
              Choose options
            </Link>
          ) : !product.availableStock ? (
            <span className="inline-flex w-full items-center justify-center rounded-xl bg-slate-100 py-3 text-sm font-semibold text-slate-500">
              Out of stock
            </span>
          ) : cartQuantity === 0 ? (
            <button
              type="button"
              onClick={handleAddToCart}
              className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl font-semibold transition-colors"
            >
              <ShoppingCart size={19} />
              Add to Cart
            </button>
          ) : (
            <div className="flex items-center justify-between bg-blue-600 text-white rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={handleRemoveFromCart}
                aria-label="Decrease quantity"
                className="px-5 py-3 hover:bg-blue-700 transition-colors"
              >
                <Minus size={20} />
              </button>

              <span aria-live="polite" className="font-bold">
                {cartQuantity}
              </span>

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={cartQuantity >= Math.min(maxQuantity, product.availableStock)}
                aria-label="Increase quantity"
                className="px-5 py-3 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <Plus size={20} />
              </button>
            </div>
          )}
        </div>
      </div>

      {quickViewOpen && (
        <Suspense fallback={null}>
          <ProductQuickViewModal
            product={product}
            open={quickViewOpen}
            onClose={() => setQuickViewOpen(false)}
          />
        </Suspense>
      )}
    </article>
  );
}

export default memo(ProductCard);
