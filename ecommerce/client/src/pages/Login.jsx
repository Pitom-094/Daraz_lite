import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, ShoppingBag, ShieldCheck, Landmark, Truck } from 'lucide-react';
import api, { getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { saveAuth } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      saveAuth(data.token, data.user);
      if (data.user.role === 'ADMIN') navigate('/admin');
      else if (!data.user.bankSetupDone) navigate('/bank-setup');
      else navigate('/');
    } catch (err) {
      setError(getErrorMessage(err, 'Login failed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center p-4 sm:p-8 animate-fade-in-up">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 bg-white rounded-3xl shadow-xl shadow-slate-900/10 border border-slate-200/80 overflow-hidden">
        {/* Left Visual Panel */}
        <div className="hidden md:flex flex-col justify-between p-10 bg-gradient-to-br from-slate-950 via-slate-900 to-[#7c2d12] text-white relative overflow-hidden">
          <div className="absolute -right-12 -bottom-12 w-60 h-60 rounded-full bg-daraz/30 blur-2xl" />
          <div className="relative z-10 flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#f85606] to-[#ff8c3b] flex items-center justify-center shadow-lg">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-xl tracking-tight">Daraz Lite</span>
          </div>

          <div className="relative z-10 space-y-4">
            <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
              Shop smarter with real-time banking.
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Every purchase settles atomically via TrustBank API and dispatches automatically
              through Prime Supplier Co.
            </p>
            <div className="pt-2 space-y-2.5 text-xs text-slate-200">
              <div className="flex items-center gap-2.5">
                <Landmark className="w-4 h-4 text-amber-400" />
                <span>bKash, Nagad, Rocket &amp; TrustBank OTP</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Truck className="w-4 h-4 text-emerald-400" />
                <span>Instant live order fulfillment tracking</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-sky-400" />
                <span>Idempotent single-use payment vouchers</span>
              </div>
            </div>
          </div>

          <div className="relative z-10 text-[11px] text-slate-400">
            Admin demo: <code className="text-slate-200">admin@daraz.com</code> /{' '}
            <code className="text-slate-200">admin123</code>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Welcome back</h1>
          <p className="text-sm text-slate-500 mt-1">Sign in to your account to continue.</p>

          {error && (
            <div className="mt-5 bg-red-50 border border-red-200 text-red-700 text-xs font-medium px-4 py-3 rounded-xl">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-4 focus:ring-daraz/10 focus:border-daraz transition text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-4 focus:ring-daraz/10 focus:border-daraz transition text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-daraz text-white font-bold py-3 rounded-xl transition-all shadow-md disabled:opacity-60 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>{busy ? 'Signing in...' : 'Sign In'}</span>
            </button>
          </form>

          <p className="text-sm text-slate-500 text-center mt-6">
            New to Daraz Lite?{' '}
            <Link to="/register" className="text-daraz font-bold hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
