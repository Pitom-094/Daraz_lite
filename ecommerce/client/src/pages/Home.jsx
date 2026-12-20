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
    <div className="group bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 flex flex-col">
      <div className="relative">
        <ProductVisual
          sku={item.sku}
          className="h-40"
          badge={isBuyable ? 'Buyable Now' : 'Coming Soon'}
        />
        {item.discount && (
          <span className="absolute top-2.5 right-2.5 bg-daraz text-white text-[11px] font-bold px-2 py-0.5 rounded-md shadow">
            {item.discount}
          </span>
        )}
      </div>

      <div className="mt-3 flex-1 flex flex-col">
        <h3 className="font-semibold text-sm sm:text-base text-slate-900 line-clamp-1">
          {item.name}
        </h3>
        <p className="text-xs text-slate-500 mt-1 line-clamp-2 flex-1">{item.description}</p>

        <div className="mt-2.5 flex items-center gap-1.5 text-xs text-amber-500">
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
          <span className="font-semibold text-slate-700">{item.rating || '4.8'}</span>
          <span className="text-slate-400">({item.reviews || 120})</span>
          {item.sold && <span className="text-slate-400 ml-auto">{item.sold}</span>}
        </div>

        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-lg font-extrabold text-daraz">
            ৳{Number(item.price).toLocaleString()}
          </span>
          {item.originalPrice && (
            <span className="text-xs text-slate-400 line-through">
              ৳{Number(item.originalPrice).toLocaleString()}
            </span>
          )}
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-100">
        {isBuyable ? (
          <Link
            to="/products"
            className="w-full inline-flex items-center justify-center gap-1.5 bg-daraz hover:bg-daraz-dark text-white text-xs sm:text-sm font-semibold py-2 rounded-xl transition cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Buy Now</span>
          </Link>
        ) : (
          <button
            type="button"
            disabled
            className="w-full inline-flex items-center justify-center gap-1.5 bg-slate-100 text-slate-400 text-xs sm:text-sm font-medium py-2 rounded-xl cursor-not-allowed"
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

  // Hero carousel auto-advance
  useEffect(() => {
    const t = setInterval(() => setSlideIdx((i) => (i + 1) % HERO_SLIDES.length), 5000);
    return () => clearInterval(t);
  }, []);

  // Flash sale ticking countdown
  useEffect(() => {
    const t = setInterval(() => setCountdown((s) => (s > 0 ? s - 1 : 5 * 3600)), 1000);
    return () => clearInterval(t);
  }, []);

  const hrs = String(Math.floor(countdown / 3600)).padStart(2, '0');
  const mins = String(Math.floor((countdown % 3600) / 60)).padStart(2, '0');
  const secs = String(countdown % 60).padStart(2, '0');

  const buyableProducts = useMemo(
    () =>
      products.map((p) => ({
        ...p,
        ...(PRODUCT_META[p.sku] || {}),
        comingSoon: false,
      })),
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
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-8">
      {/* Top Hero Row: Categories Sidebar + Banner Carousel + Account/Balance Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Category Menu */}
        <aside className="hidden lg:flex lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-2.5 flex-col justify-between shadow-sm">
          <div className="space-y-0.5">
            {CATEGORIES.map((cat) => {
              const Icon = CAT_ICONS[cat.key] || LayoutGrid;
              const active = activeCat === cat.key;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCat(cat.key)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-daraz-light text-daraz font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{cat.name}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center Hero Carousel */}
        <div
          className={`lg:col-span-7 relative rounded-2xl bg-gradient-to-br ${slide.gradient} text-white p-7 sm:p-9 shadow-md overflow-hidden flex flex-col justify-between min-h-[290px] transition-all duration-500`}
        >
          <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-white/10 pointer-events-none" />
          <div className="absolute right-12 -bottom-16 w-44 h-44 rounded-full bg-black/10 pointer-events-none" />

          <div className="relative z-10 space-y-3 max-w-lg">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-black/25 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5 text-amber-200" />
              {slide.badge}
            </span>
            <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight">
              {slide.title}
            </h1>
            <p className="text-white/90 text-xs sm:text-sm leading-relaxed">
              {slide.subtitle}
            </p>
          </div>

          <div className="relative z-10 pt-5 flex items-center justify-between">
            <Link
              to={user ? slide.ctaLink : '/login'}
              className="inline-flex items-center gap-2 bg-white text-daraz font-bold text-sm px-5 py-2.5 rounded-xl hover:bg-orange-50 shadow transition"
            >
              <span>{user ? slide.ctaText : 'Login to Shop'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setSlideIdx((i) => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
                className="w-8 h-8 rounded-full bg-black/25 hover:bg-black/40 flex items-center justify-center cursor-pointer"
                aria-label="Previous slide"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setSlideIdx((i) => (i + 1) % HERO_SLIDES.length)}
                className="w-8 h-8 rounded-full bg-black/25 hover:bg-black/40 flex items-center justify-center cursor-pointer"
                aria-label="Next slide"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Dots */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
            {HERO_SLIDES.map((s, idx) => (
              <button
                key={s.id}
                onClick={() => setSlideIdx(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === slideIdx ? 'w-6 bg-white' : 'w-2 bg-white/40'
                }`}
                aria-label={`Slide ${idx + 1}`}
              />
            ))}
          </div>
        </div>

        {/* Right Wallet / Account Widget */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          {user ? (
            <>
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-daraz bg-daraz-light px-2.5 py-1 rounded-full">
                    {user.role === 'ADMIN' ? 'Admin' : 'Member Wallet'}
                  </span>
                  {user.bankSetupDone && (
                    <button
                      onClick={loadBalance}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-daraz hover:bg-slate-100 cursor-pointer"
                      title="Refresh balance"
                    >
                      <RefreshCw className={`w-4 h-4 ${loadingBal ? 'animate-spin' : ''}`} />
                    </button>
                  )}
                </div>

                <div className="mt-4">
                  <div className="text-xs text-slate-500">Signed in as</div>
                  <div className="font-bold text-slate-900 truncate">{user.name}</div>
                </div>

                {user.bankSetupDone ? (
                  <div className="mt-4 p-3.5 rounded-xl bg-gradient-to-br from-slate-900 to-slate-800 text-white">
                    <div className="flex items-center gap-1.5 text-xs text-slate-300">
                      <Wallet className="w-3.5 h-3.5 text-amber-400" />
                      <span>TrustBank Balance</span>
                    </div>
                    <div className="text-2xl font-extrabold mt-1">
                      {balance
                        ? `৳${Number(balance.balance).toLocaleString()}`
                        : loadingBal
                        ? '...'
                        : balError || 'Offline'}
                    </div>
                    {balance && (
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Acc #{balance.account_no}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    Link your bank account once to start placing orders.
                  </div>
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <Link
                  to={user.bankSetupDone ? '/products' : '/bank-setup'}
                  className="text-center text-xs font-semibold bg-daraz text-white py-2 rounded-xl hover:bg-daraz-dark transition"
                >
                  {user.bankSetupDone ? 'Buy Now' : 'Link Bank'}
                </Link>
                <Link
                  to="/orders"
                  className="text-center text-xs font-semibold bg-slate-100 text-slate-700 py-2 rounded-xl hover:bg-slate-200 transition"
                >
                  My Orders
                </Link>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="w-10 h-10 rounded-xl bg-daraz-light text-daraz flex items-center justify-center mb-3">
                  <Wallet className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900">Welcome to Daraz Lite</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Log in or register, link a demo bank account (e.g. <code>3001</code> /{' '}
                  <code>1111</code>), and buy our 3 live products.
                </p>
              </div>
              <div className="mt-4 space-y-2">
                <Link
                  to="/login"
                  className="block w-full text-center bg-daraz hover:bg-daraz-dark text-white font-semibold text-sm py-2.5 rounded-xl transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="block w-full text-center bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm py-2.5 rounded-xl transition"
                >
                  Create Account
                </Link>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Value Proposition Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { Icon: ShieldCheck, title: '100% Authentic', sub: 'Verified by Prime Supplier', color: 'text-emerald-600 bg-emerald-50' },
          { Icon: Landmark, title: 'TrustBank API', sub: 'Instant atomic payments', color: 'text-blue-600 bg-blue-50' },
          { Icon: Truck, title: 'Auto Fulfillment', sub: 'Live supplier dispatch', color: 'text-daraz bg-daraz-light' },
          { Icon: PackageCheck, title: 'Order Tracking', sub: 'Real-time status updates', color: 'text-purple-600 bg-purple-50' },
        ].map(({ Icon, title, sub, color }) => (
          <div key={title} className="bg-white rounded-xl border border-slate-200/80 px-4 py-3 flex items-center gap-3 shadow-xs">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-xs sm:text-sm text-slate-900">{title}</div>
              <div className="text-[11px] text-slate-500">{sub}</div>
            </div>
          </div>
        ))}
      </section>

      {/* Category Pills (mobile & quick filter) */}
      <section className="flex items-center gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => {
          const Icon = CAT_ICONS[cat.key] || LayoutGrid;
          const active = activeCat === cat.key;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCat(cat.key)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition cursor-pointer ${
                active
                  ? 'bg-daraz text-white border-daraz shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-daraz/50'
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
            className="shrink-0 text-xs font-semibold text-daraz hover:underline px-2 cursor-pointer"
          >
            Clear filter
          </button>
        )}
      </section>

      {/* Filtered View OR Section-Wise View */}
      {isFiltering ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">
              {searchQuery ? `Search results for "${searchQuery}"` : `${CATEGORIES.find((c) => c.key === activeCat)?.name}`}
              <span className="text-sm font-normal text-slate-500 ml-2">
                ({filteredItems.length} items)
              </span>
            </h2>
          </div>
          {filteredItems.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
              No matching products found.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredItems.map((item) => (
                <ProductCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Section 1: Live Buyable Products (3 Required Products) */}
          <section className="bg-gradient-to-br from-orange-50 via-white to-amber-50 rounded-2xl border border-orange-200/80 p-5 sm:p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-daraz">
                  <Sparkles className="w-4 h-4" />
                  Live Checkout Enabled · 3 Exclusive Products
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                  Available Now
                </h2>
              </div>
              <Link
                to="/products"
                className="inline-flex items-center gap-1.5 text-sm font-bold bg-daraz text-white px-4 py-2 rounded-xl hover:bg-daraz-dark transition shadow-sm"
              >
                <span>Open Cart &amp; Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {buyableProducts.map((item) => (
                <ProductCard key={item.id} item={item} />
              ))}
            </div>
          </section>

          {/* Section 2: Flash Sale with Countdown */}
          <section className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5 text-lg font-extrabold text-daraz">
                  <Zap className="w-5 h-5 fill-daraz" />
                  Flash Sale
                </span>
                <span className="hidden sm:inline text-xs font-semibold text-slate-500">
                  On Sale Now · Ending in
                </span>
                <div className="flex items-center gap-1 text-xs font-bold">
                  <span className="bg-daraz text-white px-2 py-1 rounded-md">{hrs}</span>
                  <span className="text-daraz">:</span>
                  <span className="bg-daraz text-white px-2 py-1 rounded-md">{mins}</span>
                  <span className="text-daraz">:</span>
                  <span className="bg-daraz text-white px-2 py-1 rounded-md">{secs}</span>
                </div>
              </div>
              <Link to="/products" className="text-xs sm:text-sm font-bold text-daraz border border-daraz px-3.5 py-1.5 rounded-lg hover:bg-daraz hover:text-white transition">
                SHOP ALL
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {flashItems.map((item) => (
                <ProductCard key={item.id} item={item} />
              ))}
            </div>
          </section>

          {/* Section 3: DarazMall */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Store className="w-5 h-5 text-daraz" />
                <h2 className="text-xl font-bold text-slate-900">DarazMall Official</h2>
                <span className="text-xs bg-slate-200 text-slate-700 font-semibold px-2.5 py-0.5 rounded-full">
                  Verified Brands
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {mallItems.map((item) => (
                <ProductCard key={item.id} item={item} />
              ))}
            </div>
          </section>

          {/* Section 4: Just For You */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">Just For You</h2>
              <span className="text-xs text-slate-500">Upcoming catalog previews</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {justForYouItems.map((item) => (
                <ProductCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
