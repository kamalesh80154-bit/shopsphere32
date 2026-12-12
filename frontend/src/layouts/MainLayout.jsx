
import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

import Header from '../components/common/Header';
import Footer from '../components/common/Footer';
import BackToTop from '../components/common/BackToTop';

function MainLayout() {

  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: 'instant'
    });
  }, [pathname]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">

      <Header />

      <main className="flex-1">
        <Outlet />
      </main>

      <Footer />

      <BackToTop />

    </div>
  );
}

export default MainLayout;
