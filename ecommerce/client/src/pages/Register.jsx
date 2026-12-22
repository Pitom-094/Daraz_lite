import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, ShoppingBag, CheckCircle2, User, Store, Truck } from 'lucide-react';
import api, { getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';

const SIGNUP_ROLES = [
  { id: 'USER', label: 'Customer', Icon: User },
  { id: 'SELLER', label: 'Seller', Icon: Store },
  { id: 'DELIVERY', label: 'Delivery Man', Icon: Truck },
];

export default function Register() {
  const [role, setRole] = useState('USER');
  const [name, setName] = useState('');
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
      const { data } = await api.post('/auth/register', { name, email, password, role });
      saveAuth(data.token, data.user);
      if (data.user.role === 'SELLER') navigate('/seller');
      else if (data.user.role === 'DELIVERY') navigate('/delivery');
      else navigate('/bank-setup');
    } catch (err) {
      setError(getErrorMessage(err, 'Registration failed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center p-4 sm:p-8 animate-fade-in-up">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 bg-white rounded-3xl shadow-xl shadow-slate-900/10 border border-slate-200/80 overflow-hidden">
        <div className="hidden md:flex flex-col justify-between p-10 bg-gradient-to-br from-[#f85606] via-[#d94602] to-slate-950 text-white relative overflow-hidden">
          <div className="absolute -left-10 -bottom-10 w-56 h-56 rounded-full bg-amber-400/20 blur-2xl" />
          <div className="relative z-10 flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-xl tracking-tight">Daraz Lite</span>
          </div>

          <div className="relative z-10 space-y-4">
            <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
              Join the multi-role marketplace.
            </h2>
            <p className="text-sm text-white/85 leading-relaxed">
              Sign up as a Customer to shop, a Seller to track revenue &amp; margins, or a Delivery
              Man to fulfill live orders.
            </p>
            <ul className="space-y-2.5 text-xs text-white/90 pt-2">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
                Instant TrustBank account setup
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
                Role-based dashboards &amp; JWT security
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
                Real-time supplier &amp; delivery sync
              </li>
            </ul>
          </div>

          <div className="relative z-10 text-[11px] text-white/70">
            Free instant signup · No hidden fees
          </div>
        </div>

        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Create account</h1>
          <p className="text-sm text-slate-500 mt-1">Choose your role to get started.</p>

          <div className="mt-5 grid grid-cols-3 gap-2 bg-slate-100 p-1 rounded-2xl">
            {SIGNUP_ROLES.map((r) => {
              const Icon = r.Icon;
              const active = role === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRole(r.id)}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-daraz' : ''}`} />
                  <span>{r.label}</span>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="mt-4 bg-red-50 border border-red-200 text-red-700 text-xs font-medium px-4 py-3 rounded-xl">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Rahim Uddin"
                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-4 focus:ring-daraz/10 focus:border-daraz transition text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rahim@example.com"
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
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 4 characters"
                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-4 focus:ring-daraz/10 focus:border-daraz transition text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="btn-sheen w-full flex items-center justify-center gap-2 bg-gradient-to-r from-[#f85606] to-[#ff7b29] hover:from-[#d94602] hover:to-[#f85606] text-white font-bold py-3 rounded-xl transition-all shadow-md shadow-orange-500/20 disabled:opacity-60 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{busy ? 'Creating account...' : 'Create Account'}</span>
            </button>
          </form>

          <p className="text-sm text-slate-500 text-center mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-daraz font-bold hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
