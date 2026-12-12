import { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  ClipboardList,
  CreditCard,
  Eye,
  EyeOff,
  FolderTree,
  ImagePlus,
  IndianRupee,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  MessageSquare,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  DonutChart,
  HorizontalBarList,
  RadialRing,
  TrendAreaBarChart,
} from '../components/admin/AdminCharts';
import AdminCategoriesPanel from '../components/admin/AdminCategoriesPanel';
import AdminCustomerDetailModal from '../components/admin/AdminCustomerDetailModal';
import AdminOrderDetailModal from '../components/admin/AdminOrderDetailModal';
import AdminProductMediaModal from '../components/admin/AdminProductMediaModal';
import AdminRefundsPanel from '../components/admin/AdminRefundsPanel';
import RequestState from '../components/common/RequestState';
import useAuth from '../hooks/useAuth';
import { useCatalog } from '../hooks/useCatalog';
import useRemote from '../hooks/useRemote';
import useTask from '../hooks/useTask';
import { ecommerceApi } from '../services/api';
import money from '../utils/formatPrice';

const api = ecommerceApi.admin;

const SECTIONS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'categories', label: 'Categories', icon: FolderTree },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'orders', label: 'Orders', icon: ClipboardList },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'coupons', label: 'Coupons', icon: Tag },
  { id: 'reviews', label: 'Reviews', icon: MessageSquare },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'refunds', label: 'Refunds', icon: RotateCcw },
  { id: 'reports/sales', label: 'Sales & Revenue', icon: BarChart3 },
  { id: 'audit-logs', label: 'Audit Logs', icon: ShieldCheck },
];

const STATUS_BADGE = {
  pending_payment: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-blue-100 text-blue-800',
  processing: 'bg-indigo-100 text-indigo-800',
  shipped: 'bg-cyan-100 text-cyan-800',
  delivered: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-rose-100 text-rose-800',
  refunded: 'bg-purple-100 text-purple-800',
  paid: 'bg-emerald-100 text-emerald-800',
  captured: 'bg-emerald-100 text-emerald-800',
  failed: 'bg-rose-100 text-rose-800',
  active: 'bg-emerald-100 text-emerald-800',
  draft: 'bg-slate-100 text-slate-700',
  archived: 'bg-amber-100 text-amber-800',
  published: 'bg-emerald-100 text-emerald-800',
  hidden: 'bg-slate-100 text-slate-700',
  flagged: 'bg-rose-100 text-rose-800',
};

