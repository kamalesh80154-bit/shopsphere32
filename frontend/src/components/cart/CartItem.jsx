import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';

import useCart from '../../hooks/useCart';
import formatPrice from '../../utils/formatPrice';

function CartItem({ item }) {
  const { updateQuantity, removeFromCart, maxQuantity } = useCart();

  const reduceMotion = useReducedMotion();

  const productPath = `/products/${encodeURIComponent(item.productId)}`;

  const itemTotal = item.price * item.quantity;

  const savings = Math.max(0, (item.originalPrice || item.price) - item.price) * item.quantity;

  async function handleRemove() {
    if (!(await removeFromCart(item.id))) return;

    toast.info('Product removed from cart', {
      description: item.name,
    });
  }

  function handleDecrease() {
    if (item.quantity === 1) {
      handleRemove();
      return;
    }

    updateQuantity(item.id, item.quantity - 1);
  }

  return (
    <motion.article
      layout={!reduceMotion}
      initial={reduceMotion ? false : { opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduceMotion ? undefined : { opacity: 0, x: -30 }}
      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm"
    >
      <div className="flex flex-col sm:flex-row gap-5">
        <Link
          to={productPath}
          className="block w-full sm:w-36 shrink-0 aspect-square rounded-xl overflow-hidden bg-slate-100"
        >
          <img
            src={item.image}
            alt={item.name}
            className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
          />
        </Link>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-blue-600 font-semibold mb-1">
                {item.category} {item.availabilityMessage}
              </p>

              <Link to={productPath}>
                <h3 className="text-lg font-bold hover:text-blue-600 transition-colors">
                  {item.name}
                </h3>
              </Link>
            </div>

            <button
              type="button"
              onClick={handleRemove}
              aria-label={`Remove ${item.name}`}
              className="shrink-0 p-2 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
            >
              <Trash2 size={21} />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 mt-3">
            <span className="font-bold text-lg">{formatPrice(item.price)}</span>

            {item.originalPrice > item.price && (
              <span className="text-sm text-slate-400 line-through">
                {formatPrice(item.originalPrice)}
              </span>
            )}

            <span className="text-xs text-slate-500">per item</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 mt-5">
            <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={handleDecrease}
                aria-label="Decrease quantity"
                className="p-3 hover:bg-slate-100"
              >
                <Minus size={18} />
              </button>

              <span aria-live="polite" className="min-w-10 text-center font-bold">
                {item.quantity}
              </span>

              <button
                type="button"
                disabled={item.quantity >= Math.min(item.availableStock, maxQuantity)}
                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                aria-label="Increase quantity"
                className="p-3 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <Plus size={18} />
              </button>
            </div>

            <div className="text-right">
              <p className="text-xl font-extrabold">{formatPrice(itemTotal)}</p>

              {savings > 0 && (
                <p className="text-xs text-green-600 font-semibold">
                  You save {formatPrice(savings)}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.article>
  );
}

export default CartItem;
