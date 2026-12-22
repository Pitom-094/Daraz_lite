import { useState } from 'react';
import {
  Smartphone,
  Headphones,
  Watch,
  Laptop,
  Gamepad2,
  Camera,
  Tablet,
  Speaker,
  Keyboard,
  Zap,
  Mouse,
  Glasses,
  Package,
} from 'lucide-react';
import { PRODUCT_PHOTOS } from '../data/showcaseCatalog';

const STYLES = {
  'SKU-PHONE': { bg: 'from-orange-500 via-orange-600 to-amber-500', Icon: Smartphone, tag: 'In Stock' },
  'SKU-BUDS': { bg: 'from-sky-500 via-blue-600 to-indigo-600', Icon: Headphones, tag: 'In Stock' },
  'SKU-WATCH': { bg: 'from-emerald-500 via-teal-600 to-cyan-600', Icon: Watch, tag: 'In Stock' },
  'CS-LAPTOP': { bg: 'from-slate-700 to-slate-900', Icon: Laptop, tag: 'Coming Soon' },
  'CS-HEADSET': { bg: 'from-violet-500 to-purple-700', Icon: Headphones, tag: 'Coming Soon' },
  'CS-GAMEPAD': { bg: 'from-rose-500 to-pink-600', Icon: Gamepad2, tag: 'Coming Soon' },
  'CS-CAMERA': { bg: 'from-amber-500 to-red-600', Icon: Camera, tag: 'Coming Soon' },
  'CS-TABLET': { bg: 'from-cyan-500 to-blue-700', Icon: Tablet, tag: 'Coming Soon' },
  'CS-SPEAKER': { bg: 'from-fuchsia-500 to-purple-700', Icon: Speaker, tag: 'Coming Soon' },
  'CS-KB': { bg: 'from-zinc-700 to-zinc-900', Icon: Keyboard, tag: 'Coming Soon' },
  'CS-POWER': { bg: 'from-lime-500 to-emerald-700', Icon: Zap, tag: 'Coming Soon' },
  'CS-MOUSE': { bg: 'from-indigo-500 to-slate-800', Icon: Mouse, tag: 'Coming Soon' },
  'CS-BAND': { bg: 'from-teal-500 to-emerald-700', Icon: Watch, tag: 'Coming Soon' },
  'CS-PHONE2': { bg: 'from-blue-500 to-cyan-600', Icon: Smartphone, tag: 'Coming Soon' },
  'CS-VR': { bg: 'from-purple-600 to-indigo-900', Icon: Glasses, tag: 'Coming Soon' },
};

export default function ProductVisual({ sku, imageUrl, className = 'h-44', badge }) {
  const [imgFailed, setImgFailed] = useState(false);
  const cfg = STYLES[sku] || { bg: 'from-slate-500 to-slate-700', Icon: Package, tag: 'Item' };
  const Icon = cfg.Icon;
  const label = badge || cfg.tag;
  const isLive = label.toLowerCase().includes('buy') || label.toLowerCase().includes('stock') || label.toLowerCase().includes('active');
  const photoUrl = imageUrl || PRODUCT_PHOTOS[sku];

  return (
    <div
      className={`relative w-full ${className} rounded-2xl bg-gradient-to-br ${cfg.bg} flex items-center justify-center text-white overflow-hidden`}
    >
      {photoUrl && !imgFailed ? (
        <img
          src={photoUrl}
          alt={sku}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-500 ease-out"
        />
      ) : (
        <>
          <div className="absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/10" />
          <div className="absolute -left-4 -top-4 w-20 h-20 rounded-full bg-white/10" />
          <Icon className="w-14 h-14 drop-shadow-md" strokeWidth={1.6} />
        </>
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/30 via-transparent to-slate-950/15 pointer-events-none" />
      <span
        className={`absolute top-2.5 left-2.5 text-[10px] uppercase tracking-wider font-bold backdrop-blur-md px-2.5 py-1 rounded-full shadow-sm inline-flex items-center gap-1.5 ${
          isLive
            ? 'bg-emerald-500/90 text-white'
            : 'bg-slate-950/60 text-white/90'
        }`}
      >
        {isLive && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
        {label}
      </span>
    </div>
  );
}
