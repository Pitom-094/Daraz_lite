import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, ShoppingBag, ShieldCheck, Store, Truck, User } from 'lucide-react';
import api, { getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';

const ROLES = [
  {
    id: 'USER',
    label: 'Customer',
    Icon: User,
    desc: 'Shop products, pay via OTP & track orders.',
    demo: null,
    accent: 'from-slate-950 via-slate-900 to-[#7c2d12]',
  },
  {
    id: 'SELLER',
    label: 'Seller',
    Icon: Store,
    desc: 'Manage catalog pricing, sales & profit metrics.',
    demo: { email: 'seller@daraz.com', pass: 'seller123' },
    accent: 'from-slate-950 via-indigo-950 to-indigo-800',
  },
  {
    id: 'DELIVERY',
    label: 'Delivery',
    Icon: Truck,
    desc: 'View active dispatch queue & confirm deliveries.',
    demo: { email: 'delivery@daraz.com', pass: 'delivery123' },
    accent: 'from-slate-950 via-teal-950 to-emerald-800',
  },
  {
    id: 'ADMIN',
    label: 'Admin',
    Icon: ShieldCheck,
    desc: 'Monitor org balance, all orders & system profit.',
    demo: { email: 'admin@daraz.com', pass: 'admin123' },
    accent: 'from-slate-950 via-slate-900 to-amber-900',
  },
];

function routeForRole(user) {
  if (user.role === 'ADMIN') return '/admin';
  if (user.role === 'SELLER') return '/seller';
  if (user.role === 'DELIVERY') return '/delivery';
  if (!user.bankSetupDone) return '/bank-setup';
  return '/';
}

export default function Login() {
  const [selectedRole, setSelectedRole] = useState('USER');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { saveAuth } = useAuth();
  const navigate = useNavigate();

  const roleMeta = ROLES.find((r) => r.id === selectedRole) || ROLES[0];
  const RoleIcon = roleMeta.Icon;

  function pickRole(role) {
    setSelectedRole(role.id);
    setError('');
    if (role.demo) {
      setEmail(role.demo.email);
      setPassword(role.demo.pass);
    } else {
      setEmail('');
      setPassword('');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      saveAuth(data.token, data.user);
      navigate(routeForRole(data.user));
    } catch (err) {
      setError(getErrorMessage(err, 'Login failed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center p-4 sm:p-8 animate-fade-in-up">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 bg-white rounded-3xl shadow-xl shadow-slate-900/10 border border-slate-200/80 overflow-hidden">
        {/* Left Role-Adaptive Panel */}
        <div
          className={`hidden md:flex flex-col justify-between p-10 bg-gradient-to-br ${roleMeta.accent} text-white relative overflow-hidden transition-all duration-500`}
        >
          <div className="absolute -right-12 -bottom-12 w-60 h-60 rounded-full bg-white/10 blur-2xl" />
          <div className="relative z-10 flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#f85606] to-[#ff8c3b] flex items-center justify-center shadow-lg">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-xl tracking-tight">Daraz Lite</span>
          </div>

          <div key={roleMeta.id} className="relative z-10 space-y-4 animate-fade-in-up">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center">
              <RoleIcon className="w-6 h-6" />
            </div>
            <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
              {roleMeta.label} Portal
            </h2>
            <p className="text-sm text-white/80 leading-relaxed">{roleMeta.desc}</p>
          </div>

          <div className="relative z-10 text-[11px] text-white/75 space-y-1">
            {roleMeta.demo ? (
              <div>
                Demo pre-filled: <code className="text-white">{roleMeta.demo.email}</code> /{' '}
                <code className="text-white">{roleMeta.demo.pass}</code>
              </div>
            ) : (
              <div>Don&apos;t have a customer account? Register in 10 seconds.</div>
            )}
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Sign In</h1>
          <p className="text-sm text-slate-500 mt-1">Select your account layer to continue.</p>

          {/* 4-Layer Role Selector */}
          <div className="mt-5 grid grid-cols-4 gap-1.5 bg-slate-100 p-1 rounded-2xl">
            {ROLES.map((r) => {
              const Icon = r.Icon;
              const active = selectedRole === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => pickRole(r)}
                  className={`flex flex-col items-center gap-1 py-2 px-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-daraz' : ''}`} />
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
              className="btn-sheen w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-daraz text-white font-bold py-3 rounded-xl transition-all shadow-md disabled:opacity-60 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>{busy ? 'Signing in...' : `Sign In as ${roleMeta.label}`}</span>
            </button>
          </form>

          <p className="text-sm text-slate-500 text-center mt-6">
            New user, seller, or rider?{' '}
            <Link to="/register" className="text-daraz font-bold hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
