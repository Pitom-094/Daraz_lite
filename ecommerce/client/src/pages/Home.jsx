import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Wallet, ShoppingBag, PackageCheck, RefreshCw } from 'lucide-react';
import api, { getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import ProductVisual from '../components/ProductVisual';

export default function Home() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [balance, setBalance] = useState(null);
  const [balError, setBalError] = useState('');
  const [loadingBal, setLoadingBal] = useState(true);

  async function loadBalance() {
    setLoadingBal(true);
    setBalError('');
    try {
      const { data } = await api.get('/balance');
      setBalance(data);
    } catch (err) {
      setBalError(getErrorMessage(err));
    } finally {
      setLoadingBal(false);
    }
  }

  useEffect(() => {
    api.get('/products').then((r) => setProducts(r.data.products)).catch(() => {});
    loadBalance();
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      {/* Hero Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-daraz to-amber-500 text-white p-8 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="space-y-3 max-w-xl">
          <span className="inline-block text-xs font-semibold uppercase tracking-wider bg-black/20 px-3 py-1 rounded-full">
            Welcome, {user?.name}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold leading-tight">
            Shop Electronics with Instant Bank &amp; Supplier Sync
          </h1>
          <p className="text-white/90 text-sm sm:text-base">
            Pick any quantity of our 3 flagship products. Payments settle via the Bank API and
            orders are fulfilled automatically by our Supplier.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              to="/products"
              className="inline-flex items-center gap-2 bg-white text-daraz font-semibold px-5 py-2.5 rounded-xl hover:bg-orange-50 transition"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Browse Products</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/orders"
              className="inline-flex items-center gap-2 bg-black/20 text-white font-medium px-5 py-2.5 rounded-xl hover:bg-black/30 transition"
            >
              <PackageCheck className="w-4 h-4" />
              <span>Track Orders</span>
            </Link>
          </div>
        </div>

        {/* Live Balance Card */}
        <div className="bg-white/15 backdrop-blur-sm border border-white/25 rounded-2xl p-5 min-w-[260px]">
          <div className="flex items-center justify-between text-sm text-white/85">
            <span className="flex items-center gap-1.5 font-medium">
              <Wallet className="w-4 h-4" />
              Bank Balance
            </span>
            <button
              onClick={loadBalance}
              title="Refresh balance"
              className="p-1 rounded-lg hover:bg-white/15 transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loadingBal ? 'animate-spin' : ''}`} />
            </button>
          </div>
          {balance ? (
            <>
              <div className="text-3xl font-bold mt-2">
                ৳{Number(balance.balance).toLocaleString()}
              </div>
              <div className="text-xs text-white/80 mt-1">
                Account #{balance.account_no} · {balance.holder_name}
              </div>
            </>
          ) : (
            <div className="text-sm mt-3 text-white/90">
              {loadingBal ? 'Checking bank...' : balError || 'Unavailable'}
            </div>
          )}
        </div>
      </section>

      {/* Featured 3 Products */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-slate-900">Featured Products</h2>
          <Link to="/products" className="text-sm font-semibold text-daraz hover:underline flex items-center gap-1">
            Buy now <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {products.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition flex flex-col"
            >
              <ProductVisual sku={p.sku} />
              <div className="mt-4 flex-1">
                <h3 className="font-bold text-lg text-slate-900">{p.name}</h3>
                <p className="text-sm text-slate-500 mt-1 line-clamp-2">{p.description}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xl font-bold text-daraz">
                  ৳{Number(p.price).toLocaleString()}
                </span>
                <Link
                  to="/products"
                  className="text-sm font-semibold bg-daraz-light text-daraz px-3.5 py-1.5 rounded-lg hover:bg-daraz hover:text-white transition"
                >
                  Select
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
