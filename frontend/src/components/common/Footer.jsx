import { ShoppingBag, Mail, Headset, Clock, CreditCard } from 'lucide-react';

import { toast } from 'sonner';

import { quickLinks, customerLinks, paymentMethods } from '../../data/footerData';
import { useNavigate } from 'react-router-dom';

function Footer() {
  const navigate = useNavigate();

  const currentYear = new Date().getFullYear();

  function handleFooterNavigation(link) {
    navigate(link.path === '/offers' ? '/products?deals=true' : link.path);
    window.scrollTo(0, 0);
  }
  return (
    <footer className="bg-[#172554] text-white mt-10 [content-visibility:auto] [contain-intrinsic-size:auto_520px]">
      <div className="max-w-7xl mx-auto px-4 pt-10">
        {/* Main Footer Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 py-14">
          {/* Brand Information */}
          <div>
            <div className="flex items-center gap-2 mb-5">
              <ShoppingBag size={34} className="text-blue-400" />

              <h2 className="text-2xl font-extrabold">
                Shop<span className="text-blue-400">Sphere</span>
              </h2>
            </div>

            <p className="text-slate-200 font-medium mb-3">
              Everything you love. All in one place.
            </p>

            <p className="text-slate-300 text-sm leading-relaxed mb-6">
              Explore the catalog, save favourites and follow your orders.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-lg font-bold mb-5">Quick Links</h3>

            <ul className="space-y-3">
              {quickLinks.map((link) => (
                <li key={link.id}>
                  <button
                    type="button"
                    onClick={() => handleFooterNavigation(link)}
                    className="text-slate-300 hover:text-white transition-colors"
                  >
                    {link.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Service */}
          <div>
            <h3 className="text-lg font-bold mb-5">Customer Service</h3>

            <ul className="space-y-3">
              {customerLinks.map((link) => (
                <li key={link.id}>
                  <button
                    type="button"
                    onClick={() => handleFooterNavigation(link)}
                    className="text-sm text-slate-300 hover:text-blue-400 transition-colors"
                  >
                    {link.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Information */}
          <div>
            <h3 className="text-lg font-bold mb-5">Contact Us</h3>

            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <Mail size={20} className="text-blue-400 shrink-0" />

                <div>
                  <p className="text-sm font-semibold">Delivery</p>
                  <p className="text-xs text-slate-300 mt-1">Rates in your cart</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Headset size={20} className="text-blue-400 shrink-0" />

                <div>
                  <p className="text-sm font-semibold">Account</p>
                  <p className="text-xs text-slate-300 mt-1">Manage saved addresses</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock size={20} className="text-blue-400 shrink-0" />

                <div>
                  <p className="text-sm font-semibold">Order tracking</p>
                  <p className="text-xs text-slate-300 mt-1">See My Orders</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Payment Methods */}
        <div className="border-t border-white/15 py-6 flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-2">
            <CreditCard size={22} className="text-blue-400" />

            <span className="text-sm font-semibold text-slate-200">Payment options</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {paymentMethods.map((payment) => (
              <span
                key={payment}
                className="bg-white text-slate-900 text-xs font-extrabold rounded-md px-3 py-2"
              >
                {payment}
              </span>
            ))}
          </div>
        </div>

        {/* Copyright Section */}
        <div className="border-t border-white/15 py-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm text-slate-300 text-center">
            © {currentYear} ShopSphere. All rights reserved.
          </p>

          <div className="flex flex-wrap justify-center items-center gap-5">
            <button
              type="button"
              onClick={() =>
                toast.info(
                  'Your account stores your profile, addresses and orders. Sign out on shared devices.',
                )
              }
              className="text-xs text-slate-300 hover:text-white transition-colors"
            >
              Account data
            </button>

            <button
              type="button"
              onClick={() =>
                toast.info('Check the delivery address, prices and stock before placing an order.')
              }
              className="text-xs text-slate-300 hover:text-white transition-colors"
            >
              Ordering tips
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
