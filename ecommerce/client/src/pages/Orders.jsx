import { useEffect, useState } from 'react';
import { Package, RefreshCw, RotateCcw } from 'lucide-react';
import api, { getErrorMessage } from '../api';

const BADGES = {
  SUPPLIED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  PROCESSING: 'bg-amber-100 text-amber-800 border-amber-200',
  PAID: 'bg-sky-100 text-sky-800 border-sky-200',
  FAILED: 'bg-red-100 text-red-800 border-red-200',
};

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState(null);
  const [error, setError] = useState('');

  async function loadOrders(silent = false) {
    if (!silent) setLoading(true);
    try {
      const { data } = await api.get('/orders');
      setOrders(data.orders);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load orders'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
    const timer = setInterval(() => loadOrders(true), 4000);
    return () => clearInterval(timer);
  }, []);

  async function handleRetry(orderId) {
    setRetryingId(orderId);
    setError('');
    try {
      await api.post(`/orders/${orderId}/retry`);
      await loadOrders(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Retry failed'));
    } finally {
      setRetryingId(null);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Orders</h1>
          <p className="text-sm text-slate-500">Auto-refreshes every 4 seconds as the supplier fulfills your order.</p>
        </div>
        <button
          onClick={() => loadOrders()}
          className="inline-flex items-center gap-1.5 text-sm font-medium bg-white border border-slate-200 px-3.5 py-2 rounded-lg hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2.5 rounded-lg">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          <Package className="w-10 h-10 mx-auto text-slate-300 mb-3" />
          You haven&apos;t placed any orders yet.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <span className="font-bold text-slate-900">Order #{order.id}</span>
                  <span className="text-xs text-slate-500 ml-3">
                    {new Date(order.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`text-xs font-semibold px-3 py-1 rounded-full border ${
                      BADGES[order.status] || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {order.status}
                  </span>
                  <span className="font-bold text-daraz text-lg">
                    ৳{Number(order.total_amount).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="mt-3 space-y-1.5">
                {order.items.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between text-sm text-slate-700">
                    <span>
                      {item.name} × <strong>{item.quantity}</strong>
                    </span>
                    <span>৳{(item.unit_price * item.quantity).toLocaleString()}</span>
                  </div>
                ))}
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div>
                  Payment Txn: <code>#{order.payment_txn_id}</code> · Supply Txn:{' '}
                  <code>{order.supply_txn_id ? `#${order.supply_txn_id}` : 'Pending'}</code>
                </div>

                {(order.status === 'PAID' || order.status === 'PROCESSING') && (
                  <button
                    onClick={() => handleRetry(order.id)}
                    disabled={retryingId === order.id}
                    className="inline-flex items-center gap-1 text-daraz font-semibold hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {retryingId === order.id ? 'Retrying...' : 'Retry Supplier'}
                  </button>
                )}
              </div>

              {order.failure_reason && (
                <div className="mt-2 text-xs text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg">
                  {order.failure_reason}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
