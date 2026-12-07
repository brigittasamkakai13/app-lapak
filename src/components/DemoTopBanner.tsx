import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, LockOpen, Sparkles } from 'lucide-react';

interface DemoTopBannerProps {
  appSlug: string;
  appTitle: string;
  isFull: boolean;
  bannerText: string;
  licenseKey?: string;
}

export function DemoTopBanner({
  appSlug,
  appTitle,
  isFull,
  bannerText,
  licenseKey,
}: DemoTopBannerProps) {
  return (
    <div
      className={`border-b px-4 py-2.5 sm:px-6 ${
        isFull
          ? 'border-[#A7F3D0] bg-[#ECFDF5]'
          : 'border-[#FAD2DC] bg-[#FFE8EE]'
      }`}
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to={`/app/${appSlug}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#FAD2DC] bg-white px-3 py-1 text-xs font-semibold text-[#2B1B22] transition-colors hover:bg-[#FFFDF9] whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Detail
          </Link>

          {isFull ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-bold text-[#065F46] whitespace-nowrap">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Full Version Aktif
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#D92B4B] border border-[#FAD2DC] whitespace-nowrap">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Mode Demo
            </span>
          )}

          <span className="text-xs font-bold text-[#2B1B22]">{appTitle}</span>
          <span className="hidden lg:inline text-xs text-[#8C6D78]">
            {isFull
              ? `Lisensi aktif (${licenseKey || 'Terverifikasi'}) — Semua fitur terbuka & progres tersimpan otomatis.`
              : bannerText}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {isFull ? (
            <Link
              to="/dashboard/library"
              className="rounded-full bg-[#065F46] px-4 py-1.5 text-xs font-bold text-white whitespace-nowrap transition-opacity hover:opacity-90"
            >
              Lihat Koleksi Saya
            </Link>
          ) : (
            <Link
              to={`/checkout/${appSlug}?unlock=1`}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D92B4B] px-4 py-1.5 text-xs font-bold text-white whitespace-nowrap transition-colors hover:bg-[#B91C3C]"
            >
              <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Buka Full
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
