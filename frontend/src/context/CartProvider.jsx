import { useCallback, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ecommerceApi as api } from '../services/api';
import useRemote from '../hooks/useRemote';
import useAuth from '../hooks/useAuth';
import CartContext from './CartContext';
export default function CartProvider({ children }) {
  const { user, loading, sessionError } = useAuth();
  return (
    <CartSession
      key={loading ? 'pending' : user?.id || 'guest'}
      pending={loading}
      ready={!loading && !sessionError}
    >
      {children}
    </CartSession>
  );
}
function CartSession({ children, ready, pending }) {
  const [shipping, setShipping] = useState('standard');
  const remote = useRemote(ready ? '/cart?shippingMethod=' + shipping : null);
  const state = useMemo(
    () =>
      ready
        ? remote
        : pending
          ? { loading: true }
          : { error: new Error('Session unavailable'), retry: () => window.location.reload() },
    [ready, remote, pending],
  );
  const [snapshot, setSnapshot] = useState(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const cart = useMemo(() => snapshot || state.data || {}, [snapshot, state.data]);
  const cartItems = useMemo(
    () =>
      (cart.items || []).map((i) => ({
        ...i,
        name: i.productName,
        image: i.imageUrl || '/placeholder.svg',
        category: i.variantTitle || i.sku,
        price: i.unitPrice,
      })),
    [cart.items],
  );
  const refresh = useCallback(() => {
    setSnapshot(null);
    state.retry();
  }, [state]);
  async function mutate(fn) {
    if (lock.current || !ready || state.loading) {
      toast.info('Please wait for the cart to load');
      return false;
    }
    lock.current = true;
    setBusy(true);
    try {
      const { data } = await fn();
      if (shipping === 'standard' && !state.error) setSnapshot(data);
      else refresh();
      return true;
    } catch (e) {
      toast.error(e.message);
      refresh();
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const find = (id, v) =>
    cartItems.find(
      (i) => i.id === id || (i.productId === id && (i.variantId || null) === (v || null)),
    );
  const getProductQuantity = (id, v) => find(id, v)?.quantity || 0;
  const updateQuantity = (id, q) =>
    mutate(() => (q ? api.cart.updateItem(find(id).id, q) : api.cart.removeItem(find(id).id)));
  function addToCart(p, q = 1) {
    if (!/^[a-f0-9-]{36}$/i.test(p.id) || (p.variantCount && !p.variantId)) {
      toast.info('Choose an option on the product page');
      return false;
    }
    if (
      q < 1 ||
      !Number.isInteger(q) ||
      q + getProductQuantity(p.id, p.variantId) > Math.min(100, p.availableStock)
    ) {
      toast.error('Quantity unavailable');
      return false;
    }
    return mutate(() => api.cart.addItem({ productId: p.id, variantId: p.variantId, quantity: q }));
  }
  return (
    <CartContext.Provider
      value={{
        cart,
        cartItems,
        cartCount: cart.itemCount || 0,
        shipping,
        changeShipping: (s) => {
          setSnapshot(null);
          setShipping(s);
        },
        busy,
        refresh,
        state,
        maxQuantity: 100,
        getProductQuantity,
        addToCart,
        updateQuantity,
        removeFromCart: (id) => updateQuantity(id, 0),
        clearCart: () => mutate(api.cart.clear),
        coupon: (code) =>
          mutate(() => (code ? api.cart.applyCoupon(code) : api.cart.removeCoupon())),
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
