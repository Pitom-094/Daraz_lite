import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Package,
  Wallet,
  ShieldCheck,
  LogOut,
  User,
  Search,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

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
    `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
      isActive ? 'bg-white/20 text-white' : 'text-white/90 hover:bg-white/10'
    }`;

  return (
    <header className="sticky top-0 z-40 shadow-md">
      {/* Top Daraz promo strip */}
      <div className="bg-[#d94802] text-white/95 text-[11px] sm:text-xs py-1 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-medium">
            <Sparkles className="w-3.5 h-3.5 text-amber-200" />
            Save More on App · Instant TrustBank Pay · Verified Prime Supplier
          </span>
          <div className="hidden sm:flex items-center gap-4 text-white/85">
            <a href="http://localhost:4001" target="_blank" rel="noreferrer" className="hover:underline">
              TrustBank (:4001)
            </a>
            <a href="http://localhost:4002" target="_blank" rel="noreferrer" className="hover:underline">
              Supplier (:4002)
            </a>
          </div>
        </div>
      </div>

      {/* Main Daraz orange bar */}
      <div className="bg-daraz text-white">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 font-extrabold text-2xl tracking-tight shrink-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <span>
              Daraz<span className="font-light text-amber-100">Lite</span>
            </span>
          </Link>

          {/* Search bar */}
          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-xl">
            <div className="relative w-full flex">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search in Daraz Lite (Smartphone, Earbuds, Watch, Laptop...)"
                className="w-full bg-white text-slate-900 text-sm pl-4 pr-12 py-2.5 rounded-xl focus:outline-none shadow-inner"
              />
              <button
                type="submit"
                className="absolute right-1 top-1 bottom-1 px-3.5 rounded-lg bg-daraz-light text-daraz hover:bg-orange-100 transition cursor-pointer flex items-center justify-center"
                aria-label="Search"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Nav links */}
          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <nav className="hidden lg:flex items-center gap-1 mr-1">
                {user.role === 'ADMIN' ? (
                  <NavLink to="/admin" className={linkClass}>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Admin</span>
                  </NavLink>
                ) : (
                  <>
                    <NavLink to="/" end className={linkClass}>
                      <span>Home</span>
                    </NavLink>
                    <NavLink to="/products" className={linkClass}>
                      <ShoppingBag className="w-4 h-4" />
                      <span>Buy Now</span>
                    </NavLink>
                    <NavLink to="/orders" className={linkClass}>
                      <Package className="w-4 h-4" />
                      <span>Orders</span>
                    </NavLink>
                    <NavLink to="/account" className={linkClass}>
                      <Wallet className="w-4 h-4" />
                      <span>Balance</span>
                    </NavLink>
                  </>
                )}
              </nav>
            )}

            {user ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-1.5 text-xs font-medium bg-black/15 px-3 py-1.5 rounded-full">
                  <User className="w-3.5 h-3.5" />
                  <span>{user.name}</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1 text-xs sm:text-sm bg-white text-daraz font-semibold px-3 py-1.5 rounded-lg hover:bg-orange-50 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="text-sm font-medium px-3.5 py-1.5 rounded-lg hover:bg-white/10 transition"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="text-sm font-semibold bg-white text-daraz px-3.5 py-1.5 rounded-lg hover:bg-orange-50 transition shadow-sm"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
