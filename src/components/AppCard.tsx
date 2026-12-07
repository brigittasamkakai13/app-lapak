import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, ShoppingBag, Star } from 'lucide-react';
import { formatRupiah, getBillingLabel, getDiscountPercent, getEffectivePrice } from '../lib/pricing';
import type { AppProduct } from '../types/app';

interface AppCardProps {
  app: AppProduct;
}

export function AppCard({ app }: AppCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const discountPct = getDiscountPercent(app.price, app.discount_price);
  const effectivePrice = getEffectivePrice(app);

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-[#FAD2DC] bg-white shadow-[0_12px_32px_-8px_rgba(217,43,75,0.08)] transition-transform duration-200 hover:-translate-y-0.5">
      <Link to={`/app/${app.slug}`} className="relative block aspect-[16/10] overflow-hidden bg-[#FFE8EE]">
        {!imgFailed ? (
          <img
            src={app.thumbnail_url}
            alt={`Pratinjau aplikasi ${app.title}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#FFE8EE] to-[#FFFDF9] p-6 text-center">
            <span className="text-sm font-bold text-[#2B1B22]">{app.title}</span>
            <span className="mt-1 text-xs text-[#8C6D78]">{app.category}</span>
          </div>
        )}

        <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-bold text-[#065F46] whitespace-nowrap">
          <Play className="h-3 w-3 fill-current" aria-hidden="true" />
          Bisa Coba Demo
        </span>

        {discountPct > 0 && (
          <span className="absolute top-3 right-3 rounded-full bg-[#D92B4B] px-3 py-1 text-xs font-bold text-white tabular-nums whitespace-nowrap">
            Hemat {discountPct}%
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2 text-xs font-medium text-[#8C6D78]">
          <span>{app.category}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 tabular-nums text-[#2B1B22]">
            <Star className="h-3.5 w-3.5 fill-[#D92B4B] text-[#D92B4B]" aria-hidden="true" />
            {app.average_rating.toFixed(1)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{app.total_sales} terjual</span>
        </div>

        <Link
          to={`/app/${app.slug}`}
          className="mt-2 text-lg font-bold leading-snug text-[#2B1B22] transition-colors hover:text-[#D92B4B]"
        >
          {app.title}
        </Link>

        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#8C6D78]">
          {app.tagline}
        </p>

        <div className="mt-auto pt-4">
          <div className="flex items-baseline justify-between gap-2 border-t border-[#FAD2DC]/70 pt-3">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-extrabold text-[#D92B4B] tabular-nums">
                {formatRupiah(effectivePrice)}
              </span>
              {discountPct > 0 && (
                <span className="text-xs font-medium text-[#8C6D78] line-through tabular-nums">
                  {formatRupiah(app.price)}
                </span>
              )}
            </div>
            <span className="text-xs font-medium text-[#8C6D78] whitespace-nowrap">
              {getBillingLabel(app.billing_type)}
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-2.5">
            <Link
              to={`/run/${app.slug}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2.5 text-xs font-bold text-[#2B1B22] whitespace-nowrap transition-colors hover:bg-[#FFE8EE]"
            >
              <Play className="h-3.5 w-3.5 text-[#D92B4B]" aria-hidden="true" />
              Coba Gratis
            </Link>
            <Link
              to={`/checkout/${app.slug}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#D92B4B] px-4 py-2.5 text-xs font-bold text-white whitespace-nowrap transition-colors hover:bg-[#B91C3C]"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              Beli Full
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
