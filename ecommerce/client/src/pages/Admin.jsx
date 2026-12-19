import { useEffect, useState } from 'react';
import { ShieldCheck, RefreshCw, Landmark } from 'lucide-react';
import api, { getErrorMessage } from '../api';

export default function Admin() {
  const [balance, setBalance] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [balRes, ordRes] = await Promise.all([
        api.get('/admin/balance'),
        api.get('/admin/orders'),
      ]);
      setBalance(balRes.data);
      setOrders(ordRes.data.orders);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load admin data'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-daraz" />
          <h1 className="text-2xl font-bold text-slate-900">E-commerce Organisation Admin</h1>
        </div>
        <button
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 text-sm font-medium bg-white border border-slate-200 px-3.5 py-2 rounded-lg hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2.5 rounded-lg">
          {error}
        </div>
      )}

      {balance && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-daraz-light text-daraz flex items-center justify-center">
              <Landmark className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs text-slate-500">
                Organisation Bank Account #{balance.account_no} ({balance.holder_name})
              </div>
              <div className="text-3xl font-bold text-slate-900 mt-0.5">
                ৳{Number(balance.balance).toLocaleString()}
              </div>
            </div>
          </div>
          <div className="text-sm text-slate-500">
            Total Orders: <strong className="text-slate-900">{orders.length}</strong>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 font-bold text-slate-900">
          All Customer Orders
        </div>
        {orders.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No orders placed yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Items</th>
                  <th className="px-5 py-3">User Paid</th>
                  <th className="px-5 py-3">Supplier Cost</th>
                  <th className="px-5 py-3">Profit</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-semibold">#{o.id}</td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{o.user_name}</div>
                      <div className="text-xs text-slate-500">{o.user_email}</div>
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      {o.items.map((it) => `${it.name} ×${it.quantity}`).join(', ')}
                    </td>
                    <td className="px-5 py-3 font-semibold">
                      ৳{Number(o.total_amount).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      ৳{Number(o.supplier_amount).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 font-semibold text-emerald-700">
                      ৳{(o.total_amount - o.supplier_amount).toLocaleString()}
                    </td>
                    <td className="px-5 py-3">
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-800">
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
