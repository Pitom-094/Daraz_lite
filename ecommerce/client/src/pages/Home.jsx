import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Wallet,
  ShoppingBag,
  PackageCheck,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Zap,
  Star,
  ShieldCheck,
  Truck,
  Landmark,
  Clock,
  Store,
  Sparkles,
  Smartphone,
  Headphones,
  Watch,
  Laptop,
  Gamepad2,
  Camera,
  Cpu,
  LayoutGrid,
} from 'lucide-react';
import api, { getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import ProductVisual from '../components/ProductVisual';
import ScrollReveal from '../components/ScrollReveal';
import {
  HERO_SLIDES,
  CATEGORIES,
  PRODUCT_META,
  COMING_SOON_PRODUCTS,
} from '../data/showcaseCatalog';

const CAT_ICONS = {
  all: LayoutGrid,
  phones: Smartphone,
  audio: Headphones,
  wearables: Watch,
  laptops: Laptop,
  gaming: Gamepad2,
  cameras: Camera,
  accessories: Cpu,
};

function ProductCard({ item }) {
  const isBuyable = !item.comingSoon;
  return (
    <div className="group bg-white rounded-2xl border border-slate-200/70 p-3 card-elevated hover:-translate-y-1 transition-all duration-300 flex flex-col">
      <div className="relative">
        <ProductVisual
          sku={item.sku}
          className="h-44"
          badge={isBuyable ? 'In Stock' : 'Coming Soon'}
        />
        {item.discount && (
          <span className="absolute top-2.5 right-2.5 bg-gradient-to-r from-[#f85606] to-[#ff7b29] text-white text-[10px] font-extrabold px-2 py-1 rounded-full shadow-md">
            {item.discount}
          </span>
        )}
      </div>

      <div className="mt-3.5 px-1 flex-1 flex flex-col">
        <h3 className="font-bold text-sm text-slate-900 line-clamp-1 group-hover:text-daraz transition-colors">
          {item.name}
        </h3>
        <p className="text-[11.5px] text-slate-500 mt-1 line-clamp-2 leading-relaxed flex-1">
          {item.description}
        </p>

        <div className="mt-3 flex items-center gap-1 text-[11px]">
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
          <span className="font-bold text-slate-800">{item.rating || '4.8'}</span>
          <span className="text-slate-400">({item.reviews || 120})</span>
          {item.sold && (
            <span className="text-slate-400 ml-auto font-medium">{item.sold}</span>
          )}
        </div>

        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-lg font-extrabold tracking-tight text-slate-900">
            ৳{Number(item.price).toLocaleString()}
          </span>
          {item.originalPrice && (
            <span className="text-xs text-slate-400 line-through">
              ৳{Number(item.originalPrice).toLocaleString()}
            </span>
          )}
        </div>
      </div>

      <div className="mt-3 px-1 pb-0.5">
        {isBuyable ? (
          <Link
            to="/products"
            className="btn-sheen w-full inline-flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-daraz text-white text-xs font-semibold py-2.5 rounded-xl transition-all duration-200 cursor-pointer shadow-sm"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Buy Now</span>
          </Link>
        ) : (
          <button
            type="button"
            disabled
            className="w-full inline-flex items-center justify-center gap-1.5 bg-slate-100 text-slate-400 text-xs font-semibold py-2.5 rounded-xl cursor-not-allowed"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Coming Soon</span>
          </button>
        )}
      </div>
    </div>
  );
}

export default function Home() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchQuery = (searchParams.get('q') || '').trim().toLowerCase();

  const [products, setProducts] = useState([]);
  const [balance, setBalance] = useState(null);
  const [balError, setBalError] = useState('');
  const [loadingBal, setLoadingBal] = useState(false);

  const [slideIdx, setSlideIdx] = useState(0);
  const [activeCat, setActiveCat] = useState('all');
  const [countdown, setCountdown] = useState(5 * 3600 + 42 * 60 + 19);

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
    if (user?.bankSetupDone) loadBalance();
  }, [user]);

  useEffect(() => {
    const t = setInterval(() => setSlideIdx((i) => (i + 1) % HERO_SLIDES.length), 5500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const t = setInterval(() => setCountdown((s) => (s > 0 ? s - 1 : 5 * 3600)), 1000);
    return () => clearInterval(t);
  }, []);

  const hrs = String(Math.floor(countdown / 3600)).padStart(2, '0');
  const mins = String(Math.floor((countdown % 3600) / 60)).padStart(2, '0');
  const secs = String(countdown % 60).padStart(2, '0');

  const buyableProducts = useMemo(
    () =>
      products.map((p) => {
        const meta = PRODUCT_META[p.sku] || {};
        const hasSellerDiscount = Number(p.discount_percent) > 0;
        return {
          ...p,
          ...meta,
          price: hasSellerDiscount ? p.effective_price : p.price,
          originalPrice: hasSellerDiscount ? p.price : meta.originalPrice,
          discount: hasSellerDiscount ? `-${p.discount_percent}%` : meta.discount,
          comingSoon: false,
        };
      }),
    [products]
  );

  const allItems = useMemo(
    () => [...buyableProducts, ...COMING_SOON_PRODUCTS],
    [buyableProducts]
  );

  const filteredItems = useMemo(() => {
    return allItems.filter((item) => {
      const matchCat = activeCat === 'all' || item.category === activeCat;
      const matchQuery =
        !searchQuery ||
        item.name.toLowerCase().includes(searchQuery) ||
        item.description.toLowerCase().includes(searchQuery) ||
        item.sku.toLowerCase().includes(searchQuery);
      return matchCat && matchQuery;
    });
  }, [allItems, activeCat, searchQuery]);

  const flashItems = useMemo(
    () => [
      ...buyableProducts.slice(0, 2),
      ...COMING_SOON_PRODUCTS.filter((p) => p.section === 'flash'),
    ],
    [buyableProducts]
  );

  const mallItems = useMemo(
    () => [
      ...buyableProducts,
      ...COMING_SOON_PRODUCTS.filter((p) => p.section === 'mall'),
    ],
    [buyableProducts]
  );

  const justForYouItems = useMemo(
    () => COMING_SOON_PRODUCTS.filter((p) => p.section === 'justforyou'),
    []
  );

  const slide = HERO_SLIDES[slideIdx];
  const isFiltering = activeCat !== 'all' || Boolean(searchQuery);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-10 animate-fade-in-up">
      {/* Editorial Hero Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Category Rail */}
        <aside className="hidden lg:flex lg:col-span-2 bg-white rounded-3xl border border-slate-200/80 p-3 flex-col justify-between card-elevated">
          <div className="space-y-1">
            <div className="px-3 pt-1 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Categories
            </div>
            {CATEGORIES.map((cat) => {
              const Icon = CAT_ICONS[cat.key] || LayoutGrid;
              const active = activeCat === cat.key;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCat(cat.key)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{cat.name}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center Full-Bleed Photographic Hero Carousel */}
        <div className="lg:col-span-7 relative rounded-3xl overflow-hidden shadow-xl shadow-slate-900/15 min-h-[340px] flex flex-col justify-between group">
          {slide.heroImage && (
            <img
              key={`img-${slide.id}`}
              src={slide.heroImage}
              alt={slide.title}
              className="absolute inset-0 w-full h-full object-cover animate-ken-burns"
            />
          )}
          <div className={`absolute inset-0 bg-gradient-to-r animate-aurora ${slide.gradient}`} />

          <div key={`txt-${slide.id}`} className="relative z-10 p-8 sm:p-10 space-y-4 max-w-xl text-white animate-fade-in-up">
            <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] bg-white/15 backdrop-blur-md border border-white/25 px-3.5 py-1.5 rounded-full">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              {slide.badge}
            </span>
            <h1 className="text-3xl sm:text-[40px] font-extrabold leading-[1.12] tracking-tight drop-shadow-sm">
              {slide.title}
            </h1>
            <p className="text-white/85 text-sm leading-relaxed max-w-md">
              {slide.subtitle}
            </p>
          </div>

          <div className="relative z-10 px-8 sm:px-10 pb-8 flex items-center justify-between gap-4">
            <Link
              to={user ? slide.ctaLink : '/login'}
              className="btn-sheen inline-flex items-center gap-2 bg-gradient-to-r from-[#f85606] to-[#ff7b29] hover:from-[#d94602] hover:to-[#f85606] text-white font-bold text-sm px-6 py-3 rounded-full shadow-lg shadow-orange-600/35 transition-all hover:scale-[1.03]"
            >
              <span>{user ? slide.ctaText : 'Start Shopping'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setSlideIdx((i) => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-white flex items-center justify-center cursor-pointer transition"
                aria-label="Previous slide"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setSlideIdx((i) => (i + 1) % HERO_SLIDES.length)}
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-white flex items-center justify-center cursor-pointer transition"
                aria-label="Next slide"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
            {HERO_SLIDES.map((s, idx) => (
              <button
                key={s.id}
                onClick={() => setSlideIdx(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === slideIdx ? 'w-7 bg-white' : 'w-2 bg-white/40 hover:bg-white/60'
                }`}
                aria-label={`Slide ${idx + 1}`}
              />
            ))}
          </div>
        </div>

        {/* Right Executive Wallet / Account Card */}
        <div className="lg:col-span-3 bg-white rounded-3xl border border-slate-200/80 p-6 card-elevated flex flex-col justify-between">
          {user ? (
            <>
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-daraz bg-daraz-light px-3 py-1 rounded-full">
                    {user.role === 'ADMIN' ? 'Admin Console' : 'Member Wallet'}
                  </span>
                  {user.bankSetupDone && (
                    <button
                      onClick={loadBalance}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-daraz hover:bg-slate-100 cursor-pointer transition"
                      title="Refresh balance"
                    >
                      <RefreshCw className={`w-4 h-4 ${loadingBal ? 'animate-spin' : ''}`} />
                    </button>
                  )}
                </div>

                <div className="mt-5">
                  <div className="text-xs text-slate-400 font-medium">Welcome back,</div>
                  <div className="font-extrabold text-lg text-slate-900 truncate mt-0.5">
                    {user.name}
                  </div>
                </div>

                {user.bankSetupDone ? (
                  <div className="mt-4 p-4 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white shadow-lg shadow-slate-900/20 relative overflow-hidden">
                    <div className="absolute -right-6 -top-6 w-20 h-20 rounded-full bg-daraz/25 blur-xl" />
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-300 font-medium">
                      <Wallet className="w-3.5 h-3.5 text-amber-400" />
                      <span>TrustBank Balance</span>
                    </div>
                    <div className="text-2xl font-extrabold tracking-tight mt-1.5">
                      {balance
                        ? `৳${Number(balance.balance).toLocaleString()}`
                        : loadingBal
                        ? '...'
                        : balError || 'Offline'}
                    </div>
                    {balance && (
                      <div className="text-[11px] text-slate-400 font-mono mt-1">
                        ACC •••• {String(balance.account_no).slice(-4)}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-4 p-4 rounded-2xl bg-amber-50 border border-amber-200/80 text-xs text-amber-900 leading-relaxed">
                    Complete your instant bank setup once to unlock live checkout.
                  </div>
                )}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <Link
                  to={user.bankSetupDone ? '/products' : '/bank-setup'}
                  className="text-center text-xs font-bold bg-daraz text-white py-2.5 rounded-xl hover:bg-daraz-dark transition shadow-sm"
                >
                  {user.bankSetupDone ? 'Buy Now' : 'Link Bank'}
                </Link>
                <Link
                  to="/orders"
                  className="text-center text-xs font-bold bg-slate-100 text-slate-700 py-2.5 rounded-xl hover:bg-slate-200 transition"
                >
                  Track Orders
                </Link>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-100 to-amber-50 text-daraz flex items-center justify-center mb-4">
                  <Wallet className="w-6 h-6" />
                </div>
                <h3 className="font-extrabold text-lg text-slate-900">Your Smart Wallet</h3>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Create an account, link any custom bank number &amp; PIN instantly, and pay with
                  bKash, Nagad, Rocket, or TrustBank OTP.
                </p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {['bKash', 'Nagad', 'Rocket', 'TrustBank'].map((m) => (
                    <span
                      key={m}
                      className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
              <div className="mt-5 space-y-2.5">
                <Link
                  to="/register"
                  className="block w-full text-center bg-slate-900 hover:bg-daraz text-white font-bold text-sm py-2.5 rounded-xl transition-all shadow-sm"
                >
                  Create Free Account
                </Link>
                <Link
                  to="/login"
                  className="block w-full text-center bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm py-2.5 rounded-xl transition"
                >
                  Sign In
                </Link>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Value Proposition Strip */}
      <ScrollReveal>
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { Icon: ShieldCheck, title: '100% Authentic', sub: 'Verified Prime Supplier', color: 'text-emerald-600 bg-emerald-50 border-emerald-100' },
            { Icon: Landmark, title: 'TrustBank API', sub: 'Idempotent atomic pay', color: 'text-blue-600 bg-blue-50 border-blue-100' },
            { Icon: Truck, title: 'Auto Fulfillment', sub: 'Live supplier dispatch', color: 'text-daraz bg-orange-50 border-orange-100' },
            { Icon: PackageCheck, title: 'Live Tracking', sub: 'Real-time order updates', color: 'text-violet-600 bg-violet-50 border-violet-100' },
          ].map(({ Icon, title, sub, color }) => (
            <div
              key={title}
              className="bg-white rounded-2xl border border-slate-200/70 px-4 py-3.5 flex items-center gap-3.5 card-elevated hover:-translate-y-0.5"
            >
              <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${color}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-xs sm:text-sm text-slate-900">{title}</div>
                <div className="text-[11px] text-slate-500">{sub}</div>
              </div>
            </div>
          ))}
        </section>
      </ScrollReveal>

      {/* Infinite Ecosystem Marquee Ticker */}
      <div className="overflow-hidden rounded-2xl bg-slate-950 text-slate-200 py-2.5 border border-slate-800 shadow-sm">
        <div className="animate-marquee flex items-center gap-10 text-xs font-semibold tracking-wide whitespace-nowrap">
          {[
            'INSTANT TRUSTBANK TRANSFERS',
            'bKash · NAGAD · ROCKET OTP CHECKOUT',
            'VERIFIED PRIME SUPPLIER CO.',
            'IDEMPOTENT ZERO DOUBLE-CHARGE',
            'MULTI-CORE CLUSTER BACKEND',
            'REAL-TIME ORDER FULFILLMENT',
            'INSTANT TRUSTBANK TRANSFERS',
            'bKash · NAGAD · ROCKET OTP CHECKOUT',
            'VERIFIED PRIME SUPPLIER CO.',
            'IDEMPOTENT ZERO DOUBLE-CHARGE',
            'MULTI-CORE CLUSTER BACKEND',
            'REAL-TIME ORDER FULFILLMENT',
          ].map((text, idx) => (
            <span key={idx} className="inline-flex items-center gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-daraz" />
              {text}
            </span>
          ))}
        </div>
      </div>

      {/* Mobile / Quick Category Pills */}
      <section className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {CATEGORIES.map((cat) => {
          const Icon = CAT_ICONS[cat.key] || LayoutGrid;
          const active = activeCat === cat.key;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCat(cat.key)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{cat.name}</span>
            </button>
          );
        })}
        {isFiltering && (
          <button
            onClick={() => {
              setActiveCat('all');
              setSearchParams({});
            }}
            className="shrink-0 text-xs font-bold text-daraz hover:underline px-3 cursor-pointer"
          >
            Clear filter
          </button>
        )}
      </section>

      {/* Filtered OR Curated Sections */}
      {isFiltering ? (
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold text-slate-900">
            {searchQuery
              ? `Results for "${searchQuery}"`
              : CATEGORIES.find((c) => c.key === activeCat)?.name}
            <span className="text-sm font-medium text-slate-400 ml-2">
              ({filteredItems.length})
            </span>
          </h2>
          {filteredItems.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-14 text-center text-slate-500">
              No matching products found.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
              {filteredItems.map((item) => (
                <ProductCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Section 1: Flagship Live Collection */}
          <ScrollReveal>
          <section className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 card-elevated relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-orange-100/60 via-transparent to-transparent pointer-events-none" />
            <div className="relative flex flex-wrap items-end justify-between gap-4 mb-6">
              <div>
                <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-emerald-600 mb-1">
                  <span className="live-dot text-emerald-500" />
                  Live Checkout Enabled · 3 Exclusive Products
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                  Available Now
                </h2>
              </div>
              <Link
                to="/products"
                className="btn-sheen inline-flex items-center gap-2 text-xs sm:text-sm font-bold bg-daraz hover:bg-daraz-dark text-white px-5 py-2.5 rounded-full transition shadow-md shadow-orange-500/20"
              >
                <span>Open Cart &amp; Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-6">
              {buyableProducts.map((item, idx) => (
                <ScrollReveal key={item.id} delay={idx * 90}>
                  <ProductCard item={item} />
                </ScrollReveal>
              ))}
            </div>
          </section>
          </ScrollReveal>

          {/* Section 2: Flash Sale */}
          <ScrollReveal>
          <section className="space-y-5">
            <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-800 animate-aurora text-white rounded-2xl px-6 py-4 flex flex-wrap items-center justify-between gap-4 shadow-lg shadow-slate-900/15">
              <div className="flex flex-wrap items-center gap-4">
                <span className="flex items-center gap-2 text-lg sm:text-xl font-extrabold tracking-tight">
                  <span className="w-8 h-8 rounded-xl bg-daraz flex items-center justify-center animate-float-slow">
                    <Zap className="w-4 h-4 fill-white text-white" />
                  </span>
                  Flash Sale
                </span>
                <span className="text-xs font-medium text-slate-400">Ends in</span>
                <div className="flex items-center gap-1.5 text-xs font-extrabold font-mono">
                  <span className="bg-white/10 border border-white/15 px-2.5 py-1.5 rounded-lg">{hrs}</span>
                  <span className="text-daraz">:</span>
                  <span className="bg-white/10 border border-white/15 px-2.5 py-1.5 rounded-lg">{mins}</span>
                  <span className="text-daraz">:</span>
                  <span key={secs} className="bg-white/10 border border-white/15 px-2.5 py-1.5 rounded-lg animate-tick inline-block">{secs}</span>
                </div>
              </div>
              <Link
                to="/products"
                className="btn-sheen text-xs font-bold bg-white text-slate-900 hover:bg-daraz hover:text-white px-4 py-2 rounded-full transition"
              >
                Shop All Deals
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {flashItems.map((item, idx) => (
                <ScrollReveal key={item.id} delay={idx * 65}>
                  <ProductCard item={item} />
                </ScrollReveal>
              ))}
            </div>
          </section>
          </ScrollReveal>

          {/* Section 3: DarazMall */}
          <ScrollReveal>
          <section className="space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-daraz-light text-daraz flex items-center justify-center">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
                    DarazMall Official
                  </h2>
                  <p className="text-xs text-slate-500">Curated authentic gadgets &amp; verified brands</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {mallItems.map((item, idx) => (
                <ScrollReveal key={item.id} delay={idx * 55}>
                  <ProductCard item={item} />
                </ScrollReveal>
              ))}
            </div>
          </section>
          </ScrollReveal>

          {/* Section 4: Just For You */}
          <ScrollReveal>
          <section className="space-y-5">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Just For You</h2>
                <p className="text-xs text-slate-500">Upcoming catalog previews</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {justForYouItems.map((item, idx) => (
                <ScrollReveal key={item.id} delay={idx * 55}>
                  <ProductCard item={item} />
                </ScrollReveal>
              ))}
            </div>
          </section>
          </ScrollReveal>
        </>
      )}
    </div>
  );
}
