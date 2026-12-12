import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  MailCheck,
  ShieldAlert,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import StatusBadge from '../ui/StatusBadge';
import useAuth from '../../hooks/useAuth';
import { ecommerceApi, endSession } from '../../services/api';

export default function AccountSecurityPanel() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleDeactivate(event) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await ecommerceApi.auth.deactivate(password);
      endSession();
      await logout().catch(() => null);
      toast.success('Your account has been deactivated.');
      setModalOpen(false);
      navigate('/', { replace: true });
    } catch (error) {
      toast.error(error.message || 'Could not deactivate account');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Account Security & Alerts</h2>
            <p className="mt-1 text-sm text-slate-500">
              Manage password security, email verification, and alert channels.
            </p>
          </div>
          <StatusBadge
            status={user?.isEmailVerified ? 'active' : 'pending'}
            label={user?.isEmailVerified ? 'Email verified' : 'Verification pending'}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            to="/change-password"
            className="group flex items-start gap-3.5 rounded-2xl border border-slate-200 p-4 hover:border-blue-300 hover:bg-blue-50/40 transition-all"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <KeyRound size={19} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Change password</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Update your password regularly to keep your account protected.
              </p>
            </div>
          </Link>

          <Link
            to="/notifications"
            className="group flex items-start gap-3.5 rounded-2xl border border-slate-200 p-4 hover:border-blue-300 hover:bg-blue-50/40 transition-all"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              <Bell size={19} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Notifications & preferences</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Inspect order updates and configure email or in-app alerts.
              </p>
            </div>
          </Link>
        </div>

        {!user?.isEmailVerified ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
            <div className="flex items-center gap-2.5">
              <MailCheck size={18} className="text-amber-700 shrink-0" />
              <span>Verify your email address to secure account recovery and notifications.</span>
            </div>
            <Link
              to="/resend-verification"
              className="rounded-xl bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 transition-colors"
            >
              Send verification email
            </Link>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 text-sm text-emerald-900">
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            <span>Your primary email address ({user.email}) is verified.</span>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
            <ShieldAlert size={20} />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Deactivate account</h3>
            <p className="mt-0.5 text-xs text-slate-600">
              Temporarily disable your profile and revoke active sessions.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-600 hover:text-white transition-colors"
        >
          Deactivate account
        </button>
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="deactivate-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-rose-600">
                <AlertTriangle size={22} />
                <h3 id="deactivate-title" className="text-lg font-bold text-slate-900">
                  Confirm account deactivation
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-sm text-slate-600">
              Enter your current password to confirm deactivation. You will be signed out across all
              devices.
            </p>

            <form onSubmit={handleDeactivate} className="space-y-4">
              <label className="block text-sm font-semibold text-slate-700">
                Current password
                <div className="relative mt-1.5">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-3.5 pr-10 text-sm outline-none focus:border-rose-500"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {submitting ? 'Deactivating…' : 'Deactivate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
