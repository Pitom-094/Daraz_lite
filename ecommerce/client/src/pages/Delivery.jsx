import { useEffect, useState } from 'react';
import { Truck, RefreshCw, CheckCircle2, Clock, Package } from 'lucide-react';
import api, { getErrorMessage } from '../api';

export default function Delivery() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  async function load(silent = false) {
    if (!silent) setLoading(true);
    try {
      const { data } = await api.get('/delivery/orders');
      setOrders(data.orders);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load delivery queue'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(() => load(true), 4000);
    return () => clearInterval(t);
  }, []);

  async function markDelivered(orderId) {
    setBusyId(orderId);
    setError('');
    try {
      await api.post(`/delivery/orders/${orderId}/deliver`);
      await load(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not mark delivered'));
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = orders.filter((o) => o.status === 'PAID' || o.status === 'PROCESSING').length;
  const doneCount = orders.filter((o) => o.status === 'SUPPLIED').length;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Delivery Partner Hub
            </h1>
            <p className="text-sm text-slate-500">Live dispatch queue · auto-refreshes every 4s.</p>
          </div>
        </div>
        <button
          onClick={() => load()}
          className="inline-flex items-center gap-2 text-xs font-bold bg-white border border-slate-200 px-4 py-2.5 rounded-full hover:bg-slate-50 cursor-pointer shadow-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 card-elevated flex items-center justify-between">
          <div>
            <div className="text-xs font-bold uppercase text-slate-400">Pending Dispatch</div>
            <div className="text-3xl font-extrabold text-amber-600 mt-1">{pendingCount}</div>
          </div>
          <Clock className="w-8 h-8 text-amber-400" />
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 card-elevated flex items-center justify-between">
          <div>
            <div className="text-xs font-bold uppercase text-slate-400">Completed Deliveries</div>
            <div className="text-3xl font-extrabold text-emerald-600 mt-1">{doneCount}</div>
          </div>
          <CheckCircle2 className="w-8 h-8 text-emerald-400" />
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 card-elevated flex items-center justify-between">
          <div>
            <div className="text-xs font-bold uppercase text-slate-400">Total Assignments</div>
            <div className="text-3xl font-extrabold text-slate-900 mt-1">{orders.length}</div>
          </div>
          <Package className="w-8 h-8 text-slate-300" />
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-2xl">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading delivery queue...</div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-500 card-elevated">
          No deliveries assigned to you yet. Once the Seller assigns an order to you, it will appear here automatically.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => {
            const canDeliver = o.status === 'PAID' || o.status === 'PROCESSING';
            return (
              <div
                key={o.id}
                className="bg-white rounded-3xl border border-slate-200/80 p-6 card-elevated flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-3">
                    <span className="font-extrabold text-lg text-slate-900">Order #{o.id}</span>
                    <span
                      className={`text-xs font-bold px-3 py-0.5 rounded-full border ${
                        o.status === 'SUPPLIED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {o.status}
                    </span>
                  </div>
                  <div className="text-sm text-slate-600">
                    Customer: <strong className="text-slate-900">{o.customer_name}</strong> ({o.customer_email})
                  </div>
                  <div className="text-xs text-slate-500">
                    Items: {(o.items || []).map((it) => `${it.name} ×${it.quantity}`).join(', ')}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Order Value</div>
                    <div className="font-extrabold text-lg text-slate-900">
                      ৳{Number(o.total_amount).toLocaleString()}
                    </div>
                  </div>
                  {canDeliver ? (
                    <button
                      onClick={() => markDelivered(o.id)}
                      disabled={busyId === o.id}
                      className="btn-sheen bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-5 py-3 rounded-xl transition cursor-pointer shadow-sm disabled:opacity-60"
                    >
                      {busyId === o.id ? 'Updating...' : 'Mark Delivered'}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-3.5 py-2 rounded-xl">
                      <CheckCircle2 className="w-4 h-4" />
                      Delivered
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
