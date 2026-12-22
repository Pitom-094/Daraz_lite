import { useEffect, useState } from 'react';
import {
  Store,
  RefreshCw,
  TrendingUp,
  DollarSign,
  Package,
  ShoppingBag,
  Plus,
  Pencil,
  Trash2,
  X,
  Percent,
  CheckCircle2,
  Tag,
} from 'lucide-react';
import api, { getErrorMessage } from '../api';
import ProductVisual from '../components/ProductVisual';

const EMPTY_FORM = {
  sku: '',
  name: '',
  description: '',
  image_url: '',
  price: '',
  supplier_cost: '',
  discount_percent: '0',
};

export default function Seller() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Modal state for Add / Edit Product
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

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

  function openAdd() {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setShowModal(true);
  }

  function openEdit(p) {
    setEditingProduct(p);
    setForm({
      sku: p.sku,
      name: p.name,
      description: p.description || '',
      image_url: p.image_url || '',
      price: String(p.price),
      supplier_cost: String(p.supplier_cost),
      discount_percent: String(p.discount_percent || 0),
    });
    setFormError('');
    setShowModal(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormError('');
    setNotice('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        supplier_cost: Number(form.supplier_cost),
        discount_percent: Number(form.discount_percent || 0),
      };
      if (editingProduct) {
        await api.put(`/seller/products/${editingProduct.id}`, payload);
        setNotice(`Updated "${form.name}" successfully.`);
      } else {
        await api.post('/seller/products', payload);
        setNotice(`Added "${form.name}" to the storefront.`);
      }
      setShowModal(false);
      await load();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not save product'));
    } finally {
      setSaving(false);
    }
  }

  async function handleAssignRider(orderId, riderId) {
    setError('');
    setNotice('');
    try {
      const res = await api.post(`/seller/orders/${orderId}/assign-delivery`, {
        delivery_man_id: riderId ? Number(riderId) : null,
      });
      setNotice(res.data.message);
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not assign delivery man'));
    }
  }

  async function handleDelete(p) {
    if (!window.confirm(`Delete "${p.name}"?`)) return;
    setError('');
    setNotice('');
    try {
      await api.delete(`/seller/products/${p.id}`);
      setNotice(`Deleted "${p.name}".`);
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not delete product'));
    }
  }

  const profile = data?.profile;
  const summary = data?.summary || {
    total_revenue: 0,
    total_profit: 0,
    total_units_sold: 0,
    total_orders: 0,
    total_products: 0,
    active_discounts: 0,
  };

  const previewPrice = Number(form.price || 0);
  const previewDiscount = Math.min(90, Math.max(0, Number(form.discount_percent || 0)));
  const previewEffective =
    previewDiscount > 0 ? Math.round(previewPrice * (1 - previewDiscount / 100) * 100) / 100 : previewPrice;
  const previewMargin = previewEffective - Number(form.supplier_cost || 0);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8 animate-fade-in-up">
      {/* Executive Seller Profile Header */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-64 h-64 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shrink-0">
              <Store className="w-8 h-8 text-amber-300" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest bg-indigo-500/30 border border-indigo-400/30 px-2.5 py-0.5 rounded-full">
                {profile?.role || 'SELLER'} PROFILE DASHBOARD
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
                {profile?.name || 'Seller Center'}
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">
                {profile?.email || 'Manage products, discounts, profit margins & live orders.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={load}
              className="inline-flex items-center gap-2 text-xs font-bold bg-white/10 hover:bg-white/20 border border-white/15 px-4 py-2.5 rounded-full transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={openAdd}
              className="btn-sheen inline-flex items-center gap-2 text-xs font-bold bg-gradient-to-r from-[#f85606] to-[#ff7b29] hover:from-[#d94602] hover:to-[#f85606] text-white px-5 py-2.5 rounded-full transition shadow-lg shadow-orange-600/30 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Product
            </button>
          </div>
        </div>
      </section>

      {notice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-4 py-3 rounded-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-2xl">
          {error}
        </div>
      )}

      {/* KPI Observation Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Revenue', val: `৳${Number(summary.total_revenue).toLocaleString()}`, Icon: DollarSign, color: 'text-indigo-600 bg-indigo-50' },
          { label: 'Gross Profit', val: `৳${Number(summary.total_profit).toLocaleString()}`, Icon: TrendingUp, color: 'text-emerald-600 bg-emerald-50' },
          { label: 'Units Sold', val: summary.total_units_sold, Icon: ShoppingBag, color: 'text-daraz bg-orange-50' },
          { label: 'Orders', val: summary.total_orders, Icon: Package, color: 'text-sky-600 bg-sky-50' },
          { label: 'Listings', val: summary.total_products, Icon: Store, color: 'text-violet-600 bg-violet-50' },
          { label: 'Active Discounts', val: summary.active_discounts, Icon: Percent, color: 'text-rose-600 bg-rose-50' },
        ].map(({ label, val, Icon, color }) => (
          <div key={label} className="bg-white rounded-2xl border border-slate-200/80 p-4 card-elevated">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${color}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-2.5">{val}</div>
          </div>
        ))}
      </div>

      {/* Manage Catalog & Discounts */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-extrabold text-slate-900">Manage Products &amp; Discounts</h2>
          <span className="text-xs text-slate-500">Changes update the live storefront immediately</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {(data?.products || []).map((p) => (
            <div key={p.id} className="group bg-white rounded-3xl border border-slate-200/80 p-4 card-elevated flex flex-col">
              <div className="relative">
                <ProductVisual
                  sku={p.sku}
                  imageUrl={p.image_url?.startsWith('http') ? p.image_url : undefined}
                  className="h-44"
                  badge="Active Listing"
                />
                {p.discount_percent > 0 && (
                  <span className="absolute top-2.5 right-2.5 bg-gradient-to-r from-[#f85606] to-rose-500 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-full shadow-md flex items-center gap-1">
                    <Tag className="w-3 h-3" />-{p.discount_percent}%
                  </span>
                )}
              </div>

              <div className="mt-4 flex-1">
                <div className="text-[11px] font-mono text-slate-400">{p.sku}</div>
                <h3 className="font-bold text-lg text-slate-900">{p.name}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{p.description}</p>

                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-xl font-extrabold text-slate-900">
                    ৳{Number(p.effective_price).toLocaleString()}
                  </span>
                  {p.discount_percent > 0 && (
                    <span className="text-xs text-slate-400 line-through">
                      ৳{Number(p.price).toLocaleString()}
                    </span>
                  )}
                  <span className="text-[11px] text-slate-400 ml-auto">
                    Cost: ৳{Number(p.supplier_cost).toLocaleString()}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="bg-slate-50 rounded-xl p-2">
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Sold</div>
                    <div className="text-xs font-extrabold text-indigo-700">{p.units_sold}</div>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-2">
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Revenue</div>
                    <div className="text-xs font-extrabold text-slate-900">
                      ৳{Number(p.revenue).toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-emerald-50 rounded-xl p-2">
                    <div className="text-[10px] text-emerald-600 uppercase font-bold">Profit</div>
                    <div className="text-xs font-extrabold text-emerald-700">
                      ৳{Number(p.profit).toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
                <button
                  onClick={() => openEdit(p)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-daraz text-white text-xs font-bold py-2.5 rounded-xl transition cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit / Discount
                </button>
                <button
                  onClick={() => handleDelete(p)}
                  className="p-2.5 rounded-xl border border-slate-200 text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition cursor-pointer"
                  title="Delete product"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Customer Orders Observation Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 card-elevated overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <span className="font-extrabold text-slate-900">All Store Orders</span>
          <span className="text-xs text-slate-500">{(data?.orders || []).length} total</span>
        </div>
        {(data?.orders || []).length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No orders placed yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Items</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Profit</th>
                  <th className="px-5 py-3">Assigned Rider</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-bold">#{o.id}</td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{o.user_name}</div>
                      <div className="text-xs text-slate-400">{o.user_email}</div>
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      {(o.items || []).map((it) => `${it.name} ×${it.quantity}`).join(', ')}
                    </td>
                    <td className="px-5 py-3 text-xs font-semibold text-slate-500">
                      {o.payment_method || 'TRUSTBANK'}
                    </td>
                    <td className="px-5 py-3 font-bold">৳{Number(o.total_amount).toLocaleString()}</td>
                    <td className="px-5 py-3 font-bold text-emerald-700">
                      ৳{(Number(o.total_amount) - Number(o.supplier_amount)).toLocaleString()}
                    </td>
                    <td className="px-5 py-3">
                      <select
                        value={o.delivery_man_id || ''}
                        onChange={(e) => handleAssignRider(o.id, e.target.value)}
                        className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-daraz/30 cursor-pointer"
                      >
                        <option value="">Unassigned</option>
                        {(data?.delivery_men || []).map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </td>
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

      {/* Add / Edit Product Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="animate-modal-pop bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div className="font-bold text-lg">
                {editingProduct ? `Edit Product (${editingProduct.sku})` : 'Add New Product'}
              </div>
              <button
                type="button"
                onClick={() => !saving && setShowModal(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">SKU</label>
                  <input
                    required
                    disabled={Boolean(editingProduct)}
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="e.g. SKU-LAPTOP"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Product Name</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. UltraBook Pro 14"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Short product description..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Price (৳)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Cost (৳)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    value={form.supplier_cost}
                    onChange={(e) => setForm({ ...form, supplier_cost: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Discount %</label>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    step="1"
                    value={form.discount_percent}
                    onChange={(e) => setForm({ ...form, discount_percent: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Photo URL <span className="text-slate-400 normal-case font-normal">(optional)</span>
                </label>
                <input
                  value={form.image_url}
                  onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                />
              </div>

              {/* Live Price & Margin Preview */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 flex items-center justify-between text-xs">
                <div>
                  <span className="text-slate-500">Customer Pays:</span>{' '}
                  <strong className="text-daraz text-sm">৳{previewEffective.toLocaleString()}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Profit / Unit:</span>{' '}
                  <strong className={previewMargin >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                    ৳{previewMargin.toLocaleString()}
                  </strong>
                </div>
              </div>

              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5 rounded-xl">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="btn-sheen w-full bg-daraz hover:bg-daraz-dark text-white font-bold py-3 rounded-xl transition cursor-pointer disabled:opacity-60 shadow-md shadow-orange-500/20"
              >
                {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Add Product to Store'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
