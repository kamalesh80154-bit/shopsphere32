import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { UserPlus, Eye, EyeOff } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import useAuth from '../hooks/useAuth';

const inputClass =
  'mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-600';

function RegisterPage() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function handleChange(event) {
    setForm((previous) => ({
      ...previous,
      [event.target.name]: event.target.value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!/^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9]).{8,128}$/.test(form.password)) {
      toast.error(
        'Password must contain uppercase, lowercase and a number, with at least 8 characters.',
      );
      return;
    }

    if (form.password !== form.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    const payload = {
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      password: form.password,
    };

    if (form.phone.trim()) {
      payload.phone = form.phone.trim();
    }

    setSubmitting(true);

    try {
      await register(payload);
      toast.success('Account created successfully!');
      navigate('/account', { replace: true });
    } catch (error) {
      toast.error(error.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  }

  if (isAuthenticated) {
    return <Navigate to="/account" replace />;
  }

  return (
    <section className="bg-slate-50 px-4 py-14">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 shadow-xl"
      >
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white">
          <UserPlus size={30} />
        </div>

        <h1 className="text-center text-3xl font-bold">Create your account</h1>

        <p className="mt-2 text-center text-slate-500">
          Start your shopping journey with ShopSphere
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          <label className="block text-sm font-semibold">
            Full name
            <input
              name="fullName"
              autoComplete="name"
              value={form.fullName}
              onChange={handleChange}
              required
              minLength={2}
              maxLength={120}
              placeholder="Enter your full name"
              className={inputClass}
            />
          </label>

          <label className="block text-sm font-semibold">
            Email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={handleChange}
              required
              placeholder="Enter your email"
              className={inputClass}
            />
          </label>

          <label className="block text-sm font-semibold">
            Phone number (optional)
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              value={form.phone}
              onChange={handleChange}
              minLength={7}
              maxLength={20}
              placeholder="+91 XXXXX XXXXX"
              className={inputClass}
            />
          </label>

          <div>
            <label htmlFor="register-password" className="text-sm font-semibold">
              Password
            </label>

            <div className="relative">
              <input
                id="register-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.password}
                onChange={handleChange}
                required
                minLength={8}
                maxLength={128}
                placeholder="Create a strong password"
                className={`${inputClass} pr-12`}
              />

              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-5 text-slate-500"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>

            <p className="mt-2 text-xs text-slate-500">
              At least 8 characters, including uppercase, lowercase and a number.
            </p>
          </div>

          <label className="block text-sm font-semibold">
            Confirm password
            <input
              name="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={handleChange}
              required
              placeholder="Re-enter your password"
              className={inputClass}
            />
          </label>

          <button
            disabled={submitting}
            className="mt-3 w-full rounded-xl bg-blue-600 py-4 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          Already have an account?{' '}
          <Link to="/login">
            <span className="font-semibold text-blue-600">Sign in</span>
          </Link>
        </p>
      </motion.div>
    </section>
  );
}

export default RegisterPage;
