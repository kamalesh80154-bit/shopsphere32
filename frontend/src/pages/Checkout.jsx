import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CreditCard, Lock, ShoppingBag, Truck } from 'lucide-react';
import { toast } from 'sonner';
import Addresses from './Addresses';
import { ecommerceApi } from '../services/api';
import { pay } from '../services/payment';
import useTask from '../hooks/useTask';
import useRemote from '../hooks/useRemote';
import useCart from '../hooks/useCart';
import RequestState from '../components/common/RequestState';
import CartSummary from '../components/cart/CartSummary';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import money from '../utils/formatPrice';
export default function Checkout() {
  const addresses = useRemote('/users/me/addresses');
  const methods = useRemote('/payments/methods');
  const [selected, choose] = useState('');
  const [payment, setPayment] = useState('cod');
  const { cart, cartItems, state, shipping, changeShipping, busy, refresh } = useCart();
  const { run, busy: placing } = useTask();
  const navigate = useNavigate();
  const list = addresses.data || [];
  const addressId = (
    list.find((a) => a.id === selected) ||
    list.find((a) => a.isDefault) ||
    list[0]
  )?.id;
  function submit() {
    run(async () => {
      const body = {
        expectedTotalPaise: cart.totalPaise,
        addressId,
        paymentMethod: payment,
        shippingMethod: shipping,
        couponCode: cart.coupon?.code,
      };
      const key =
        'checkout:' +
        JSON.stringify([cart.id, cart.totalPaise, cart.items.map((i) => [i.id, i.quantity]), body]);
      const id = sessionStorage.getItem(key) || crypto.randomUUID();
      sessionStorage.setItem(key, id);
      try {
        const { data } = await ecommerceApi.checkout.placeOrder(body, id);
        sessionStorage.removeItem(key);
        try {
          if (payment === 'razorpay') toast.info(await pay(data.order.id, data.paymentSession));
        } finally {
          navigate('/orders/' + data.order.id, { replace: true, state: { placed: true } });
        }
      } finally {
        refresh();
      }
    });
  }
  return (
    <main className="shop-page">
      <PageHeader
        backTo="/cart"
        backLabel="Back to cart"
        title="Checkout"
        subtitle="Confirm your delivery address, shipping speed, and payment method."
      />
      <RequestState state={state}>
        {!cartItems.length ? (
          <EmptyState
            icon={ShoppingBag}
            title="Your cart is empty"
            description="Add items to your cart before proceeding to checkout."
            actionLabel="Browse products"
            actionTo="/products"
          />
        ) : (
          <fieldset
            disabled={placing || busy}
            className="grid gap-6 lg:grid-cols-[1fr_24rem] min-w-0 items-start"
          >
            <div className="space-y-5 min-w-0">
              <Addresses state={addresses} selected={addressId} choose={choose} />
              <section className="panel field">
                <h2 className="flex items-center gap-2">
                  <Truck size={20} className="text-blue-600" />
                  Delivery and payment
                </h2>
                <label>
                  Delivery service
                  <select value={shipping} onChange={(e) => changeShipping(e.target.value)}>
                    <option value="standard">Standard delivery</option>
                    <option value="express">Express delivery</option>
                  </select>
                </label>
                <label>
                  <span className="flex items-center gap-1.5">
                    <CreditCard size={15} className="text-slate-500" />
                    Payment method
                  </span>
                  <select value={payment} onChange={(e) => setPayment(e.target.value)}>
                    <option value="cod">Cash on delivery</option>
                    {methods.data?.razorpayTest && (
                      <option value="razorpay">Razorpay · Test mode</option>
                    )}
                  </select>
                </label>
                {!methods.data?.razorpayTest && (
                  <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs font-normal text-slate-500">
                    Online payment is currently unavailable; Cash on delivery is enabled.
                  </p>
                )}
              </section>
            </div>
            <aside className="space-y-4">
              <div className="panel">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold">Order items</h2>
                  <span className="text-xs font-semibold text-slate-500">
                    {cartItems.length} item(s)
                  </span>
                </div>
                <div className="space-y-3">
                  {cartItems.map((i) => (
                    <div className="flex gap-3 items-center text-sm" key={i.id}>
                      <img
                        width="48"
                        height="48"
                        className="h-12 w-12 rounded-xl object-cover border border-slate-100 shrink-0"
                        src={i.image}
                        alt=""
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-slate-900">
                          {i.name} {i.variantTitle}
                        </p>
                        <p className="text-xs text-slate-500">
                          Qty {i.quantity} · {money(i.unitPrice)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <CartSummary checkout />
              <button
                className="action w-full gap-2 shadow-sm"
                disabled={
                  !addressId || cart.couponWarning || cart.hasAvailabilityIssues || busy || placing
                }
                onClick={submit}
              >
                <Lock size={16} />
                {placing ? 'Submitting…' : 'Place order · ' + money(cart.total)}
              </button>
              <Link className="quiet block text-center text-sm" to="/cart">
                Edit cart
              </Link>
            </aside>
          </fieldset>
        )}
      </RequestState>
    </main>
  );
}
