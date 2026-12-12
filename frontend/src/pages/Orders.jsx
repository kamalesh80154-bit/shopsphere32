import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ExternalLink,
  MapPin,
  Package,
  Printer,
  RefreshCw,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import useRemote from '../hooks/useRemote';
import useTask from '../hooks/useTask';
import useCart from '../hooks/useCart';
import RequestState from '../components/common/RequestState';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import StatusBadge from '../components/ui/StatusBadge';
import { ecommerceApi } from '../services/api';
import { pay } from '../services/payment';
import money from '../utils/formatPrice';

export default function Orders() {
  const [params, set] = useSearchParams();
  const page = Math.max(1, parseInt(params.get('page')) || 1);
  const state = useRemote('/orders?page=' + page);
  return (
    <main className="shop-page">
      <PageHeader
        title="My orders"
        subtitle="Track shipments, view invoices, and manage recent purchases."
      />
      <RequestState state={state}>
        {!state.data?.length ? (
          <EmptyState
            icon={Package}
            title="No orders yet"
            description="When you place an order, you can track its delivery status and download invoices here."
            actionLabel="Browse products"
            actionTo="/products"
          />
        ) : (
          <div className="space-y-4">
            {state.data.map((o) => (
              <article
                key={o.id}
                className="panel hover:border-blue-200 hover:shadow-md transition-all"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-lg font-bold text-slate-900">{o.orderNumber}</h2>
                      <StatusBadge status={o.status} />
                      <StatusBadge status={o.paymentStatus} />
                    </div>
                    <p className="text-sm text-slate-500">
                      Placed on{' '}
                      {new Date(o.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                      Total
                    </p>
                    <strong className="text-xl font-extrabold text-slate-900">
                      {money(o.total)}
                    </strong>
                  </div>
                </div>
                <div className="flex items-center justify-end border-t border-slate-100 pt-3">
                  <Link
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-blue-600 hover:text-white transition-colors"
                    to={'/orders/' + o.id}
                  >
                    Details and tracking
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
        {(page > 1 || page < state.pagination?.totalPages) && (
          <div className="tools justify-center pt-2">
            {page > 1 && (
              <button
                type="button"
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                onClick={() => set({ page: page - 1 })}
              >
                Previous
              </button>
            )}
            {page < state.pagination?.totalPages && (
              <button
                type="button"
                className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 transition-colors"
                onClick={() => set({ page: page + 1 })}
              >
                Next
              </button>
            )}
          </div>
        )}
      </RequestState>
    </main>
  );
}

export function OrderDetail({ invoice = false }) {
  const { id } = useParams();
  const path = '/orders/' + encodeURIComponent(id);
  const state = useRemote(path + (invoice ? '/invoice' : ''));
  const track = useRemote(invoice ? null : path + '/tracking');
  const { refresh } = useCart();
  const { run, busy } = useTask();
  const location = useLocation();
  const o = state.data,
    s = track.data?.shipment || o?.shipment,
    a = o?.shippingAddress;
  const totals = o?.summary || o;
  function update(fn) {
    run(async () => {
      try {
        await fn();
      } finally {
        state.retry();
        track.retry();
        refresh();
      }
    });
  }
  return (
    <main className="shop-page">
      <RequestState state={state}>
        {o && (
          <>
            <PageHeader
              backTo="/orders"
              backLabel="All orders"
              title={
                invoice
                  ? 'Invoice ' + o.invoiceNumber
                  : location.state?.placed
                    ? 'Order received'
                    : 'Order details'
              }
              subtitle={`${o.orderNumber} · ${new Date(o.createdAt || o.issuedAt).toLocaleString('en-IN')}`}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={o.status || o.orderStatus} />
                  <StatusBadge status={o.paymentStatus} />
                </div>
              }
            />

            <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr] items-start">
              <section className="panel">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2>Order items</h2>
                  <span className="text-xs font-semibold text-slate-500">
                    {(o.items || o.lineItems).length} item(s)
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  {(o.items || o.lineItems).map((i) => (
                    <div
                      className="flex items-center justify-between gap-4 py-3 text-sm"
                      key={i.sku}
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {i.productName} {i.variantTitle}
                        </p>
                        <p className="text-xs text-slate-500">
                          SKU: {i.sku} · Qty {i.quantity}
                        </p>
                      </div>
                      <strong className="text-slate-900">{money(i.lineTotal)}</strong>
                    </div>
                  ))}
                </div>
                <div className="space-y-2 rounded-2xl bg-slate-50 p-4 text-sm">
                  {['subtotal', 'discount', 'shipping', 'tax', 'total'].map((k) => (
                    <div
                      className={`capitalize flex justify-between ${
                        k === 'total'
                          ? 'border-t border-slate-200 pt-2.5 text-base font-extrabold text-slate-900'
                          : 'text-slate-600'
                      }`}
                      key={k}
                    >
                      <span>{k}</span>
                      <strong>{money(totals[k])}</strong>
                    </div>
                  ))}
                </div>
              </section>

              <div className="space-y-5">
                {a && (
                  <section className="panel">
                    <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                      <MapPin size={18} className="text-blue-600" />
                      Delivery address
                    </h2>
                    <p className="text-sm leading-relaxed text-slate-600">
                      {[
                        a.recipientName,
                        a.line1,
                        a.line2,
                        a.city,
                        a.state,
                        a.postalCode,
                        a.country,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  </section>
                )}

                {invoice ? (
                  <button
                    type="button"
                    className="action w-full gap-2"
                    onClick={() => window.print()}
                  >
                    <Printer size={17} />
                    Print or save PDF
                  </button>
                ) : (
                  <>
                    <section className="panel">
                      <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                        <Truck size={18} className="text-blue-600" />
                        Shipment tracking
                      </h2>
                      <RequestState state={track}>
                        {s ? (
                          <div className="space-y-2 text-sm text-slate-600">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge status={s.status} />
                              <span className="capitalize font-medium text-slate-700">
                                {s.shippingMethod}
                              </span>
                            </div>
                            {(s.carrier || s.trackingNumber) && (
                              <p className="font-medium text-slate-800">
                                {s.carrier} {s.trackingNumber}
                              </p>
                            )}
                            {s.estimatedDeliveryAt && (
                              <p>
                                Estimated delivery{' '}
                                <strong>
                                  {new Date(s.estimatedDeliveryAt).toLocaleDateString('en-IN')}
                                </strong>
                              </p>
                            )}
                            {/^https:\/\//i.test(s.trackingUrl) && (
                              <a
                                className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline"
                                href={s.trackingUrl}
                                rel="noreferrer"
                                target="_blank"
                              >
                                Carrier tracking
                                <ExternalLink size={14} />
                              </a>
                            )}
                          </div>
                        ) : (
                          <p className="text-sm text-slate-500">No shipment details yet</p>
                        )}
                      </RequestState>
                    </section>

                    <div className="panel space-y-2.5">
                      <Link className="action w-full gap-2" to={path + '/invoice'}>
                        <Printer size={16} />
                        View invoice
                      </Link>
                      <button
                        type="button"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                        onClick={() => {
                          state.retry();
                          track.retry();
                        }}
                      >
                        <RefreshCw size={15} />
                        Refresh status
                      </button>
                      {o.status === 'pending_payment' && (
                        <button
                          type="button"
                          disabled={busy}
                          className="inline-flex w-full items-center justify-center rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800 hover:bg-amber-100 transition-colors"
                          onClick={() => update(async () => toast.info(await pay(id)))}
                        >
                          Resume test payment
                        </button>
                      )}
                      {['pending_payment', 'confirmed', 'processing'].includes(o.status) && (
                        <button
                          type="button"
                          className="inline-flex w-full items-center justify-center rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
                          disabled={busy}
                          onClick={() =>
                            window.confirm('Cancel this order?') &&
                            update(() => ecommerceApi.orders.cancel(id, 'Cancelled by customer'))
                          }
                        >
                          Cancel order
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </RequestState>
    </main>
  );
}
