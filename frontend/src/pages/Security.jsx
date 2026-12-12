import { useLocation, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { Eye, EyeOff, Info, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import PageHeader from '../components/ui/PageHeader';
import useAuth from '../hooks/useAuth';
import useTask from '../hooks/useTask';
import useRemote from '../hooks/useRemote';
import { apiRequest, endSession } from '../services/api';
export default function Security() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [token] = useState(() => new URLSearchParams(search).get('token'));
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  useEffect(() => {
    if (token) window.history.replaceState(window.history.state, '', pathname);
  }, [token, pathname]);
  const methods = useRemote('/payments/methods');
  const { busy, run } = useTask();
  const mail = ['/forgot-password', '/resend-verification'].includes(pathname);
  const password = ['/change-password', '/reset-password'].includes(pathname);
  function submit(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    if (token) body.token = token;
    run(async () => {
      await apiRequest('/auth' + pathname, { method: 'POST', body });
      toast.success(mail ? 'Request received. Check your inbox if eligible.' : 'Account updated');
      if (pathname === '/reset-password') endSession();
      navigate(['/forgot-password', '/reset-password'].includes(pathname) ? '/login' : '/account', {
        replace: true,
      });
    });
  }
  const titleText = pathname.slice(1).replaceAll('-', ' ');
  return (
    <main className="shop-page max-w-xl">
      <PageHeader
        backTo={isAuthenticated ? '/account' : '/login'}
        backLabel={isAuthenticated ? 'Back to account' : 'Back to sign in'}
        title={<span className="capitalize">{titleText}</span>}
        subtitle="Manage your credentials and account verification safely."
      />
      <form onSubmit={submit} className="panel field">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 text-slate-900">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <ShieldCheck size={19} />
          </div>
          <span className="text-base font-bold capitalize">{titleText}</span>
        </div>
        {mail && !methods.data?.email && (
          <p
            role="status"
            className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-amber-900"
          >
            <Info size={16} className="shrink-0 mt-0.5 text-amber-700" />
            <span>Email delivery is unavailable. The store needs an SMTP configuration.</span>
          </p>
        )}
        {pathname === '/forgot-password' && (
          <label>
            Email
            <input name="email" type="email" required placeholder="you@example.com" />
          </label>
        )}
        {pathname === '/change-password' && (
          <label>
            Current password
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                name="currentPassword"
                autoComplete="current-password"
                required
                className="pr-10"
              />
              <button
                type="button"
                aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showCurrent ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>
        )}
        {!token && ['/reset-password', '/verify-email'].includes(pathname) && (
          <label>
            Code from email
            <input type="password" name="token" required />
          </label>
        )}
        {password && (
          <label>
            New password (8+ characters, uppercase, lowercase and number)
            <div className="relative">
              <input
                name="newPassword"
                autoComplete="new-password"
                required
                minLength={8}
                type={showNew ? 'text' : 'password'}
                className="pr-10"
              />
              <button
                type="button"
                aria-label={showNew ? 'Hide new password' : 'Show new password'}
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>
        )}
        <button className="action w-full" disabled={busy || (mail && !methods.data?.email)}>
          {mail ? 'Request email' : 'Confirm'}
        </button>
      </form>
    </main>
  );
}
