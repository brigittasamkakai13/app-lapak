import { Link } from 'react-router-dom';
import { Check, LockOpen, ShieldCheck, X } from 'lucide-react';
import { formatRupiah, getEffectivePrice } from '../lib/pricing';
import type { AppProduct } from '../types/app';

interface SweetPaywallModalProps {
  open: boolean;
  onClose: () => void;
  app: AppProduct;
  featureName: string;
}

export function SweetPaywallModal({
  open,
  onClose,
  app,
  featureName,
}: SweetPaywallModalProps) {
  if (!open) return null;

  const effectivePrice = getEffectivePrice(app);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paywall-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1B22]/35 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-lg rounded-3xl border border-[#FAD2DC] bg-[#FFFDF9]/95 p-6 shadow-[0_24px_64px_-12px_rgba(217,43,75,0.22)] backdrop-blur-md sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup jendela upgrade"
          className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#FAD2DC] bg-white text-[#8C6D78] transition-colors hover:text-[#2B1B22]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE8EE] px-3 py-1 text-xs font-bold text-[#D92B4B]">
          Fitur Full Version
        </span>

        <h2 id="paywall-title" className="mt-3 text-2xl font-extrabold text-[#2B1B22]">
          Buka Fitur “{featureName}”
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#8C6D78]">
          Kamu sedang mencoba <strong className="text-[#2B1B22]">{app.title}</strong> di Mode Demo. Lakukan pembayaran digital sekali klik untuk membuka seluruh kemampuan aplikasi secara instan.
        </p>

        <div className="mt-5 flex items-start gap-3 rounded-2xl bg-[#D1FAE5] p-4 text-[#065F46]">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div className="text-xs leading-relaxed">
            <strong className="block text-sm font-bold">Progresmu aman &amp; otomatis tersimpan</strong>
            Data dan pekerjaan yang baru saja kamu buat di Mode Demo tetap terjaga dan langsung terbawa saat Full Version aktif.
          </div>
        </div>

        {app.feature_comparison.length > 0 && (
          <ul className="mt-5 space-y-2 text-sm text-[#2B1B22]">
            {app.feature_comparison.slice(0, 4).map((row) => (
              <li key={row.feature} className="flex items-center justify-between gap-2 border-b border-[#FAD2DC]/50 pb-2 last:border-none">
                <span className="inline-flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-[#065F46]" aria-hidden="true" />
                  {row.feature}
                </span>
                <span className="text-xs font-bold text-[#065F46] whitespace-nowrap">{row.full_value}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="shrink-0">
            <div className="text-xs text-[#8C6D78]">Harga Lisensi</div>
            <div className="text-xl font-extrabold text-[#D92B4B] tabular-nums whitespace-nowrap">
              {formatRupiah(effectivePrice)}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#FAD2DC] bg-white px-4 py-2.5 text-xs font-bold text-[#2B1B22] whitespace-nowrap shrink-0 transition-colors hover:bg-[#FFE8EE]"
            >
              Lanjut Demo
            </button>
            <Link
              to={`/checkout/${app.slug}?unlock=1`}
              className="inline-flex items-center gap-2 rounded-full bg-[#D92B4B] px-5 py-2.5 text-xs font-bold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#B91C3C]"
            >
              <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Buka Full Version Sekarang
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
