import RequestState from '../components/common/RequestState';
import { useEffect, useRef } from 'react';

import { Trash2, X } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

import Breadcrumb from '../components/common/Breadcrumb';

import CartHeader from '../components/cart/CartHeader';
import CartItem from '../components/cart/CartItem';
import CartSummary from '../components/cart/CartSummary';
import EmptyCart from '../components/cart/EmptyCart';

import useCart from '../hooks/useCart';

function CartPage() {
  const { cartItems, state, cartCount, clearCart } = useCart();

  const dialogRef = useRef(null);

  useEffect(() => {
    document.title = 'Shopping Cart | ShopSphere';

    return () => {
      document.title = 'ShopSphere';
    };
  }, []);

  async function handleClearCart() {
    if (!(await clearCart())) return;

    dialogRef.current?.close();

    toast.success('Shopping cart cleared');
  }

  if (state.error || state.loading) return <RequestState state={state} />;
  return (
    <section className="max-w-7xl mx-auto px-4 pb-16">
      <div className="py-6">
        <Breadcrumb items={[{ label: 'Shopping Cart' }]} />
      </div>

      <CartHeader cartCount={cartCount} />

      {cartItems.length === 0 ? (
        <EmptyCart />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-8 items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
              <h2 className="text-xl font-bold">Cart Items ({cartItems.length})</h2>

              <button
                type="button"
                onClick={() => dialogRef.current?.showModal()}
                className="flex items-center gap-2 text-sm text-red-600 font-semibold hover:bg-red-50 px-4 py-2 rounded-lg transition-colors"
              >
                <Trash2 size={17} />
                Clear Cart
              </button>
            </div>

            <div className="space-y-4">
              <AnimatePresence initial={false}>
                {cartItems.map((item) => (
                  <CartItem key={item.id} item={item} />
                ))}
              </AnimatePresence>
            </div>
          </div>

          <CartSummary />
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="clear-cart-title"
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl p-6 shadow-2xl backdrop:bg-black/50"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="clear-cart-title" className="text-xl font-bold">
            Clear shopping cart?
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
          All products will be removed from your cart. Are you sure you want to continue?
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
            onClick={handleClearCart}
            className="flex-1 bg-red-600 hover:bg-red-700 text-white rounded-xl py-3 font-semibold"
          >
            Clear Cart
          </button>
        </div>
      </dialog>
    </section>
  );
}

export default CartPage;