function StatusPill({ value }) {
  const cls = STATUS_BADGE[value] || 'bg-slate-100 text-slate-700';
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold capitalize ${cls}`}>
      {String(value || 'unknown').replaceAll('_', ' ')}
    </span>
  );
}

function AdminLoginGate() {
  const { user, isAuthenticated, login, logout } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const signedIn = await login({ email: identifier.trim(), password });
      if (!['admin', 'staff'].includes(signedIn?.role)) {
        toast.error('This account does not have admin privileges.');
      } else {
        toast.success(`Welcome to Admin Panel, ${signedIn.fullName}!`);
      }
    } catch (error) {
      toast.error(error.message || 'Invalid admin credentials');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="min-h-[680px] bg-gradient-to-br from-slate-100 via-blue-50/40 to-slate-100 px-4 py-14 flex items-center justify-center">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl border border-slate-200/80">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-slate-900 to-blue-700 text-white shadow-lg">
          <ShieldCheck size={30} />
        </div>

        <h1 className="text-center text-2xl font-bold text-slate-900">Admin Panel Sign In</h1>
        <p className="mt-2 text-center text-sm text-slate-500">
          Authenticate with your ShopSphere administrator credentials
        </p>

        {isAuthenticated && !['admin', 'staff'].includes(user?.role) && (
          <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-medium">
              Currently signed in as <strong>{user?.fullName}</strong> ({user?.role}).
            </p>
            <button
              type="button"
              onClick={logout}
              className="mt-2 text-xs font-semibold text-amber-800 underline"
            >
              Sign out of customer account
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-identifier" className="text-sm font-semibold text-slate-700">
              Username or Email
            </label>
            <div className="relative mt-1.5">
              <UserCheck className="absolute left-4 top-3.5 text-slate-400" size={18} />
              <input
                id="admin-identifier"
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="kamalesh or admin@123"
                className="w-full rounded-2xl border border-slate-200 py-3 pl-11 pr-4 text-sm outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-password" className="text-sm font-semibold text-slate-700">
              Password
            </label>
            <div className="relative mt-1.5">
              <LockKeyhole className="absolute left-4 top-3.5 text-slate-400" size={18} />
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full rounded-2xl border border-slate-200 py-3 pl-11 pr-11 text-sm outline-none focus:border-blue-600"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-4 top-3.5 text-slate-500"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-slate-900 py-3.5 font-semibold text-white hover:bg-blue-700 transition disabled:opacity-50"
          >
            {submitting ? 'Authenticating...' : 'Access Admin Panel'}
          </button>
        </form>
      </div>
    </section>
  );
}

export default function Admin() {
  const { user, isAuthenticated, logout } = useAuth();
  const [tab, setTab] = useState('dashboard');

  if (!isAuthenticated || !['staff', 'admin'].includes(user?.role)) {
    return <AdminLoginGate />;
  }

  return (
    <main className="min-h-[750px] bg-slate-100/70 px-4 py-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-slate-900 via-blue-950 to-blue-800 px-7 py-6 text-white shadow-lg">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 backdrop-blur">
              <ShieldCheck size={24} className="text-blue-200" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">
                ShopSphere Analytics & Control
              </p>
              <h1 className="mt-0.5 text-2xl font-bold">Store Administration</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 rounded-full bg-white/10 px-4 py-2 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-500 text-xs font-bold uppercase">
                {(user.fullName || 'A').slice(0, 2)}
              </div>
              <div className="text-left text-xs min-w-0">
                <p className="font-semibold text-white truncate">{user.fullName}</p>
                <p className="text-blue-200 truncate">
                  {user.email} · {user.role}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/25 transition"
            >
              <LogOut size={16} />
              Sign out
            </button>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[250px_1fr] min-w-0">
          <aside className="h-fit min-w-0 rounded-3xl border border-slate-200/80 bg-white p-3.5 shadow-sm space-y-1">
            {SECTIONS.map((s) => {
              const Icon = s.icon;
              const active = s.id === tab;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setTab(s.id)}
                  className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-semibold transition ${
                    active
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon size={18} />
                  {s.label}
                </button>
              );
            })}
          </aside>

          <section className="min-w-0">
            <Workspace key={tab} tab={tab} isAdmin={user.role === 'admin'} />
          </section>
        </div>
      </div>
    </main>
  );
}

function Workspace({ tab, isAdmin }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [reportType, setReportType] = useState('sales');
  const [detailOrderId, setDetailOrderId] = useState(null);
  const [detailCustomerId, setDetailCustomerId] = useState(null);
  const [mediaProduct, setMediaProduct] = useState(null);

  const catalog = useCatalog();
  const { busy, run } = useTask();

  function buildPath() {
    const params = new URLSearchParams();
    if (!['dashboard', 'reports/sales'].includes(tab)) {
      params.set('page', String(page));
    }
    if (appliedSearch) params.set('search', appliedSearch);
    if (statusFilter) params.set('status', statusFilter);
    const qs = params.toString() ? `?${params.toString()}` : '';

    if (tab === 'inventory' && lowStockOnly) return `/admin/inventory/low-stock${qs}`;
    if (tab === 'reports/sales') return `/admin/reports/${reportType}`;
    return `/admin/${tab}${qs}`;
  }

  const state = useRemote(buildPath());
  const salesTrend = useRemote(tab === 'dashboard' ? '/admin/reports/sales' : null);
  const d = state.data;

  function submit(fn, successMessage = 'Saved') {
    return (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const body = Object.fromEntries(new FormData(form));
      run(async () => {
        await fn(body, form);
        toast.success(successMessage);
        state.retry();
        if (['inventory', 'products', 'categories'].includes(tab)) catalog.state.retry();
      });
    };
  }

  function act(fn, successMessage = 'Updated') {
    run(async () => {
      await fn();
      toast.success(successMessage);
      state.retry();
      if (['inventory', 'products', 'categories'].includes(tab)) catalog.state.retry();
    });
  }

  const showSearch = ['products', 'categories', 'orders', 'customers', 'audit-logs'].includes(tab);
  const showStatusFilter = ['orders', 'reviews', 'payments'].includes(tab);
  const items = Array.isArray(d) ? d : d?.items || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          {tab === 'dashboard' && (
            <h2 className="text-base font-bold text-slate-900">Live Store Overview</h2>
          )}

          {showSearch && (
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                setAppliedSearch(search.trim());
              }}
            >
              <div className="relative">
                <Search className="absolute left-3.5 top-2.5 text-slate-400" size={16} />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search records..."
                  className="rounded-full border border-slate-200 py-1.5 pl-9 pr-4 text-sm outline-none focus:border-blue-600"
                />
              </div>
              <button
                type="submit"
                className="rounded-full bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-600 transition"
              >
                Search
              </button>
            </form>
          )}

          {showStatusFilter && (
            <select
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              className="rounded-full border border-slate-200 px-4 py-1.5 text-sm outline-none focus:border-blue-600"
            >
              <option value="">All statuses</option>
              {tab === 'orders' &&
                [
                  'pending_payment',
                  'confirmed',
                  'processing',
                  'shipped',
                  'delivered',
                  'cancelled',
                  'refunded',
                ].map((s) => (
                  <option key={s} value={s}>
                    {s.replaceAll('_', ' ')}
                  </option>
                ))}
              {tab === 'reviews' &&
                ['pending', 'published', 'hidden', 'flagged'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              {tab === 'payments' &&
                ['created', 'pending', 'captured', 'failed', 'refunded'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
            </select>
          )}

          {tab === 'inventory' && (
            <label className="flex items-center gap-2 rounded-full bg-slate-100 px-4 py-1.5 text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => {
                  setPage(1);
                  setLowStockOnly(e.target.checked);
                }}
              />
              Low-stock items only
            </label>
          )}

          {tab === 'reports/sales' && (
            <div className="flex gap-2">
              {['sales', 'revenue'].map((rt) => (
                <button
                  key={rt}
                  type="button"
                  onClick={() => setReportType(rt)}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition ${
                    reportType === rt
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {rt} report
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            state.retry();
            if (tab === 'dashboard') salesTrend.retry();
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      <RequestState state={state}>
        <fieldset disabled={busy} className="space-y-5 min-w-0">
          {tab === 'dashboard' && d && <DashboardView data={d} salesData={salesTrend.data} />}

          {tab === 'products' && (
            <details className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
              <summary className="cursor-pointer font-bold text-slate-900">
                + Create new product
              </summary>
              <form
                className="mt-4 grid gap-3 sm:grid-cols-2"
                onSubmit={submit((b, form) => {
                  form.reset();
                  return api.createProduct({
                    ...b,
                    price: Number(b.price),
                    initialStock: Number(b.initialStock),
                  });
                }, 'Product created')}
              >
                <label className="text-sm font-medium">
                  Name
                  <input required name="name" className="mt-1 w-full rounded-2xl border p-2.5" />
                </label>
                <label className="text-sm font-medium">
                  SKU
                  <input required name="sku" className="mt-1 w-full rounded-2xl border p-2.5" />
                </label>
                <label className="text-sm font-medium">
                  Price (INR)
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    name="price"
                    className="mt-1 w-full rounded-2xl border p-2.5"
                  />
                </label>
                <label className="text-sm font-medium">
                  Initial stock
                  <input
                    required
                    type="number"
                    min="0"
                    name="initialStock"
                    className="mt-1 w-full rounded-2xl border p-2.5"
                  />
                </label>
                <label className="text-sm font-medium sm:col-span-2">
                  Category
                  <select
                    name="categoryId"
                    required
                    className="mt-1 w-full rounded-2xl border p-2.5"
                  >
                    {catalog.categoryData.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="rounded-full bg-blue-600 py-2.5 font-semibold text-white hover:bg-blue-700 sm:col-span-2">
                  Create Product
                </button>
              </form>
            </details>
          )}

          {tab === 'coupons' && (
            <details className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
              <summary className="cursor-pointer font-bold text-slate-900">
                + Create new coupon
              </summary>
              <form
                className="mt-4 grid gap-3 sm:grid-cols-2"
                onSubmit={submit((b, form) => {
                  form.reset();
                  return api.createCoupon({
                    code: b.code,
                    description: b.description || null,
                    discountType: b.discountType,
                    discountValue: Number(b.discountValue),
                    minOrderAmount: b.minOrderAmount ? Number(b.minOrderAmount) : 0,
                    usageLimit: b.usageLimit ? Number(b.usageLimit) : null,
                    isActive: true,
                  });
                }, 'Coupon created')}
              >
                <label className="text-sm font-medium">
                  Code
                  <input
                    required
                    name="code"
                    placeholder="SAVE15"
                    className="mt-1 w-full rounded-2xl border p-2.5 uppercase"
                  />
                </label>
                <label className="text-sm font-medium">
                  Discount type
                  <select name="discountType" className="mt-1 w-full rounded-2xl border p-2.5">
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed (INR)</option>
                  </select>
                </label>
                <label className="text-sm font-medium">
                  Discount value
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    name="discountValue"
                    className="mt-1 w-full rounded-2xl border p-2.5"
                  />
                </label>
                <label className="text-sm font-medium">
                  Min order (INR)
                  <input
                    type="number"
                    min="0"
                    name="minOrderAmount"
                    defaultValue="0"
                    className="mt-1 w-full rounded-2xl border p-2.5"
                  />
                </label>
                <label className="text-sm font-medium">
                  Usage limit (optional)
                  <input
                    type="number"
                    min="1"
                    name="usageLimit"
                    className="mt-1 w-full rounded-2xl border p-2.5"
                  />
                </label>
                <label className="text-sm font-medium">
                  Description
                  <input name="description" className="mt-1 w-full rounded-2xl border p-2.5" />
                </label>
                <button className="rounded-full bg-blue-600 py-2.5 font-semibold text-white hover:bg-blue-700 sm:col-span-2">
                  Create Coupon
                </button>
              </form>
            </details>
          )}

          {tab === 'reports/sales' && d && (
            <ReportsView data={d} reportType={reportType} />
          )}

          {tab === 'categories' && (
            <AdminCategoriesPanel items={items} submit={submit} act={act} />
          )}

          {tab === 'refunds' && <AdminRefundsPanel items={items} />}

          {!['dashboard', 'reports/sales', 'categories', 'refunds'].includes(tab) && !items.length && (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
              No records found.
            </div>
          )}

          {tab === 'products' &&
            items.map((r) => (
              <article
                key={r.id}
                className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600 font-bold text-sm">
                      {r.name?.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h2 className="font-bold text-slate-900">{r.name}</h2>
                      <p className="text-xs text-slate-500">SKU: {r.sku}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill value={r.status} />
                    <button
                      type="button"
                      onClick={() => setMediaProduct({ id: r.id, name: r.name })}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ImagePlus size={14} />
                      Media
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        window.confirm(`Delete "${r.name}"?`) &&
                        act(() => api.deleteProduct(r.id), 'Product deleted')
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-rose-200 px-3.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  </div>
                </div>
                <form
                  className="grid gap-3 sm:grid-cols-3"
                  onSubmit={submit((b) =>
                    api.updateProduct(r.id, { ...b, price: Number(b.price) }),
                  )}
                >
                  <label className="text-xs font-semibold text-slate-600">
                    Name
                    <input
                      name="name"
                      required
                      defaultValue={r.name}
                      className="mt-1 w-full rounded-2xl border p-2.5 text-sm"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    Price (INR)
                    <input
                      name="price"
                      type="number"
                      step="0.01"
                      required
                      defaultValue={r.price}
                      className="mt-1 w-full rounded-2xl border p-2.5 text-sm"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    Status
                    <select
                      name="status"
                      defaultValue={r.status}
                      className="mt-1 w-full rounded-2xl border p-2.5 text-sm"
                    >
                      {['active', 'draft', 'archived'].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <button className="rounded-full bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 transition sm:col-span-3">
                    Update Product
                  </button>
                </form>
              </article>
            ))}

          {tab === 'inventory' &&
            items.map((r) => {
              const isLow = r.availableStock <= r.lowStockThreshold;
              return (
                <article
                  key={r.id}
                  className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <RadialRing
                      value={r.availableStock}
                      max={Math.max(r.quantityOnHand, r.lowStockThreshold * 2, 10)}
                      color={isLow ? '#ef4444' : '#10b981'}
                      label={String(r.availableStock)}
                    />
                    <div>
                      <h2 className="font-bold text-slate-900">
                        {r.productName} {r.variantTitle}
                      </h2>
                      <p className="text-xs text-slate-500">
                        SKU: {r.sku} · {r.availableStock} available · {r.quantityReserved} reserved
                      </p>
                    </div>
                  </div>
                  <form
                    className="flex flex-wrap items-end gap-3"
                    onSubmit={submit((b) =>
                      api.adjustInventory(r.id, {
                        quantityOnHand: Number(b.quantityOnHand),
                        lowStockThreshold: Number(b.lowStockThreshold),
                      }),
                    )}
                  >
                    <label className="text-xs font-semibold text-slate-600">
                      On hand
                      <input
                        type="number"
                        min={r.quantityReserved}
                        required
                        name="quantityOnHand"
                        defaultValue={r.quantityOnHand}
                        className="mt-1 block w-24 rounded-2xl border p-2 text-sm"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-600">
                      Low threshold
                      <input
                        type="number"
                        min="0"
                        required
                        name="lowStockThreshold"
                        defaultValue={r.lowStockThreshold}
                        className="mt-1 block w-24 rounded-2xl border p-2 text-sm"
                      />
                    </label>
                    <button className="rounded-full bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700">
                      Save
                    </button>
                  </form>
                </article>
              );
            })}

          {tab === 'orders' &&
            items.map((r) => (
              <article
                key={r.id}
                className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-slate-900">Order #{r.orderNumber}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Total: <strong className="text-slate-900">{money(r.total ?? r.totalAmount)}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill value={r.status} />
                    <StatusPill value={r.paymentStatus} />
                    <button
                      type="button"
                      onClick={() => setDetailOrderId(r.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye size={13} />
                      Details
                    </button>
                  </div>
                </div>
                {!['cancelled', 'delivered', 'refunded'].includes(r.status) && (
                  <div className="grid gap-4 sm:grid-cols-2 border-t pt-4">
                    <form
                      className="space-y-2"
                      onSubmit={submit((b) => api.updateOrderStatus(r.id, b.status, 'Store update'))}
                    >
                      <label className="block text-xs font-semibold text-slate-600">
                        Next order status
                        <select
                          name="status"
                          required
                          defaultValue=""
                          className="mt-1 w-full rounded-2xl border p-2.5 text-sm"
                        >
                          <option value="">Choose next status</option>
                          {(
                            {
                              pending_payment: ['cancelled'],
                              confirmed: ['processing', 'shipped', 'cancelled'],
                              processing: ['shipped', 'cancelled'],
                              shipped: ['delivered'],
                            }[r.status] || []
                          ).map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <button className="rounded-full bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-600">
                        Update Status
                      </button>
                    </form>

                    {r.status !== 'pending_payment' && (
                      <form
                        className="space-y-2"
                        onSubmit={submit((b) => api.updateShipment(r.id, b))}
                      >
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            required
                            name="carrier"
                            placeholder="Carrier"
                            className="rounded-2xl border p-2.5 text-sm"
                          />
                          <input
                            required
                            name="trackingNumber"
                            placeholder="Tracking #"
                            className="rounded-2xl border p-2.5 text-sm"
                          />
                        </div>
                        <select
                          name="status"
                          required
                          defaultValue=""
                          className="w-full rounded-2xl border p-2.5 text-sm"
                        >
                          <option value="">Shipment status</option>
                          {(r.status === 'shipped'
                            ? ['in_transit', 'out_for_delivery', 'delivered']
                            : ['packed', 'shipped']
                          ).map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                        <button className="rounded-full border border-slate-300 px-5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                          Save Shipment
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </article>
            ))}

          {tab === 'customers' &&
            items.map((c) => (
              <article
                key={c.id}
                className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 text-blue-700 font-bold text-sm">
                    {(c.fullName || 'U').slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-bold text-slate-900">{c.fullName}</h2>
                      <StatusPill value={c.role} />
                      {!c.isActive && <StatusPill value="cancelled" />}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {c.email} · {c.orderCount} orders · Spend: {money(c.lifetimeSpend)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailCustomerId(c.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye size={13} />
                    Profile
                  </button>
                  {isAdmin && (
                    <>
                      <select
                        defaultValue={c.role}
                        onChange={(e) =>
                          act(
                            () => api.updateCustomer(c.id, { role: e.target.value }),
                            'Customer role updated',
                          )
                        }
                        className="rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-semibold"
                      >
                        <option value="customer">customer</option>
                        <option value="staff">staff</option>
                        <option value="admin">admin</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          act(
                            () => api.updateCustomer(c.id, { isActive: !c.isActive }),
                            c.isActive ? 'Customer deactivated' : 'Customer activated',
                          )
                        }
                        className="rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {c.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}

          {tab === 'coupons' &&
            items.map((cp) => (
              <article
                key={cp.id}
                className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-bold text-white">
                      {cp.code}
                    </span>
                    <StatusPill value={cp.isActive ? 'active' : 'draft'} />
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5">
                    {cp.discountType === 'percentage'
                      ? `${cp.discountValue}% off`
                      : `${money(cp.discountValue)} off`}
                    {cp.description ? ` · ${cp.description}` : ''} · Used {cp.usageCount ?? 0}
                    {cp.usageLimit ? ` / ${cp.usageLimit}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      act(
                        () => api.updateCoupon(cp.id, { isActive: !cp.isActive }),
                        'Coupon updated',
                      )
                    }
                    className="rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {cp.isActive ? 'Disable' : 'Enable'}
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() =>
                        window.confirm(`Delete coupon ${cp.code}?`) &&
                        act(() => api.deleteCoupon(cp.id), 'Coupon deleted')
                      }
                      className="rounded-full border border-rose-200 px-4 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </article>
            ))}

          {tab === 'reviews' &&
            items.map((rv) => (
              <article
                key={rv.id}
                className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-bold text-slate-900">
                      {rv.product_name} · ★ {rv.rating}/5
                    </h2>
                    <p className="text-xs text-slate-500">
                      By {rv.author_name} ({rv.author_email})
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {['published', 'hidden', 'flagged'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={rv.status === st}
                        onClick={() =>
                          act(() => api.moderateReview(rv.id, st), `Review marked ${st}`)
                        }
                        className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${
                          rv.status === st
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-sm text-slate-700">{rv.comment}</p>
              </article>
            ))}

          {tab === 'payments' &&
            items.map((pm) => (
              <article
                key={pm.id}
                className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <h2 className="font-bold text-slate-900">
                    Order #{pm.orderNumber} · {money(pm.amount)}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {pm.provider} · {new Date(pm.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusPill value={pm.status} />
                  {isAdmin && pm.status === 'captured' && (
                    <button
                      type="button"
                      onClick={() => {
                        const reason = window.prompt('Refund reason:', 'Admin initiated refund');
                        if (reason) {
                          act(() => api.refundPayment(pm.id, { reason }), 'Refund processed');
                        }
                      }}
                      className="rounded-full bg-amber-100 px-4 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-200"
                    >
                      Issue Refund
                    </button>
                  )}
                </div>
              </article>
            ))}

          {tab === 'audit-logs' &&
            items.map((log) => (
              <article
                key={log.id}
                className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800">
                    {log.action}
                  </span>
                  <span className="text-xs text-slate-400">
                    {new Date(log.createdAt || log.created_at).toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-2">
                  Actor: {log.actorEmail || log.actor_email || log.actorRole || log.actor_role} ·
                  Entity: {log.entityType || log.entity_type} ({log.entityId || log.entity_id})
                </p>
              </article>
            ))}

          {tab !== 'dashboard' && tab !== 'reports/sales' && (
            <div className="flex items-center gap-3">
              {page > 1 && (
                <button
                  type="button"
                  onClick={() => setPage(page - 1)}
                  className="rounded-full border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Previous
                </button>
              )}
              {page < state.pagination?.totalPages && (
                <button
                  type="button"
                  onClick={() => setPage(page + 1)}
                  className="rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-600"
                >
                  Next
                </button>
              )}
            </div>
          )}
        </fieldset>
      </RequestState>

      <AdminOrderDetailModal orderId={detailOrderId} onClose={() => setDetailOrderId(null)} />
      <AdminCustomerDetailModal
        customerId={detailCustomerId}
        onClose={() => setDetailCustomerId(null)}
      />
      <AdminProductMediaModal
        productId={mediaProduct?.id}
        productName={mediaProduct?.name}
        onClose={() => setMediaProduct(null)}
        onChanged={() => {
          state.retry();
          catalog.state.retry();
        }}
      />
    </div>
  );
}

function DashboardView({ data, salesData }) {
  const kpis = data.kpis || {};
  const totalOrders = Math.max(kpis.totalOrders || 0, 1);
  const completedOrders = Math.max(0, (kpis.totalOrders || 0) - (kpis.openOrders || 0));

  const kpiCards = [
    {
      label: 'Paid Revenue',
      value: money(kpis.paidRevenue || 0),
      icon: IndianRupee,
      ringValue: completedOrders,
      ringMax: totalOrders,
      color: '#2563eb',
      bg: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Total Orders',
      value: kpis.totalOrders ?? 0,
      icon: ShoppingBag,
      ringValue: completedOrders,
      ringMax: totalOrders,
      color: '#10b981',
      bg: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Open Orders',
      value: kpis.openOrders ?? 0,
      icon: ClipboardList,
      ringValue: kpis.openOrders ?? 0,
      ringMax: totalOrders,
      color: '#f59e0b',
      bg: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Active Customers',
      value: kpis.activeCustomers ?? 0,
      icon: Users,
      ringValue: kpis.activeCustomers ?? 0,
      ringMax: Math.max(kpis.activeCustomers || 1, 10),
      color: '#8b5cf6',
      bg: 'bg-violet-50 text-violet-600',
    },
    {
      label: 'Active Products',
      value: kpis.activeProducts ?? 0,
      icon: Package,
      ringValue: Math.max(0, (kpis.activeProducts || 0) - (kpis.lowStockItems || 0)),
      ringMax: Math.max(kpis.activeProducts || 1, 1),
      color: '#06b6d4',
      bg: 'bg-cyan-50 text-cyan-600',
    },
    {
      label: 'Low Stock Alerts',
      value: kpis.lowStockItems ?? 0,
      icon: AlertTriangle,
      ringValue: kpis.lowStockItems ?? 0,
      ringMax: Math.max(kpis.activeProducts || 1, 1),
      color: '#ef4444',
      bg: 'bg-rose-50 text-rose-600',
    },
  ];

  const statusDonut = (data.ordersByStatus || []).map((row) => ({
    label: row.status,
    value: Number(row.count),
  }));

  const salesPoints = (salesData?.timeline || []).map((pt) => {
    const dt = new Date(pt.period);
    return {
      label: dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      shortLabel: dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      value: Number(pt.grossSales || 0),
      count: Number(pt.orderCount || 0),
    };
  });

  const topProductBars = (data.topProducts || []).map((tp) => ({
    label: tp.productName,
    value: Number(tp.unitsSold || 0),
    rightText: `${tp.unitsSold} sold · ${money(tp.grossRevenue)}`,
  }));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <article
              key={card.label}
              className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm flex items-center justify-between gap-4 hover:shadow-md transition"
            >
              <div className="flex items-center gap-3.5">
                <div className={`flex h-12 w-12 items-center justify-center rounded-full ${card.bg}`}>
                  <Icon size={22} />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">{card.label}</p>
                  <h2 className="mt-0.5 text-2xl font-extrabold text-slate-900">{card.value}</h2>
                </div>
              </div>
              <RadialRing value={card.ringValue} max={card.ringMax} color={card.color} />
            </article>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr] min-w-0">
        <TrendAreaBarChart
          title="Sales Performance"
          subtitle="Daily gross sales & order volume"
          points={salesPoints}
          metricLabel="orders"
        />

        <DonutChart
          title="Orders by Status"
          subtitle="Live distribution across order states"
          items={statusDonut}
          centerLabel="Orders"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2 min-w-0">
        <HorizontalBarList
          title="Top Selling Products"
          subtitle="Units sold & gross revenue"
          items={topProductBars}
        />

        <div className="min-w-0 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">Recent Orders</h3>
            <p className="text-xs text-slate-500 mt-0.5">Latest customer purchases</p>
          </div>
          {!data.recentOrders?.length ? (
            <div className="flex h-44 items-center justify-center rounded-2xl bg-slate-50 text-sm text-slate-400">
              No recent orders
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.recentOrders.slice(0, 6).map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between rounded-2xl bg-slate-50/80 px-4 py-3 text-sm"
                >
                  <div className="min-w-0 pr-3">
                    <p className="font-bold text-slate-900 truncate">
                      #{o.orderNumber} · {o.customerName || o.customerEmail || 'Guest'}
                    </p>
                    <p className="text-xs text-slate-500">{money(o.total ?? o.totalAmount)}</p>
                  </div>
                  <StatusPill value={o.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ReportsView({ data, reportType }) {
  const points = (data.timeline || []).map((r) => {
    const dt = new Date(r.period);
    return {
      label: dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      shortLabel: dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      value: Number(r.grossSales ?? r.captured ?? 0),
      count: Number(r.orderCount ?? r.successfulPayments ?? 0),
    };
  });

  const categoryDonut = (data.byCategory || []).map((c) => ({
    label: c.categoryName || 'Uncategorized',
    value: Number(c.revenue || 0),
  }));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {Object.entries(data.summary || {})
          .filter(([k]) => !k.endsWith('Paise'))
          .map(([k, v]) => (
            <article className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm capitalize" key={k}>
              <p className="text-xs font-medium text-slate-500">{k.replace(/[A-Z]/g, ' $&')}</p>
              <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
                {/revenue|captured|refunded|sales|discount/i.test(k) ? money(v) : v}
              </h2>
            </article>
          ))}
      </div>

      <TrendAreaBarChart
        title={reportType === 'sales' ? 'Sales Timeline' : 'Revenue Timeline'}
        subtitle="Hover any point to inspect period totals"
        points={points}
        metricLabel={reportType === 'sales' ? 'orders' : 'payments'}
      />

      {categoryDonut.length > 0 && (
        <DonutChart
          title="Revenue by Category"
          subtitle="Category contribution to gross sales"
          items={categoryDonut}
          valueFormatter={(v) => money(v)}
          centerLabel="Gross"
        />
      )}
    </div>
  );
}
