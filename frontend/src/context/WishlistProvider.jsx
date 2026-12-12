import { useNavigate } from 'react-router-dom';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import useAuth from '../hooks/useAuth';
import useRemote from '../hooks/useRemote';
import { useCatalog } from '../hooks/useCatalog';
import { ecommerceApi as api } from '../services/api';
import WishlistContext from './WishlistContext';
export default function WishlistProvider({ children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const catalog = useCatalog();
  const state = useRemote(user ? '/wishlist' : null);
  const [saved, setSaved] = useState(null);
  const lock = useRef(false);
  const ids = saved || state.data?.map((i) => i.productId) || [];
  const wishlistItems = catalog.products.filter((p) => ids.includes(p.id));
  async function change(id, add = false) {
    if (!user) {
      navigate('/login');
      toast.info('Sign in to save products');
      return false;
    }
    if (lock.current || state.loading) {
      toast.info('Please wait for your wishlist');
      return false;
    }
    lock.current = true;
    try {
      if (add) await api.wishlist.add(id);
      else for (const key of id ? [id] : ids) await api.wishlist.remove(key);
      setSaved((prev) =>
        add ? [...(prev || ids), id] : id ? (prev || ids).filter((i) => i !== id) : [],
      );
      return true;
    } catch (e) {
      toast.error(e.message);
      setSaved(null);
      state.retry();
      return false;
    } finally {
      lock.current = false;
    }
  }
  return (
    <WishlistContext.Provider
      value={{
        state: catalog.state.data ? state : catalog.state,
        wishlistItems,
        wishlistCount: wishlistItems.length,
        isInWishlist: (id) => ids.includes(id),
        toggleWishlist: (p) => change(p.id, !ids.includes(p.id)),
        removeFromWishlist: (id) => change(id),
        clearWishlist: () => change(),
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}
