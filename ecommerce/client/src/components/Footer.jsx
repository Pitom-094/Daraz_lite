import { Link } from 'react-router-dom';
import { ShieldCheck, Truck, Landmark, ShoppingBag, ArrowUpRight } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-slate-950 text-slate-300 mt-16 border-t border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 text-white font-extrabold text-xl">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#f85606] to-[#ff8c3b] flex items-center justify-center shadow-lg shadow-orange-500/20">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <span>
              Daraz<span className="text-daraz">Lite</span>
            </span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
            Modern multi-organisation electronics marketplace powered by independent E-commerce,
            TrustBank, and Prime Supplier microservices over HTTP APIs.
          </p>
        </div>

        <div>
          <h4 className="text-white font-semibold text-xs uppercase tracking-wider mb-4">Marketplace</h4>
          <ul className="space-y-2.5 text-xs text-slate-400">
            <li><Link to="/products" className="hover:text-white transition">Shop Live Products</Link></li>
            <li><Link to="/orders" className="hover:text-white transition">Track My Orders</Link></li>
            <li><Link to="/account" className="hover:text-white transition">Wallet &amp; Bank Balance</Link></li>
            <li><Link to="/bank-setup" className="hover:text-white transition">Manage Bank Account</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-semibold text-xs uppercase tracking-wider mb-4">Connected Services</h4>
          <ul className="space-y-2.5 text-xs text-slate-400">
            <li>
              <a href="http://localhost:4001" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-white transition">
                TrustBank Dashboard <ArrowUpRight className="w-3 h-3" />
              </a>
            </li>
            <li>
              <a href="http://localhost:4002" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-white transition">
                Prime Supplier Portal <ArrowUpRight className="w-3 h-3" />
              </a>
            </li>
            <li>
              <a href="http://localhost:4000/api/health" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-white transition">
                E-commerce API Status <ArrowUpRight className="w-3 h-3" />
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-semibold text-xs uppercase tracking-wider mb-4">Trust &amp; Architecture</h4>
          <div className="space-y-3 text-xs text-slate-400">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                <Landmark className="w-3.5 h-3.5 text-daraz" />
              </div>
              <span>Atomic Idempotent Bank Transfers</span>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                <Truck className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <span>Automated Supplier Fulfillment</span>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
              </div>
              <span>Single-Use Payment Vouchers</span>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-800/80 py-5 px-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>© 2026 Daraz Lite · CSE-446 Web Engineering Lab 5</span>
          <span>Powered by Node.js Cluster, MySQL 8 &amp; React</span>
        </div>
      </div>
    </footer>
  );
}
