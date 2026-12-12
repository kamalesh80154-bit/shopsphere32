import CatalogProvider from './context/CatalogProvider';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';

import AppRoutes from './routes/AppRoutes';
import AuthProvider from './context/AuthProvider';
import CartProvider from './context/CartProvider';
import WishlistProvider from './context/WishlistProvider';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CatalogProvider>
          <CartProvider>
            <WishlistProvider>
              <AppRoutes />

              <Toaster position="top-right" richColors closeButton duration={3000} />
            </WishlistProvider>
          </CartProvider>
        </CatalogProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
