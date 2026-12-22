import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Package,
  Wallet,
  ShieldCheck,
  Store,
  Truck,
  LogOut,
  User,
  Search,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const [query, setQuery] = useState('');
  const [scrollPct, setScrollPct] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      setScrollPct(max > 0 ? Math.min(100, (h.scrollTop / max) * 100) : 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function handleLogout() {
    logout();
    navigate('/login');
  }

  function handleSearch(e) {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/?q=${encodeURIComponent(q)}` : '/');
  }

  const linkClass = ({ isActive }) =>
    `flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium transition-all ${
      isActive
        ? 'bg-slate-900 text-white shadow-sm'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-40">
      {/* Sleek dark utility bar */}
      <div className="bg-slate-950 text-slate-300 text-[11px] py-1.5 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <span className="flex items-center gap-2 font-medium tracking-wide">
            <span className="inline-flex items-center gap-1 text-amber-400">
              <Sparkles className="w-3 h-3" />
              Express Delivery
            </span>
            <span className="text-slate-600">•</span>
            <span className="hidden sm:inline">Instant TrustBank, bKash, Nagad &amp; Rocket Checkout</span>
          </span>
          <div className="flex items-center gap-4">
            <a
              href="http://localhost:4001"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-white transition"
            >
              TrustBank <ExternalLink className="w-3 h-3 opacity-60" />
            </a>
            <a
              href="http://localhost:4002"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-white transition"
            >
              Prime Supplier <ExternalLink className="w-3 h-3 opacity-60" />
            </a>
          </div>
        </div>
      </div>

      {/* Main frosted glass navbar */}
      <div className="relative bg-white/90 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_2px_16px_-6px_rgba(15,23,42,0.08)]">
        {/* Top scroll progress bar */}
        <div
          className="absolute bottom-0 left-0 h-[2.5px] bg-gradient-to-r from-[#f85606] via-amber-400 to-emerald-500 transition-[width] duration-100 ease-out"
          style={{ width: `${scrollPct}%` }}
        />
        <div className="max-w-7xl mx-auto px-4 h-[68px] flex items-center justify-between gap-4">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#f85606] to-[#ff8c3b] text-white flex items-center justify-center shadow-md shadow-orange-500/25 group-hover:scale-105 transition-transform">
              <ShoppingBag className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <div className="leading-none">
              <div className="font-extrabold text-xl tracking-tight text-slate-900">
                Daraz<span className="text-daraz">Lite</span>
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 mt-0.5">
                Electronics
              </div>
            </div>
          </Link>

          {/* Elevated pill search bar */}
          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-lg mx-2">
            <div className="relative w-full group">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 group-focus-within:text-daraz transition-colors" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search smartphones, earbuds, smartwatches..."
                className="w-full bg-slate-100/90 hover:bg-slate-100 focus:bg-white text-slate-900 placeholder:text-slate-400 text-sm pl-11 pr-20 py-2.5 rounded-full border border-transparent focus:border-daraz/40 focus:ring-4 focus:ring-daraz/10 focus:outline-none transition-all"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1.5 bottom-1.5 px-4 rounded-full bg-daraz hover:bg-daraz-dark text-white text-xs font-semibold transition cursor-pointer shadow-sm"
              >
                Search
              </button>
            </div>
          </form>

          {/* Navigation + Auth */}
          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <nav className="hidden lg:flex items-center gap-1 mr-1">
                {user.role === 'ADMIN' ? (
                  <NavLink to="/admin" className={linkClass}>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Admin</span>
                  </NavLink>
                ) : user.role === 'SELLER' ? (
                  <NavLink to="/seller" className={linkClass}>
                    <Store className="w-4 h-4" />
                    <span>Seller Center</span>
                  </NavLink>
                ) : user.role === 'DELIVERY' ? (
                  <NavLink to="/delivery" className={linkClass}>
                    <Truck className="w-4 h-4" />
                    <span>Delivery Hub</span>
                  </NavLink>
                ) : (
                  <>
                    <NavLink to="/" end className={linkClass}>
                      <span>Home</span>
                    </NavLink>
                    <NavLink to="/products" className={linkClass}>
                      <ShoppingBag className="w-4 h-4" />
                      <span>Shop</span>
                    </NavLink>
                    <NavLink to="/orders" className={linkClass}>
                      <Package className="w-4 h-4" />
                      <span>Orders</span>
                    </NavLink>
                    <NavLink to="/account" className={linkClass}>
                      <Wallet className="w-4 h-4" />
                      <span>Wallet</span>
                    </NavLink>
                  </>
                )}
              </nav>
            )}

            {user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-slate-700 bg-slate-100 px-3 py-1.5 rounded-full">
                  <div className="w-5 h-5 rounded-full bg-gradient-to-br from-daraz to-amber-500 text-white flex items-center justify-center">
                    <User className="w-3 h-3" />
                  </div>
                  <span className="max-w-[110px] truncate">{user.name}</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 text-xs sm:text-sm text-slate-600 hover:text-red-600 hover:bg-red-50 font-semibold px-3 py-1.5 rounded-xl transition cursor-pointer"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="text-sm font-semibold text-slate-700 hover:text-slate-900 px-4 py-2 rounded-full hover:bg-slate-100 transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="btn-sheen text-sm font-semibold bg-gradient-to-r from-[#f85606] to-[#ff7b29] hover:from-[#d94602] hover:to-[#f85606] text-white px-5 py-2 rounded-full shadow-md shadow-orange-500/25 transition-all"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
