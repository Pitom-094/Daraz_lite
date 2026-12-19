import { Smartphone, Headphones, Watch, Package } from 'lucide-react';

const STYLES = {
  'SKU-PHONE': {
    bg: 'from-orange-500 to-amber-500',
    Icon: Smartphone,
    tag: 'Flagship',
  },
  'SKU-BUDS': {
    bg: 'from-sky-500 to-indigo-500',
    Icon: Headphones,
    tag: 'Audio',
  },
  'SKU-WATCH': {
    bg: 'from-emerald-500 to-teal-600',
    Icon: Watch,
    tag: 'Wearable',
  },
};

export default function ProductVisual({ sku, className = 'h-44' }) {
  const cfg = STYLES[sku] || { bg: 'from-slate-500 to-slate-700', Icon: Package, tag: 'Item' };
  const Icon = cfg.Icon;

  return (
    <div
      className={`relative w-full ${className} rounded-xl bg-gradient-to-br ${cfg.bg} flex items-center justify-center text-white overflow-hidden`}
    >
      <div className="absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/10" />
      <div className="absolute -left-4 -top-4 w-20 h-20 rounded-full bg-white/10" />
      <Icon className="w-16 h-16 drop-shadow-md" strokeWidth={1.6} />
      <span className="absolute top-3 left-3 text-[11px] uppercase tracking-wider font-semibold bg-black/25 px-2.5 py-0.5 rounded-full">
        {cfg.tag}
      </span>
    </div>
  );
}
