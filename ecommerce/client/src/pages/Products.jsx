import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingCart, CheckCircle2, AlertCircle, ArrowRight, Star, Clock, Sparkles, X, Lock, Smartphone, Landmark, CreditCard, Phone, ShieldCheck } from 'lucide-react';
import api, { getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import ProductVisual from '../components/ProductVisual';
import { PRODUCT_META, COMING_SOON_PRODUCTS } from '../data/showcaseCatalog';

const PAYMENT_METHODS = [
  { id: 'BKASH', name: 'bKash', sub: 'Mobile Wallet · Instant Pay', color: 'bg-[#E2136E]', ring: 'border-[#E2136E] bg-pink-50/70', Icon: Smartphone },
  { id: 'NAGAD', name: 'Nagad', sub: 'Digital Wallet · 0% Fee', color: 'bg-[#F6921E]', ring: 'border-[#F6921E] bg-orange-50/70', Icon: Smartphone },
  { id: 'ROCKET', name: 'Rocket', sub: 'DBBL Mobile Banking', color: 'bg-[#8C3494]', ring: 'border-[#8C3494] bg-purple-50/70', Icon: Smartphone },
  { id: 'TRUSTBANK', name: 'TrustBank Direct', sub: 'Linked Bank Account', color: 'bg-blue-700', ring: 'border-blue-700 bg-blue-50/70', Icon: Landmark },
  { id: 'CARD', name: 'Visa / Mastercard', sub: 'Debit or Credit Card', color: 'bg-slate-800', ring: 'border-slate-800 bg-slate-100/70', Icon: CreditCard },
];

export default function Products() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  // Payment gateway modal state
  const [showPayModal, setShowPayModal] = useState(false);
  const [payMethod, setPayMethod] = useState('BKASH');
  const [mobileNumber, setMobileNumber] = useState('');
  const [pin, setPin] = useState('');
  const [payStep, setPayStep] = useState('details'); // 'details' | 'otp'
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [checkoutKey, setCheckoutKey] = useState('');
  const [payError, setPayError] = useState('');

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
    .map((p) => {
      const unitPrice = p.discount_percent > 0 ? p.effective_price : p.price;
      return { product: { ...p, unitPrice }, quantity: quantities[p.id] || 0 };
    })
    .filter((x) => x.quantity > 0);

  const totalAmount = selectedItems.reduce(
    (sum, x) => sum + x.product.unitPrice * x.quantity,
    0
  );

  function openCheckoutModal() {
    if (selectedItems.length === 0) return;
    setPayError('');
    setPin('');
    setMobileNumber('');
    setOtpInput('');
    setGeneratedOtp('');
    setCheckoutKey(crypto.randomUUID ? crypto.randomUUID() : `chk-${Date.now()}-${Math.random()}`);
    setPayStep('details');
    setShowPayModal(true);
  }

  function handleSendOtp(e) {
    e.preventDefault();
    setPayError('');
    const cleanPhone = mobileNumber.trim();
    if (!/^01[3-9]\d{8}$/.test(cleanPhone) && cleanPhone.length < 10) {
      setPayError('Please enter a valid mobile number (e.g. 01712345678)');
      return;
    }
    if (pin.trim().length < 4) {
      setPayError('Please enter your 4+ digit secret PIN');
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(code);
    setOtpInput('');
    setPayStep('otp');
  }

  async function handleConfirmPayment(e) {
    e.preventDefault();
    if (selectedItems.length === 0) return;
    setPayError('');
    if (otpInput.trim() !== generatedOtp) {
      setPayError('Invalid OTP code. Please check the 6-digit code sent to your mobile.');
      return;
    }
    setError('');
    setResult(null);
    setBusy(true);
    try {
      const payload = {
        items: selectedItems.map((x) => ({
          product_id: x.product.id,
          quantity: x.quantity,
        })),
        payment_method: payMethod,
        mobile_number: mobileNumber.trim(),
        bank_secret: pin,
      };
      const { data } = await api.post('/orders', payload, {
        headers: { 'Idempotency-Key': checkoutKey },
      });
      setResult({ ...data, paidVia: payMethod });
      setQuantities({});
      setShowPayModal(false);
    } catch (err) {
      setPayError(getErrorMessage(err, 'Payment failed'));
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
                Order <strong>#{result.order.id}</strong> · Paid via{' '}
                <strong>{PAYMENT_METHODS.find((m) => m.id === result.paidVia)?.name || 'TrustBank'}</strong> · Total:{' '}
                <strong>৳{Number(result.order.total_amount).toLocaleString()}</strong> · Status:{' '}
                <strong>{result.order.status}</strong> · New Balance:{' '}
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
            const meta = PRODUCT_META[p.sku] || {};
            return (
              <div
                key={p.id}
                className={`group bg-white rounded-2xl border p-4 shadow-sm flex flex-col transition ${
                  qty > 0 ? 'border-daraz ring-2 ring-daraz/25' : 'border-slate-200 hover:shadow-md'
                }`}
              >
                <div className="relative">
                  <ProductVisual sku={p.sku} className="h-44" badge="Buyable Now" />
                  {meta.discount && (
                    <span className="absolute top-2.5 right-2.5 bg-daraz text-white text-xs font-bold px-2 py-0.5 rounded-md shadow">
                      {meta.discount}
                    </span>
                  )}
                </div>
                <div className="mt-4 flex-1">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-mono">{p.sku}</span>
                    <span className="inline-flex items-center gap-1 text-amber-500 font-semibold">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {meta.rating || '4.8'} ({meta.reviews || 100})
                    </span>
                  </div>
                  <h2 className="font-bold text-lg text-slate-900 mt-1">{p.name}</h2>
                  <p className="text-sm text-slate-500 mt-1">{p.description}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xl font-extrabold text-daraz">
                      ৳{Number(p.discount_percent > 0 ? p.effective_price : p.price).toLocaleString()}
                    </span>
                    {(p.discount_percent > 0 || meta.originalPrice) && (
                      <div className="text-xs text-slate-400 line-through">
                        ৳{Number(p.discount_percent > 0 ? p.price : meta.originalPrice).toLocaleString()}
                      </div>
                    )}
                  </div>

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
                        {quantity} × ৳{Number(product.unitPrice).toLocaleString()}
                      </div>
                    </div>
                    <div className="font-semibold text-slate-900">
                      ৳{(product.unitPrice * quantity).toLocaleString()}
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
              onClick={openCheckoutModal}
              disabled={selectedItems.length === 0 || busy}
              className="btn-sheen mt-5 w-full bg-daraz hover:bg-daraz-dark text-white font-semibold py-3 rounded-xl transition disabled:opacity-50 cursor-pointer shadow-md shadow-orange-500/20"
            >
              Proceed to Pay
            </button>
          </div>
        </div>
      </div>

      {/* Upcoming / Coming Soon Showcase */}
      <div className="mt-12 pt-8 border-t border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-daraz" />
            <h2 className="text-xl font-bold text-slate-900">Upcoming Catalog (Coming Soon)</h2>
          </div>
          <span className="text-xs text-slate-500">Preview only — live checkout supports the 3 flagship items above</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {COMING_SOON_PRODUCTS.slice(0, 6).map((item) => (
            <div key={item.id} className="bg-white rounded-2xl border border-slate-200 p-3 opacity-85 flex flex-col">
              <ProductVisual sku={item.sku} className="h-32" badge="Coming Soon" />
              <div className="mt-2.5 flex-1">
                <div className="font-semibold text-sm text-slate-900 line-clamp-1">{item.name}</div>
                <div className="text-sm font-bold text-slate-600 mt-1">
                  ৳{Number(item.price).toLocaleString()}
                </div>
              </div>
              <button
                disabled
                className="mt-2.5 w-full inline-flex items-center justify-center gap-1 bg-slate-100 text-slate-400 text-xs font-medium py-1.5 rounded-lg cursor-not-allowed"
              >
                <Clock className="w-3 h-3" />
                Coming Soon
              </button>
            </div>
          ))}
        </div>
      </div>
      {/* Realistic Payment Gateway Modal (Mobile + PIN + OTP) */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="animate-modal-pop bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  Daraz Secure Checkout · Step {payStep === 'details' ? '1/2' : '2/2'}
                </div>
                <div className="font-bold text-lg">
                  Pay ৳{totalAmount.toLocaleString()}
                </div>
              </div>
              <button
                type="button"
                onClick={() => !busy && setShowPayModal(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {payStep === 'details' ? (
              <form onSubmit={handleSendOtp} className="p-6 space-y-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Choose Payment Method
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {PAYMENT_METHODS.map((m) => {
                      const Icon = m.Icon;
                      const active = payMethod === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPayMethod(m.id)}
                          className={`flex items-center gap-3 p-2.5 rounded-xl border text-left transition cursor-pointer ${
                            active ? `${m.ring} ring-1` : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className={`w-8 h-8 rounded-lg ${m.color} text-white flex items-center justify-center shrink-0`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="flex-1">
                            <div className="font-bold text-sm text-slate-900">{m.name}</div>
                            <div className="text-[11px] text-slate-500">{m.sub}</div>
                          </div>
                          <div
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                              active ? 'border-daraz' : 'border-slate-300'
                            }`}
                          >
                            {active && <div className="w-2 h-2 rounded-full bg-daraz" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 text-xs text-slate-600 flex items-center justify-between">
                  <span>Linked Bank Account</span>
                  <strong className="text-slate-900 font-mono">#{user?.bank_account}</strong>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Mobile Number
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="tel"
                        required
                        value={mobileNumber}
                        onChange={(e) => setMobileNumber(e.target.value)}
                        placeholder="017XXXXXXXX"
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-daraz/40 focus:border-daraz"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Secret PIN
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="password"
                        required
                        value={pin}
                        onChange={(e) => setPin(e.target.value)}
                        placeholder="Bank PIN"
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-daraz/40 focus:border-daraz"
                      />
                    </div>
                  </div>
                </div>

                {payError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5 rounded-lg">
                    {payError}
                  </div>
                )}

                <button
                  type="submit"
                  className="btn-sheen w-full bg-daraz hover:bg-daraz-dark text-white font-bold py-3 rounded-xl transition cursor-pointer shadow-md shadow-orange-500/20"
                >
                  Send OTP to Mobile
                </button>
              </form>
            ) : (
              <form onSubmit={handleConfirmPayment} className="p-6 space-y-4">
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-xs text-emerald-900">
                  <div className="font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    Demo SMS OTP Sent to {mobileNumber}
                  </div>
                  <div className="mt-1">
                    Your 6-digit verification code is:{' '}
                    <span className="font-mono font-extrabold text-sm bg-white px-2 py-0.5 rounded border border-emerald-300">
                      {generatedOtp}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Enter 6-Digit OTP Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="Enter 6-digit OTP"
                    className="w-full text-center tracking-[0.35em] font-mono text-lg font-bold px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-daraz/40 focus:border-daraz"
                  />
                </div>

                {payError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5 rounded-lg">
                    {payError}
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setPayError('');
                      setPayStep('details');
                    }}
                    className="px-4 py-3 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-sheen flex-1 bg-daraz hover:bg-daraz-dark text-white font-bold py-3 rounded-xl transition disabled:opacity-60 cursor-pointer shadow-md shadow-orange-500/20"
                  >
                    {busy
                      ? `Authorizing ${PAYMENT_METHODS.find((m) => m.id === payMethod)?.name}...`
                      : `Verify OTP & Pay ৳${totalAmount.toLocaleString()}`}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
