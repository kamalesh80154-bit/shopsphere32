import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserRound, Mail, Phone, ShoppingBag, Heart, LogOut, Package, MapPin, Bell } from 'lucide-react';
import { toast } from 'sonner';
import AccountSecurityPanel from '../components/account/AccountSecurityPanel';
import useAuth from '../hooks/useAuth';

function AccountPage() {
  const { user, logout, updateProfile } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);

    try {
      await updateProfile({
        fullName: fullName.trim(),
        phone: phone.trim() || null,
      });

      toast.success('Profile updated successfully');
    } catch (error) {
      toast.error(error.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);

    try {
      await logout();
      toast.success('Signed out successfully');
      navigate('/login', { replace: true });
    } catch (error) {
      toast.error(error.message || 'Logout failed');
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <section className="min-h-[600px] bg-slate-50 px-4 py-12">
      <div className="mx-auto max-w-6xl">
        <div className="rounded-3xl bg-gradient-to-r from-blue-950 to-blue-600 p-8 text-white">
          <div className="flex flex-wrap items-center gap-5">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white/20">
              <UserRound size={38} />
            </div>

            <div>
              <p className="text-blue-200">My Account</p>
              <h1 className="mt-1 text-3xl font-bold">Welcome, {user?.fullName || 'Shopper'}!</h1>
              <p className="mt-2 text-blue-100">{user?.email}</p>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[280px_1fr]">
          <aside className="h-fit space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-3 rounded-xl bg-blue-50 p-4 font-semibold text-blue-600">
              <UserRound size={20} />
              My Profile
            </div>

            <Link to="/cart" className="flex items-center gap-3 rounded-xl p-4 hover:bg-slate-50">
              <ShoppingBag size={20} />
              Shopping Cart
            </Link>

            <Link
              to="/wishlist"
              className="flex items-center gap-3 rounded-xl p-4 hover:bg-slate-50"
            >
              <Heart size={20} />
              My Wishlist
            </Link>

            <button
              onClick={() => navigate('/orders')}
              className="flex w-full items-center gap-3 rounded-xl p-4 text-left hover:bg-slate-50"
            >
              <Package size={20} />
              My Orders
            </button>

            <button
              onClick={() => navigate('/addresses')}
              className="flex w-full items-center gap-3 rounded-xl p-4 text-left hover:bg-slate-50"
            >
              <MapPin size={20} />
              Saved Addresses
            </button>

            <button
              onClick={() => navigate('/notifications')}
              className="flex w-full items-center gap-3 rounded-xl p-4 text-left hover:bg-slate-50"
            >
              <Bell size={20} />
              Notifications
            </button>

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex w-full items-center gap-3 rounded-xl p-4 text-red-600 hover:bg-red-50 disabled:opacity-50"
            >
              <LogOut size={20} />
              {loggingOut ? 'Signing out...' : 'Sign Out'}
            </button>
            <div className="grid px-4">
              <Link className="quiet" to="/change-password">
                Change password
              </Link>
              {!user?.isEmailVerified && (
                <Link className="quiet" to="/resend-verification">
                  Verify email
                </Link>
              )}
              {['admin', 'staff'].includes(user?.role) && (
                <Link className="quiet" to="/admin">
                  Store management
                </Link>
              )}
            </div>
          </aside>

          <div className="rounded-2xl border border-slate-200 bg-white p-8">
            <h2 className="text-2xl font-bold">Personal Information</h2>

            <p className="mt-2 text-slate-500">Manage your account details.</p>

            <form onSubmit={handleSave} className="mt-8 space-y-6">
              <label className="block">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <UserRound size={18} />
                  Full name
                </span>

                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={120}
                  className="mt-2 w-full rounded-xl border border-slate-200 p-4 outline-none focus:border-blue-600"
                />
              </label>

              <label className="block">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <Mail size={18} />
                  Email address
                </span>

                <input
                  value={user?.email || ''}
                  disabled
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-500"
                />
              </label>

              <label className="block">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <Phone size={18} />
                  Phone number
                </span>

                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  minLength={7}
                  maxLength={20}
                  placeholder="Add your phone number"
                  className="mt-2 w-full rounded-xl border border-slate-200 p-4 outline-none focus:border-blue-600"
                />
              </label>

              <button
                disabled={saving}
                className="rounded-xl bg-blue-600 px-8 py-3.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </form>

            <AccountSecurityPanel />
          </div>
        </div>
      </div>
    </section>
  );
}

export default AccountPage;
