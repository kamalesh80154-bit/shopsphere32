import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';

import MainLayout from '../layouts/MainLayout';

import HomePage from '../pages/HomePage';
const ProductsPage = lazy(() => import('../pages/ProductsPage'));
const ProductDetailsPage = lazy(() => import('../pages/ProductDetailsPage'));
const CartPage = lazy(() => import('../pages/CartPage'));
const WishlistPage = lazy(() => import('../pages/WishlistPage'));
const LoginPage = lazy(() => import('../pages/LoginPage'));
const RegisterPage = lazy(() => import('../pages/RegisterPage'));
const AccountPage = lazy(() => import('../pages/AccountPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));
const Checkout = lazy(() => import('../pages/Checkout'));
const AddressBook = lazy(() =>
  import('../pages/Addresses').then((m) => ({ default: m.AddressBook })),
);
const Orders = lazy(() => import('../pages/Orders'));
const OrderDetail = lazy(() =>
  import('../pages/Orders').then((m) => ({ default: m.OrderDetail })),
);
const Security = lazy(() => import('../pages/Security'));
const Admin = lazy(() => import('../pages/Admin'));
const NotificationsPage = lazy(() => import('../pages/NotificationsPage'));

import ProtectedRoute from './ProtectedRoute';

function AppRoutes() {
  return (
    <Suspense
      fallback={
        <div role="status" className="panel">
          Loading…
        </div>
      }
    >
      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route index element={<HomePage />} />

          <Route path="products" element={<ProductsPage />} />

          <Route path="products/:productId" element={<ProductDetailsPage />} />

          <Route path="cart" element={<CartPage />} />

          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />

          <Route
            path="account"
            element={
              <ProtectedRoute>
                <AccountPage />
              </ProtectedRoute>
            }
          />

          {Object.entries({
            wishlist: <WishlistPage />,
            checkout: <Checkout />,
            addresses: <AddressBook />,
            orders: <Orders />,
            'orders/:id': <OrderDetail />,
            'orders/:id/invoice': <OrderDetail invoice />,
            'change-password': <Security />,
            'resend-verification': <Security />,
            notifications: <NotificationsPage />,
          }).map(([path, page]) => (
            <Route key={path} path={path} element={<ProtectedRoute>{page}</ProtectedRoute>} />
          ))}
          <Route path="admin" element={<Admin />} />
          {['forgot-password', 'reset-password', 'verify-email'].map((path) => (
            <Route key={path} path={path} element={<Security key={path} />} />
          ))}

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default AppRoutes;
