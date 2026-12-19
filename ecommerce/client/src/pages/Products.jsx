import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingCart, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import api, { getErrorMessage } from '../api';
import ProductVisual from '../components/ProductVisual';

export default function Products() {
  const [products, setProducts] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    api
      .get('/products')
      .then((r) => setProducts(r.data.products))
      .catch((err) => setError(getErrorMessage(err, 'Failed to load products')))
      .finally(() => setLoading(false));
  }, []);

  function changeQty(productId, delta) {
    setQuantities((prev) => {
      const next = Math.max(0, (prev[productId] || 0) + delta);
      return { ...prev, [productId]: next };
    });
  }

  function setQtyDirect(productId, val) {
    const n = Math.max(0, parseInt(val || '0', 10) || 0);
    setQuantities((prev) => ({ ...prev, [productId]: n }));
  }

  const selectedItems = products
    .map((p) => ({ product: p, quantity: quantities[p.id] || 0 }))
    .filter((x) => x.quantity > 0);

  const totalAmount = selectedItems.reduce(
    (sum, x) => sum + x.product.price * x.quantity,
    0
  );

  async function handleCheckout() {
    if (selectedItems.length === 0) return;
    setError('');
    setResult(null);
    setBusy(true);
    try {
      const payload = {
        items: selectedItems.map((x) => ({
          product_id: x.product.id,
          quantity: x.quantity,
        })),
      };
      const { data } = await api.post('/orders', payload);
      setResult(data);
      setQuantities({});
    } catch (err) {
      setError(getErrorMessage(err, 'Payment failed'));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 text-center text-slate-500">
        Loading products...
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Products</h1>
        <p className="text-sm text-slate-500">
          Choose any quantity of our 3 products and pay directly via your linked bank account.
        </p>
      </div>

      {result && (
        <div className="mb-6 bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-emerald-900">{result.message}</h3>
              <p className="text-sm text-emerald-800 mt-0.5">
                Order <strong>#{result.order.id}</strong> · Total paid:{' '}
                <strong>৳{Number(result.order.total_amount).toLocaleString()}</strong> · Status:{' '}
                <strong>{result.order.status}</strong> · New Bank Balance:{' '}
                <strong>৳{Number(result.user_balance).toLocaleString()}</strong>
              </p>
              {result.warning && (
                <p className="text-xs text-amber-700 mt-1">{result.warning}</p>
              )}
            </div>
          </div>
          <Link
            to="/orders"
            className="inline-flex items-center gap-1.5 bg-emerald-600 text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-emerald-700 shrink-0"
          >
            View My Orders <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center gap-3 text-red-800 text-sm">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Product Cards */}
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-5">
          {products.map((p) => {
            const qty = quantities[p.id] || 0;
            return (
              <div
                key={p.id}
                className={`bg-white rounded-2xl border p-4 shadow-sm flex flex-col transition ${
                  qty > 0 ? 'border-daraz ring-1 ring-daraz/30' : 'border-slate-200'
                }`}
              >
                <ProductVisual sku={p.sku} className="h-40" />
                <div className="mt-4 flex-1">
                  <div className="text-xs text-slate-400 font-mono">{p.sku}</div>
                  <h2 className="font-bold text-lg text-slate-900">{p.name}</h2>
                  <p className="text-sm text-slate-500 mt-1">{p.description}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-xl font-bold text-daraz">
                    ৳{Number(p.price).toLocaleString()}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => changeQty(p.id, -1)}
                      disabled={qty === 0}
                      className="w-8 h-8 rounded-lg border border-slate-300 flex items-center justify-center hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      min="0"
                      value={qty}
                      onChange={(e) => setQtyDirect(p.id, e.target.value)}
                      className="w-12 text-center font-semibold border border-slate-300 rounded-lg py-1 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => changeQty(p.id, 1)}
                      className="w-8 h-8 rounded-lg border border-daraz bg-daraz-light text-daraz flex items-center justify-center hover:bg-daraz hover:text-white transition cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Cart & Checkout Summary */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm sticky top-24">
            <div className="flex items-center gap-2 font-bold text-lg text-slate-900 pb-4 border-b border-slate-100">
              <ShoppingCart className="w-5 h-5 text-daraz" />
              <span>Order Summary</span>
            </div>

            {selectedItems.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                Select quantities on the left to build your order.
              </p>
            ) : (
              <div className="py-4 space-y-3">
                {selectedItems.map(({ product, quantity }) => (
                  <div key={product.id} className="flex items-center justify-between text-sm">
                    <div>
                      <div className="font-medium text-slate-800">{product.name}</div>
                      <div className="text-xs text-slate-500">
                        {quantity} × ৳{Number(product.price).toLocaleString()}
                      </div>
                    </div>
                    <div className="font-semibold text-slate-900">
                      ৳{(product.price * quantity).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="font-semibold text-slate-700">Total</span>
              <span className="text-2xl font-bold text-daraz">
                ৳{totalAmount.toLocaleString()}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              disabled={selectedItems.length === 0 || busy}
              className="mt-5 w-full bg-daraz hover:bg-daraz-dark text-white font-semibold py-3 rounded-xl transition disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Processing Payment & Supply...' : 'Buy & Pay via Bank'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
