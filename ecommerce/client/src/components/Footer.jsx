import { Link } from 'react-router-dom';
import { ShieldCheck, Truck, Landmark, ShoppingBag } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 mt-14">
      <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <div className="flex items-center gap-2 text-white font-bold text-lg mb-3">
            <ShoppingBag className="w-5 h-5 text-daraz" />
            <span>Daraz Lite</span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            CSE-446 Web Engineering Lab 5 Project — Multi-organisation e-commerce ecosystem powered
            by independent E-commerce, Bank, and Supplier APIs.
          </p>
        </div>

        <div>
          <h4 className="text-white font-semibold text-sm mb-3">Customer Care</h4>
          <ul className="space-y-1.5 text-xs text-slate-400">
            <li><Link to="/products" className="hover:text-white">Buy Live Products</Link></li>
            <li><Link to="/orders" className="hover:text-white">Track My Orders</Link></li>
            <li><Link to="/account" className="hover:text-white">Bank Balance &amp; Account</Link></li>
            <li><Link to="/bank-setup" className="hover:text-white">Link Bank Account</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-semibold text-sm mb-3">Partner Organisations</h4>
          <ul className="space-y-1.5 text-xs text-slate-400">
            <li>
              <a href="http://localhost:4001" target="_blank" rel="noreferrer" className="hover:text-white">
                TrustBank Dashboard (:4001)
              </a>
            </li>
            <li>
              <a href="http://localhost:4002" target="_blank" rel="noreferrer" className="hover:text-white">
                Prime Supplier Dashboard (:4002)
              </a>
            </li>
            <li>
              <a href="http://localhost:4000/api/health" target="_blank" rel="noreferrer" className="hover:text-white">
                E-commerce API Health (:4000)
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-semibold text-sm mb-3">Verified Ecosystem</h4>
          <div className="space-y-2 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <Landmark className="w-4 h-4 text-daraz shrink-0" />
              <span>Atomic TrustBank Transfers</span>
            </div>
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Automated Supplier Fulfillment</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
              <span>Single-Use Payment Vouchers</span>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-800 py-4 px-4 text-center text-xs text-slate-500">
        Daraz Lite © 2026 · Built with Node.js, Express, MySQL &amp; React
      </div>
    </footer>
  );
}
