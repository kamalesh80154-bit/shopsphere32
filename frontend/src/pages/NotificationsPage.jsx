import { useState } from 'react';
import { Bell, Check, CheckCheck, Mail, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import RequestState from '../components/common/RequestState';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import StatusBadge from '../components/ui/StatusBadge';
import useAuth from '../hooks/useAuth';
import useRemote from '../hooks/useRemote';
import useTask from '../hooks/useTask';
import { ecommerceApi } from '../services/api';

const PREFERENCE_LABELS = [
  {
    key: 'email_orders',
    title: 'Order updates by email',
    description: 'Receive confirmation, shipping, and delivery notices by email.',
  },
  {
    key: 'email_promotions',
    title: 'Promotions & exclusive deals',
    description: 'Stay informed about seasonal discounts and coupon offers.',
  },
  {
    key: 'in_app',
    title: 'In-app notifications',
    description: 'Show order alerts and account activity inside ShopSphere.',
  },
];

export default function NotificationsPage() {
  const { user, updateProfile } = useAuth();
  const [page, setPage] = useState(1);
  const state = useRemote(`/users/me/notifications?page=${page}&limit=15`);
  const { busy, run } = useTask();

  const items = state.data?.items || [];
  const unreadCount = Number(state.data?.unreadCount || 0);
  const prefs = user?.notificationPreferences || {
    email_orders: true,
    email_promotions: false,
    in_app: true,
  };

  function handleMarkRead(id) {
    run(async () => {
      await ecommerceApi.notifications.markRead(id);
      toast.success('Notification marked as read');
      state.retry();
    });
  }

  function handleMarkAllRead() {
    run(async () => {
      await ecommerceApi.notifications.markAllRead();
      toast.success('All notifications marked as read');
      state.retry();
    });
  }

  function handleTogglePreference(key) {
    run(async () => {
      await ecommerceApi.notifications.updatePreferences({
        [key]: !prefs[key],
      });
      if (user) {
        await updateProfile({ fullName: user.fullName });
      }
      toast.success('Notification preference saved');
    });
  }

  return (
    <main className="shop-page">
      <PageHeader
        backTo="/account"
        backLabel="Account"
        title="Notifications & preferences"
        subtitle="Stay up to date with your orders, deliveries, and account alerts."
        action={
          unreadCount > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              <CheckCheck size={16} />
              Mark all read ({unreadCount})
            </button>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr] items-start">
        <div className="space-y-4">
          <RequestState state={state}>
            {!items.length ? (
              <EmptyState
                icon={Bell}
                title="No notifications yet"
                description="Order confirmations, shipment tracking alerts, and important account updates will appear here."
                actionLabel="Browse products"
                actionTo="/products"
              />
            ) : (
              <div className="space-y-3">
                {items.map((n) => (
                  <article
                    key={n.id}
                    className={`panel transition-all ${
                      n.is_read ? 'border-slate-200' : 'border-blue-300 bg-blue-50/30'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-bold text-slate-900">{n.title}</h2>
                          <StatusBadge
                            status={n.is_read ? 'draft' : 'confirmed'}
                            label={n.is_read ? 'Read' : 'Unread'}
                          />
                        </div>
                        <p className="text-sm text-slate-600">{n.message}</p>
                        <p className="text-xs text-slate-400">
                          {new Date(n.created_at).toLocaleString('en-IN')} · {n.channel || 'in_app'}
                        </p>
                      </div>
                      {!n.is_read && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleMarkRead(n.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors"
                        >
                          <Check size={14} />
                          Mark read
                        </button>
                      )}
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
                    className="rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </button>
                )}
                {page < state.pagination?.totalPages && (
                  <button
                    type="button"
                    className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-600"
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                )}
              </div>
            )}
          </RequestState>
        </div>

        <aside className="panel">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <SlidersHorizontal size={18} className="text-blue-600" />
            <h2 className="text-lg font-bold text-slate-900">Delivery channels</h2>
          </div>
          <div className="space-y-4">
            {PREFERENCE_LABELS.map((item) => {
              const checked = Boolean(prefs[item.key]);
              return (
                <label
                  key={item.key}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 p-3.5 cursor-pointer hover:bg-slate-50 transition-colors"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                      <Mail size={14} className="text-slate-400" />
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{item.description}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={busy}
                    onChange={() => handleTogglePreference(item.key)}
                    className="mt-1 h-4 w-4 accent-blue-600"
                  />
                </label>
              );
            })}
          </div>
        </aside>
      </div>
    </main>
  );
}
