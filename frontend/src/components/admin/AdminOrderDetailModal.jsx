import { useEffect } from 'react';
import { MapPin, Package, Truck, X } from 'lucide-react';
import RequestState from '../common/RequestState';
import StatusBadge from '../ui/StatusBadge';
import useRemote from '../../hooks/useRemote';
import money from '../../utils/formatPrice';

export default function AdminOrderDetailModal({ orderId, onClose }) {
  const state = useRemote(orderId ? `/admin/orders/${orderId}` : null);
  const o = state.data;

  useEffect(() => {
    if (!orderId) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [orderId, onClose]);

  if (!orderId) return null;

  const addr = o?.shippingAddress;
  const ship = o?.shipment;
  const totals = o?.summary || o;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-order-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 id="admin-order-detail-title" className="text-xl font-bold text-slate-900">
              {o ? `Order #${o.orderNumber}` : 'Order Details'}
            </h2>
            {o && (
              <p className="mt-1 text-xs text-slate-500">
                Placed {new Date(o.createdAt).toLocaleString('en-IN')}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close order details"
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        <RequestState state={state}>
          {o && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={o.status} />
                <StatusBadge status={o.paymentStatus} />
              </div>

              <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Package size={16} className="text-blue-600" />
                  Line Items
                </h3>
                <div className="divide-y divide-slate-100">
                  {(o.items || o.lineItems || []).map((item) => (
                    <div
                      key={item.id || item.sku}
                      className="flex items-center justify-between gap-3 py-2 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {item.productName} {item.variantTitle}
                        </p>
                        <p className="text-xs text-slate-500">
                          SKU: {item.sku} · Qty {item.quantity}
                        </p>
                      </div>
                      <strong className="text-slate-900">{money(item.lineTotal)}</strong>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl bg-slate-50 p-3 space-y-1.5 text-xs">
                  {['subtotal', 'discount', 'shipping', 'tax', 'total'].map((k) => (
                    <div
                      key={k}
                      className={`flex justify-between capitalize ${
                        k === 'total'
                          ? 'border-t border-slate-200 pt-1.5 text-sm font-extrabold text-slate-900'
                          : 'text-slate-600'
                      }`}
                    >
                      <span>{k}</span>
                      <strong>{money(totals?.[k] || 0)}</strong>
                    </div>
                  ))}
                </div>
              </div>

              {addr && (
                <div className="rounded-2xl border border-slate-200 p-4 space-y-1.5">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <MapPin size={16} className="text-blue-600" />
                    Shipping Address
                  </h3>
                  <p className="text-sm text-slate-600">
                    {[
                      addr.recipientName,
                      addr.line1,
                      addr.line2,
                      addr.city,
                      addr.state,
                      addr.postalCode,
                      addr.country,
                      addr.phone,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                </div>
              )}

              {ship && (
                <div className="rounded-2xl border border-slate-200 p-4 space-y-1.5">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Truck size={16} className="text-blue-600" />
                    Shipment
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                    <StatusBadge status={ship.status} />
                    <span>{ship.carrier || 'Carrier pending'}</span>
                    {ship.trackingNumber && <strong>#{ship.trackingNumber}</strong>}
                  </div>
                </div>
              )}
            </div>
          )}
        </RequestState>
      </div>
    </div>
  );
}
