import { Link } from 'react-router-dom';
import {
  ShoppingCart,
  ArrowLeft,
  ShoppingBag
} from 'lucide-react';

function CartHeader({ cartCount }) {

  return (
    <div className="relative overflow-hidden bg-gradient-to-r from-[#172554] to-blue-600 text-white rounded-3xl p-7 md:p-10 mb-8">

      <ShoppingBag
        size={210}
        className="absolute -right-8 -bottom-16 opacity-10 pointer-events-none"
      />

      <div className="relative">

        <div className="flex items-center gap-3 mb-3">
          <ShoppingCart size={30} />
          <span className="text-blue-200 font-semibold">
            Your Shopping Journey
          </span>
        </div>

        <h1 className="text-3xl md:text-5xl font-extrabold mb-3">
          My Shopping Cart
        </h1>

        <p className="text-blue-100 mb-6">
          You have {cartCount} {cartCount === 1 ? 'item' : 'items'} in your shopping cart.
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
  );
}

export default CartHeader;