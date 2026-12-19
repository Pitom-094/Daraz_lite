import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ShoppingBag, Package, Wallet, ShieldCheck, LogOut, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const linkClass = ({ isActive }) =>
    `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
      isActive ? 'bg-white/20 text-white' : 'text-white/90 hover:bg-white/10'
    }`;

  return (
    <header className="bg-daraz text-white shadow-md sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 font-bold text-xl tracking-tight">
          <ShoppingBag className="w-6 h-6" />
          <span>Daraz<span className="font-light opacity-90">Lite</span></span>
        </Link>

        {user && (
          <nav className="flex items-center gap-1 sm:gap-2">
            {user.role === 'ADMIN' ? (
              <NavLink to="/admin" className={linkClass}>
                <ShieldCheck className="w-4 h-4" />
                <span>Admin Panel</span>
              </NavLink>
            ) : (
              <>
                <NavLink to="/" end className={linkClass}>
                  <span>Home</span>
                </NavLink>
                <NavLink to="/products" className={linkClass}>
                  <ShoppingBag className="w-4 h-4" />
                  <span>Products</span>
                </NavLink>
                <NavLink to="/orders" className={linkClass}>
                  <Package className="w-4 h-4" />
                  <span>My Orders</span>
                </NavLink>
                <NavLink to="/account" className={linkClass}>
                  <Wallet className="w-4 h-4" />
                  <span>Balance</span>
                </NavLink>
              </>
            )}
          </nav>
        )}

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <div className="hidden sm:flex items-center gap-1.5 text-sm bg-black/15 px-3 py-1 rounded-full">
                <User className="w-3.5 h-3.5" />
                <span>{user.name}</span>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1 text-sm bg-white text-daraz font-semibold px-3 py-1.5 rounded-lg hover:bg-orange-50 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login" className="text-sm font-medium px-3 py-1.5 rounded-lg hover:bg-white/10">
                Login
              </Link>
              <Link
                to="/register"
                className="text-sm font-semibold bg-white text-daraz px-3 py-1.5 rounded-lg hover:bg-orange-50"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
