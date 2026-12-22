import { useEffect, useState } from 'react';
import { Store, RefreshCw, TrendingUp, DollarSign, Package, ShoppingBag } from 'lucide-react';
import api, { getErrorMessage } from '../api';
import ProductVisual from '../components/ProductVisual';

export default function Seller() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/seller/overview');
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load seller dashboard'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const summary = data?.summary || { total_revenue: 0, total_profit: 0, total_units_sold: 0, total_orders: 0 };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Seller Center
            </h1>
            <p className="text-sm text-slate-500">Product catalog performance, revenue &amp; margin analytics.</p>
          </div>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-2 text-xs font-bold bg-white border border-slate-200 px-4 py-2.5 rounded-full hover:bg-slate-50 cursor-pointer shadow-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-2xl">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Revenue', val: `৳${Number(summary.total_revenue).toLocaleString()}`, Icon: DollarSign, color: 'text-indigo-600 bg-indigo-50' },
          { label: 'Gross Profit', val: `৳${Number(summary.total_profit).toLocaleString()}`, Icon: TrendingUp, color: 'text-emerald-600 bg-emerald-50' },
          { label: 'Units Sold', val: summary.total_units_sold, Icon: ShoppingBag, color: 'text-daraz bg-orange-50' },
          { label: 'Orders Received', val: summary.total_orders, Icon: Package, color: 'text-sky-600 bg-sky-50' },
        ].map(({ label, val, Icon, color }) => (
          <div key={label} className="bg-white rounded-2xl border border-slate-200/80 p-5 card-elevated">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</span>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${color}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-3">{val}</div>
          </div>
        ))}
      </div>

      {/* Product Performance Cards */}
      <div>
        <h2 className="text-lg font-extrabold text-slate-900 mb-4">Your 3 Active Listings</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(data?.products || []).map((p) => (
            <div key={p.id} className="bg-white rounded-3xl border border-slate-200/80 p-4 card-elevated">
              <ProductVisual sku={p.sku} className="h-40" badge="Active Listing" />
              <div className="mt-4">
                <div className="text-[11px] font-mono text-slate-400">{p.sku}</div>
                <h3 className="font-bold text-lg text-slate-900">{p.name}</h3>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="bg-slate-50 rounded-xl p-2">
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Price</div>
                    <div className="text-xs font-extrabold text-slate-900">৳{Number(p.price).toLocaleString()}</div>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-2">
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Sold</div>
                    <div className="text-xs font-extrabold text-indigo-700">{p.units_sold}</div>
                  </div>
                  <div className="bg-emerald-50 rounded-xl p-2">
                    <div className="text-[10px] text-emerald-600 uppercase font-bold">Profit</div>
                    <div className="text-xs font-extrabold text-emerald-700">৳{Number(p.profit).toLocaleString()}</div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Orders Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 card-elevated overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 font-extrabold text-slate-900">
          Recent Customer Orders
        </div>
        {(data?.orders || []).length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No orders yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Items</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-bold">#{o.id}</td>
                    <td className="px-5 py-3">{o.user_name}</td>
                    <td className="px-5 py-3 text-slate-600">
                      {(o.items || []).map((it) => `${it.name} ×${it.quantity}`).join(', ')}
                    </td>
                    <td className="px-5 py-3 font-bold">৳{Number(o.total_amount).toLocaleString()}</td>
                    <td className="px-5 py-3">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                        {o.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
