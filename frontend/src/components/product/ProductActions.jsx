import { useState } from 'react';
import useWishlist from '../../hooks/useWishlist';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Heart,
  Zap,
  Truck,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';

import { motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';

import QuantitySelector from './QuantitySelector';
import useCart from '../../hooks/useCart';
import formatPrice from '../../utils/formatPrice';

function ProductActions({ product }) {
  const [quantity, setQuantity] = useState(1);
  const { isInWishlist, toggleWishlist } = useWishlist();

  const isWishlisted = isInWishlist(product.id);

  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const { addToCart, getProductQuantity, maxQuantity } = useCart();

  const cartQuantity = getProductQuantity(product.id, product.variantId);

  const remainingQuantity = Math.min(maxQuantity, product.availableStock) - cartQuantity;

  const selectedQuantity = Math.min(quantity, Math.max(1, remainingQuantity));

  const totalPrice = product.price * selectedQuantity;

  async function handleAddToCart() {
    if (remainingQuantity <= 0) {
      toast.warning('Maximum cart quantity reached');
      return;
    }

    if (!(await addToCart(product, selectedQuantity))) return;

    toast.success('Added to cart', {
      description: `${selectedQuantity} × ${product.name}`,
    });
  }

  async function handleBuyNow() {
    if (remainingQuantity > 0) {
      if (!(await addToCart(product, selectedQuantity))) return;
    }

    navigate('/checkout');
  }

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

  const benefits = [
    {
      icon: Truck,
      title: 'Delivery',
      description: 'Calculated at checkout',
    },
    {
      icon: ShieldCheck,
      title: 'Secure Payments',
      description: 'Choose at checkout',
    },
    {
      icon: RefreshCw,
      title: 'Track orders',
      description: 'In your account',
    },
  ];

  return (
    <div className="mt-8 space-y-5">
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
        {remainingQuantity > 0 ? (
          <QuantitySelector
            quantity={selectedQuantity}
            onQuantityChange={setQuantity}
            max={remainingQuantity}
          />
        ) : (
          <p className="text-sm font-semibold text-orange-600">
            {product.availableStock ? 'Maximum quantity already in your cart.' : 'Out of stock'}
          </p>
        )}

        {remainingQuantity > 0 && (
          <div className="flex justify-between items-center border-t border-slate-200 mt-4 pt-4">
            <span className="text-slate-600">Selected total</span>

            <span className="text-2xl font-extrabold text-slate-900">
              {formatPrice(totalPrice)}
            </span>
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <motion.button
          whileTap={reduceMotion ? undefined : { scale: 0.97 }}
          type="button"
          onClick={handleAddToCart}
          disabled={remainingQuantity <= 0}
          className="flex-1 flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl py-4 font-bold disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <ShoppingCart size={22} />
          Add to Cart
        </motion.button>

        <button
          type="button"
          onClick={handleWishlist}
          aria-label="Toggle wishlist"
          aria-pressed={isWishlisted}
          className="w-16 border border-slate-200 rounded-xl flex items-center justify-center hover:bg-red-50 transition-colors"
        >
          <Heart
            size={25}
            className={isWishlisted ? 'fill-red-500 text-red-500' : 'text-slate-600'}
          />
        </button>
      </div>

      <motion.button
        whileTap={reduceMotion ? undefined : { scale: 0.97 }}
        type="button"
        disabled={!product.availableStock}
        onClick={handleBuyNow}
        className="w-full flex items-center justify-center gap-3 bg-orange-500 hover:bg-orange-600 text-white rounded-xl py-4 font-bold transition-colors"
      >
        <Zap size={22} />
        Buy Now
      </motion.button>

      {cartQuantity > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-green-50 border border-green-200 rounded-xl p-4">
          <div className="flex items-center gap-2 text-green-700">
            <CheckCircle2 size={21} />
            <span className="font-semibold">{cartQuantity} item(s) already in your cart</span>
          </div>

          <button
            type="button"
            onClick={() => navigate('/cart')}
            className="text-green-700 font-bold underline"
          >
            View Cart
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {benefits.map((benefit) => {
          const Icon = benefit.icon;

          return (
            <div key={benefit.title} className="bg-slate-50 rounded-xl p-4 text-center">
              <Icon size={25} className="mx-auto mb-2 text-blue-600" />

              <h4 className="text-sm font-bold">{benefit.title}</h4>

              <p className="text-xs text-slate-500 mt-1">{benefit.description}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default ProductActions;
