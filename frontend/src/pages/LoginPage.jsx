import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Mail, LockKeyhole, Eye, EyeOff, ShoppingBag, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import useAuth from '../hooks/useAuth';

function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const fromState = useLocation().state?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);

    try {
      const signedIn = await login({ email: email.trim(), password });
      toast.success('Welcome back to ShopSphere!');
      const target =
        fromState || (['admin', 'staff'].includes(signedIn?.role) ? '/admin' : '/account');
      navigate(target, { replace: true });
    } catch (error) {
      toast.error(error.message || 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  }

  if (isAuthenticated) {
    const target = fromState || (['admin', 'staff'].includes(user?.role) ? '/admin' : '/account');
    return <Navigate to={target} replace />;
  }

  return (
    <section className="min-h-[650px] bg-slate-50 px-4 py-16 flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl border border-slate-200"
      >
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white">
          <ShoppingBag size={30} />
        </div>

        <h1 className="text-center text-3xl font-bold">Welcome back</h1>

        <p className="mt-2 text-center text-slate-500">Sign in to your ShopSphere account</p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label htmlFor="email" className="text-sm font-semibold">
              Email or Username
            </label>

            <div className="relative mt-2">
              <Mail className="absolute left-4 top-4 text-slate-400" size={20} />

              <input
                id="email"
                type="text"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email or username"
                className="w-full rounded-xl border border-slate-200 py-3.5 pl-12 pr-4 outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="text-sm font-semibold">
              Password
            </label>

            <div className="relative mt-2">
              <LockKeyhole className="absolute left-4 top-4 text-slate-400" size={20} />

              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-slate-200 py-3.5 pl-12 pr-12 outline-none focus:border-blue-600"
              />

              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-4 text-slate-500"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          <button
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-4 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
            <ArrowRight size={18} />
          </button>
        </form>
        <Link className="quiet block" to="/forgot-password">
          Forgot password?
        </Link>

        <p className="mt-6 text-center text-sm text-slate-500">
          Don't have an account?{' '}
          <Link to="/register">
            <span className="font-semibold text-blue-600">Create account</span>
          </Link>
        </p>
      </motion.div>
    </section>
  );
}

export default LoginPage;
