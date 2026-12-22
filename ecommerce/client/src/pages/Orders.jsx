import { useEffect, useState } from 'react';
import { Package, RefreshCw, RotateCcw, CheckCircle2, Clock, Truck } from 'lucide-react';
import api, { getErrorMessage } from '../api';

const BADGES = {
  SUPPLIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PROCESSING: 'bg-amber-50 text-amber-700 border-amber-200',
  PAID: 'bg-sky-50 text-sky-700 border-sky-200',
  FAILED: 'bg-red-50 text-red-700 border-red-200',
};

const STEP_INDEX = { PAID: 1, PROCESSING: 2, SUPPLIED: 3 };

function OrderProgress({ status }) {
  const step = STEP_INDEX[status] || 0;
  const steps = [
    { id: 1, label: 'Paid', Icon: CheckCircle2 },
    { id: 2, label: 'Supplier Processing', Icon: Clock },
    { id: 3, label: 'Supplied', Icon: Truck },
  ];

  return (
    <div className="flex items-center gap-2 mt-4">
      {steps.map(({ id, label, Icon }, idx) => {
        const done = step >= id;
        return (
          <div key={id} className="flex items-center flex-1 last:flex-none">
            <div className="flex items-center gap-1.5">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold transition-colors ${
                  done
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-400 border border-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </div>
              <span className={`text-[11px] font-semibold hidden sm:inline ${done ? 'text-slate-800' : 'text-slate-400'}`}>
                {label}
              </span>
            </div>
            {idx < steps.length - 1 && (
              <div className={`flex-1 h-1 mx-2 rounded-full ${step > id ? 'animate-progress-flow' : 'bg-slate-200'}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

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
    <div className="max-w-5xl mx-auto px-4 py-8 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            My Orders
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Live fulfillment tracking — refreshes automatically every 4 seconds.
          </p>
        </div>
        <button
          onClick={() => loadOrders()}
          className="inline-flex items-center gap-2 text-xs font-bold bg-white border border-slate-200 px-4 py-2.5 rounded-full hover:bg-slate-50 cursor-pointer shadow-xs transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Status
        </button>
      </div>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-2xl">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-16 text-slate-500">Loading your orders...</div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-14 text-center card-elevated">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Package className="w-7 h-7" />
          </div>
          <div className="font-bold text-slate-800">No orders yet</div>
          <p className="text-xs text-slate-500 mt-1">
            Your purchases and real-time supplier status will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="bg-white rounded-3xl border border-slate-200/80 p-6 card-elevated">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <span className="font-extrabold text-base text-slate-900">Order #{order.id}</span>
                  <span className="text-xs text-slate-400 ml-3">
                    {new Date(order.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {order.payment_method && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                      {order.payment_method}
                    </span>
                  )}
                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full border ${
                      BADGES[order.status] || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {order.status}
                  </span>
                  <span className="font-extrabold text-slate-900 text-lg">
                    ৳{Number(order.total_amount).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                {order.items.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between text-sm text-slate-700">
                    <span>
                      {item.name} <span className="text-slate-400">×</span>{' '}
                      <strong className="text-slate-900">{item.quantity}</strong>
                    </span>
                    <span className="font-semibold">
                      ৳{(item.unit_price * item.quantity).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>

              <OrderProgress status={order.status} />

              <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div className="font-mono">
                  Payment Txn: <span className="text-slate-700 font-semibold">#{order.payment_txn_id}</span>
                  <span className="mx-2 text-slate-300">|</span>
                  Supply Txn:{' '}
                  <span className="text-slate-700 font-semibold">
                    {order.supply_txn_id ? `#${order.supply_txn_id}` : 'Pending'}
                  </span>
                </div>

                {(order.status === 'PAID' || order.status === 'PROCESSING') && (
                  <button
                    onClick={() => handleRetry(order.id)}
                    disabled={retryingId === order.id}
                    className="inline-flex items-center gap-1.5 text-daraz font-bold hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {retryingId === order.id ? 'Retrying...' : 'Retry Supplier'}
                  </button>
                )}
              </div>

              {order.failure_reason && (
                <div className="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3.5 py-2 rounded-xl">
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
