import { useEffect } from 'react';
import { MapPin, ShoppingBag, UserRound, X } from 'lucide-react';
import RequestState from '../common/RequestState';
import StatusBadge from '../ui/StatusBadge';
import useRemote from '../../hooks/useRemote';
import money from '../../utils/formatPrice';

export default function AdminCustomerDetailModal({ customerId, onClose }) {
  const state = useRemote(customerId ? `/admin/customers/${customerId}` : null);
  const c = state.data;

  useEffect(() => {
    if (!customerId) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [customerId, onClose]);

  if (!customerId) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-customer-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 text-blue-700">
              <UserRound size={20} />
            </div>
            <div>
              <h2 id="admin-customer-detail-title" className="text-xl font-bold text-slate-900">
                {c?.fullName || 'Customer Profile'}
              </h2>
              {c && <p className="text-xs text-slate-500">{c.email}</p>}
            </div>
          </div>
          <button
            type="button"
            aria-label="Close customer profile"
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        <RequestState state={state}>
          {c && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={c.role} />
                <StatusBadge
                  status={c.isActive ? 'active' : 'cancelled'}
                  label={c.isActive ? 'Active' : 'Inactive'}
                />
                <StatusBadge
                  status={c.isEmailVerified ? 'active' : 'pending'}
                  label={c.isEmailVerified ? 'Verified email' : 'Unverified'}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2 rounded-2xl bg-slate-50 p-4 text-xs text-slate-600">
                <div>
                  <span className="font-semibold text-slate-800">Phone:</span>{' '}
                  {c.phone || 'Not provided'}
                </div>
                <div>
                  <span className="font-semibold text-slate-800">Joined:</span>{' '}
                  {new Date(c.createdAt).toLocaleDateString('en-IN')}
                </div>
                <div>
                  <span className="font-semibold text-slate-800">Last login:</span>{' '}
                  {c.lastLoginAt ? new Date(c.lastLoginAt).toLocaleString('en-IN') : 'Never'}
                </div>
                <div>
                  <span className="font-semibold text-slate-800">Saved addresses:</span>{' '}
                  {c.addresses?.length || 0}
                </div>
              </div>

              {c.addresses?.length > 0 && (
                <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <MapPin size={16} className="text-blue-600" />
                    Addresses
                  </h3>
                  {c.addresses.map((a) => (
                    <div key={a.id} className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                      <p className="font-bold text-slate-800">
                        {a.label} · {a.recipient_name || a.recipientName}
                      </p>
                      <p className="mt-0.5">
                        {[a.line1, a.line2, a.city, a.state, a.postal_code || a.postalCode, a.country]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <ShoppingBag size={16} className="text-blue-600" />
                  Recent Orders ({c.recentOrders?.length || 0})
                </h3>
                {!c.recentOrders?.length ? (
                  <p className="text-xs text-slate-500">No orders placed yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {c.recentOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="flex items-center justify-between gap-3 py-2 text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-900">#{ord.orderNumber}</p>
                          <p className="text-slate-500">
                            {new Date(ord.createdAt).toLocaleDateString('en-IN')}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={ord.status} />
                          <strong className="text-slate-900">{money(ord.total)}</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </RequestState>
      </div>
    </div>
  );
}
