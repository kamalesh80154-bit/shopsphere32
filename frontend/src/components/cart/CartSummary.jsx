import { Link } from 'react-router-dom';
import { AlertTriangle, Tag, Truck } from 'lucide-react';
import useCart from '../../hooks/useCart';
import formatPrice from '../../utils/formatPrice';
export default function CartSummary({ checkout = false }) {
  const { cart, coupon, busy } = useCart();
  return (
    <section className="panel">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h2>Order summary</h2>
        <span className="text-xs font-semibold text-slate-500">INR</span>
      </div>
      <form
        className="flex items-center gap-2 my-4"
        onSubmit={(e) => {
          e.preventDefault();
          coupon(
            cart.coupon || cart.couponWarning ? null : e.currentTarget.elements.code.value.trim(),
          );
        }}
      >
        {cart.coupon || cart.couponWarning ? (
          <div className="flex-1 inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
            <Tag size={14} />
            <span>{cart.coupon?.code || 'Invalid coupon'}</span>
          </div>
        ) : (
          <input
            className="flex-1 min-w-0 border border-slate-300 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-blue-600"
            aria-label="Coupon code"
            placeholder="Coupon code"
            required
            minLength={2}
            maxLength={50}
            name="code"
          />
        )}
        <button disabled={busy} className="action py-2.5 px-4 text-sm shrink-0">
          {cart.coupon || cart.couponWarning ? 'Remove' : 'Apply'}
        </button>
      </form>
      {cart.couponWarning && (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800"
        >
          <AlertTriangle size={14} className="shrink-0" />
          <span>{cart.couponWarning}</span>
        </p>
      )}
      {cart.shippingQuote?.estimatedDeliveryDays && (
        <p className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">
          <Truck size={14} className="text-blue-600 shrink-0" />
          <span>
            Estimated delivery in {cart.shippingQuote.estimatedDeliveryDays.min}–
            {cart.shippingQuote.estimatedDeliveryDays.max} days
          </span>
        </p>
      )}
      <div className="divide-y divide-slate-100">
        {['subtotal', 'discount', 'shipping', 'tax', 'total'].map((k) => (
          <div
            className={`flex justify-between capitalize py-2.5 text-sm ${
              k === 'total'
                ? 'pt-3.5 text-base font-extrabold text-slate-900 border-t-2 border-slate-200'
                : 'text-slate-600'
            }`}
            key={k}
          >
            <span>{k}</span>
            <strong className={k === 'discount' && cart[k] > 0 ? 'text-emerald-600' : ''}>
              {k === 'discount' ? '−' : ''}
              {formatPrice(cart[k] || 0)}
            </strong>
          </div>
        ))}
      </div>
      {cart.hasAvailabilityIssues ? (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
        >
          <AlertTriangle size={15} className="shrink-0" />
          <span>Update unavailable items before checkout.</span>
        </p>
      ) : (
        !checkout && (
          <Link className="action w-full" to="/checkout">
            Proceed to checkout
          </Link>
        )
      )}
    </section>
  );
}
