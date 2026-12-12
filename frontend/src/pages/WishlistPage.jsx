import RequestState from '../components/common/RequestState';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

import { Heart, ShoppingCart, ShoppingBag, ArrowRight, ArrowLeft, Trash2, X } from 'lucide-react';

import { motion, AnimatePresence, useReducedMotion } from 'motion/react';

import { toast } from 'sonner';

import Breadcrumb from '../components/common/Breadcrumb';
import useWishlist from '../hooks/useWishlist';
import useCart from '../hooks/useCart';
import formatPrice from '../utils/formatPrice';

function WishlistPage() {
  const { wishlistItems, state, wishlistCount, removeFromWishlist, clearWishlist } = useWishlist();

  const { addToCart, getProductQuantity, maxQuantity } = useCart();

  const reduceMotion = useReducedMotion();
  const dialogRef = useRef(null);

  useEffect(() => {
    document.title = 'My Wishlist | ShopSphere';

    return () => {
      document.title = 'ShopSphere';
    };
  }, []);

  async function handleRemove(product) {
    if (!(await removeFromWishlist(product.id))) return;

    toast.info('Removed from wishlist', {
      description: product.name,
    });
  }

  async function handleMoveToCart(product) {
    if (getProductQuantity(product.id) >= maxQuantity) {
      toast.warning('Maximum cart quantity reached');
      return;
    }

    if (!(await addToCart(product, 1))) return;
    if (!(await removeFromWishlist(product.id))) return;

    toast.success('Moved to cart', {
      description: product.name,
    });
  }

  async function handleClearWishlist() {
    if (!(await clearWishlist())) return;
    dialogRef.current?.close();

    toast.success('Wishlist cleared');
  }

  async function handleMoveAll() {
    const availableItems = wishlistItems.filter(
      (product) =>
        !product.variantCount && product.inStock && getProductQuantity(product.id) < maxQuantity,
    );

    if (availableItems.length === 0) {
      toast.warning('Choose options or check product availability');
      return;
    }

    for (const product of availableItems) {
      if (!(await addToCart(product, 1))) return;
      if (!(await removeFromWishlist(product.id))) return;
    }

    toast.success(`${availableItems.length} product(s) moved to cart`);

    if (availableItems.length < wishlistItems.length) {
      toast.info('Items needing options or stock remain saved');
    }
  }

  if (state.error || state.loading) return <RequestState state={state} />;
  return (
    <section className="max-w-7xl mx-auto px-4 pb-16">
      <div className="py-6">
        <Breadcrumb items={[{ label: 'My Wishlist' }]} />
      </div>

      {/* Wishlist Banner */}

      <div className="relative overflow-hidden bg-gradient-to-r from-rose-600 to-pink-500 text-white rounded-3xl p-7 md:p-10 mb-8">
        <Heart size={240} className="absolute -right-8 -bottom-16 opacity-10 pointer-events-none" />

        <div className="relative">
          <div className="flex items-center gap-3 mb-3">
            <Heart size={28} />
            <span className="font-semibold text-rose-100">Your Personal Collection</span>
          </div>

          <h1 className="text-3xl md:text-5xl font-extrabold mb-3">My Wishlist</h1>

          <p className="text-rose-100 mb-6">
            You have {wishlistCount} saved products. Keep everything you love in one place.
          </p>

          <Link
            to="/products"
            style={{ color: '#FFFFFF' }}
            className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 rounded-xl px-5 py-3 font-semibold transition-colors"
          >
            <ArrowLeft size={19} />
            Continue Shopping
          </Link>
        </div>
      </div>

      {wishlistItems.length === 0 ? (
        /* Empty Wishlist */

        <motion.div
          initial={
            reduceMotion
              ? false
              : {
                  opacity: 0,
                  y: 20,
                }
          }
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-slate-200 rounded-3xl p-8 md:p-16 text-center shadow-sm"
        >
          <motion.div
            animate={
              reduceMotion
                ? undefined
                : {
                    scale: [1, 1.08, 1],
                  }
            }
            transition={{
              duration: 2.5,
              repeat: Infinity,
            }}
            className="w-32 h-32 bg-rose-50 rounded-full mx-auto flex items-center justify-center mb-7"
          >
            <Heart size={60} className="text-rose-500" />
          </motion.div>

          <h2 className="text-3xl font-extrabold mb-3">Your wishlist is empty</h2>

          <p className="text-slate-500 max-w-md mx-auto mb-8">
            Save your favourite products by clicking the heart icon while shopping.
          </p>

          <Link
            to="/products"
            style={{ color: '#FFFFFF' }}
            className="inline-flex items-center gap-3 bg-blue-600 hover:bg-blue-700 rounded-xl px-6 py-4 font-semibold transition-colors"
          >
            <ShoppingBag size={20} />
            Explore Products
            <ArrowRight size={20} />
          </Link>
        </motion.div>
      ) : (
        <>
          {/* Wishlist Toolbar */}

          <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
            <h2 className="text-xl font-bold">Saved Products ({wishlistCount})</h2>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleMoveAll}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-xl font-semibold transition-colors"
              >
                <ShoppingCart size={19} />
                Move All to Cart
              </button>

              <button
                type="button"
                onClick={() => dialogRef.current?.showModal()}
                className="flex items-center gap-2 text-red-600 border border-red-200 hover:bg-red-50 px-5 py-3 rounded-xl font-semibold transition-colors"
              >
                <Trash2 size={18} />
                Clear Wishlist
              </button>
            </div>
          </div>

          {/* Wishlist Products */}

          <motion.div
            layout={!reduceMotion}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
          >
            <AnimatePresence initial={false}>
              {wishlistItems.map((product) => {
                const discount =
                  product.originalPrice > product.price
                    ? Math.round(
                        ((product.originalPrice - product.price) / product.originalPrice) * 100,
                      )
                    : 0;

                return (
                  <motion.article
                    key={product.id}
                    layout={!reduceMotion}
                    initial={
                      reduceMotion
                        ? false
                        : {
                            opacity: 0,
                            scale: 0.95,
                          }
                    }
                    animate={{
                      opacity: 1,
                      scale: 1,
                    }}
                    exit={
                      reduceMotion
                        ? undefined
                        : {
                            opacity: 0,
                            scale: 0.9,
                          }
                    }
                    className="group flex flex-col bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-shadow"
                  >
                    <div className="relative aspect-square overflow-hidden bg-slate-100">
                      <Link
                        to={`/products/${encodeURIComponent(product.id)}`}
                        className="block w-full h-full"
                      >
                        <img
                          src={product.image}
                          alt={product.name}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </Link>

                      {discount > 0 && (
                        <span className="pointer-events-none absolute top-3 left-3 bg-red-600 text-white text-xs font-bold px-3 py-1.5 rounded-full">
                          {discount}% OFF
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => handleRemove(product)}
                        aria-label={`Remove ${product.name} from wishlist`}
                        className="absolute top-3 right-3 w-11 h-11 bg-white rounded-full shadow-md flex items-center justify-center hover:scale-110 transition-transform"
                      >
                        <Heart size={22} className="fill-red-500 text-red-500" />
                      </button>
                    </div>

                    <div className="flex flex-col flex-1 p-5">
                      <p className="text-xs uppercase tracking-wide font-semibold text-blue-600 mb-2">
                        {product.category}
                      </p>

                      <Link to={`/products/${encodeURIComponent(product.id)}`}>
                        <h3 className="text-lg font-bold hover:text-blue-600 transition-colors mb-3">
                          {product.name}
                        </h3>
                      </Link>

                      <div className="flex flex-wrap items-center gap-3 mb-5">
                        <span className="text-2xl font-extrabold">
                          {formatPrice(product.price)}
                        </span>

                        {product.originalPrice > product.price && (
                          <span className="text-sm text-slate-400 line-through">
                            {formatPrice(product.originalPrice)}
                          </span>
                        )}
                      </div>

                      <div className="mt-auto space-y-3">
                        {product.variantCount ? (
                          <Link className="action w-full" to={'/products/' + product.id}>
                            Choose options
                          </Link>
                        ) : !product.inStock ? (
                          <p>Out of stock</p>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleMoveToCart(product)}
                            disabled={getProductQuantity(product.id) >= maxQuantity}
                            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          >
                            <ShoppingCart size={19} />

                            {getProductQuantity(product.id) >= maxQuantity
                              ? 'Cart Limit Reached'
                              : 'Move to Cart'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleRemove(product)}
                          className="w-full flex items-center justify-center gap-2 text-slate-500 hover:text-red-600 hover:bg-red-50 py-3 rounded-xl text-sm font-semibold transition-colors"
                        >
                          <Trash2 size={17} />
                          Remove
                        </button>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </motion.div>
        </>
      )}

      {/* Clear Wishlist Confirmation */}

      <dialog
        ref={dialogRef}
        aria-labelledby="clear-wishlist-title"
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl p-6 shadow-2xl backdrop:bg-black/50"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="clear-wishlist-title" className="text-xl font-bold">
            Clear your wishlist?
          </h2>

          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close confirmation"
            className="p-2 rounded-lg hover:bg-slate-100"
          >
            <X size={21} />
          </button>
        </div>

        <p className="text-slate-500 mb-6">
          All saved products will be removed from your wishlist.
        </p>

        <div className="flex gap-3">
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            className="flex-1 border border-slate-200 rounded-xl py-3 font-semibold hover:bg-slate-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleClearWishlist}
            className="flex-1 bg-red-600 hover:bg-red-700 text-white rounded-xl py-3 font-semibold"
          >
            Clear Wishlist
          </button>
        </div>
      </dialog>
    </section>
  );
}

export default WishlistPage;
