import { lazy, Suspense } from 'react';
import useAuth from '../../hooks/useAuth';
import { Link } from 'react-router-dom';
import useWishlist from '../../hooks/useWishlist';

import { ShoppingBag, UserRound, Heart, ShoppingCart, ShieldCheck } from 'lucide-react';

import SearchBar from './SearchBar';
import Navbar from './Navbar';
import useCart from '../../hooks/useCart';

const NotificationBell = lazy(() => import('./NotificationBell'));

function Header() {
  const { user } = useAuth();

  const { cartCount } = useCart();
  const { wishlistCount } = useWishlist();

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md shadow-sm">
      <div className="bg-[#172554] text-white text-center text-xs sm:text-sm py-2 px-4">
        Welcome to ShopSphere — Everything you love. All in one place.
      </div>

      <div className="max-w-7xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4 sm:gap-5">
        <Link to="/" className="flex items-center gap-3 shrink-0 group">
          <div className="w-11 h-11 bg-blue-600 text-white rounded-xl flex items-center justify-center shadow-sm group-hover:bg-blue-700 transition-colors">
            <ShoppingBag size={24} />
          </div>

          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Shop<span className="text-blue-600">Sphere</span>
            </h1>

            <p className="text-xs text-slate-500">Your everyday marketplace</p>
          </div>
        </Link>

        <div className="order-3 lg:order-2 w-full lg:flex-1 lg:w-auto">
          <SearchBar />
        </div>

        <div className="order-2 lg:order-3 flex items-center gap-2 sm:gap-3">
          {['admin', 'staff'].includes(user?.role) && (
            <Link
              to="/admin"
              aria-label="Admin panel"
              className="flex flex-col items-center gap-1 rounded-xl px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 hover:text-blue-600 transition-colors"
            >
              <ShieldCheck size={23} />
              <span className="hidden lg:block text-xs font-medium">Admin</span>
            </Link>
          )}

          {user && (
            <Suspense fallback={null}>
              <NotificationBell />
            </Suspense>
          )}

          <Link
            to={user ? '/account' : '/login'}
            aria-label={user ? 'My account' : 'Sign in'}
            className="flex flex-col items-center gap-1 rounded-xl px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 hover:text-blue-600 transition-colors"
          >
            <UserRound size={24} />

            <span className="hidden lg:block text-xs font-medium">
              {user ? 'Account' : 'Sign in'}
            </span>
          </Link>

          <Link
            to="/wishlist"
            aria-label={`My wishlist, ${wishlistCount} products`}
            className="relative flex flex-col items-center gap-1 rounded-xl px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 hover:text-red-500 transition-colors"
          >
            <Heart size={24} />

            {wishlistCount > 0 && (
              <span className="absolute top-0.5 right-1 min-w-5 h-5 px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-white">
                {wishlistCount > 99 ? '99+' : wishlistCount}
              </span>
            )}

            <span className="hidden lg:block text-xs font-medium">Wishlist</span>
          </Link>

          <Link
            to="/cart"
            aria-label={`Shopping cart, ${cartCount} items`}
            className="relative flex flex-col items-center gap-1 rounded-xl px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 hover:text-blue-600 transition-colors"
          >
            <ShoppingCart size={25} />

            {cartCount > 0 && (
              <span className="absolute top-0.5 right-1 min-w-5 h-5 px-1 bg-orange-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-white">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}

            <span className="hidden lg:block text-xs font-medium">Cart</span>
          </Link>
        </div>
      </div>

      <Navbar />
    </header>
  );
}

export default Header;
