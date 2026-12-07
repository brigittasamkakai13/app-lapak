import { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { AppCard } from '../components/AppCard';
import { Navbar } from '../components/Navbar';
import { getDiscountPercent, getEffectivePrice } from '../lib/pricing';
import type { AppProduct } from '../types/app';

const CATEGORIES = [
  'Semua Menu',
  'Produktivitas',
  'Edukasi',
  'Tools Kreatif',
  'Keuangan',
  'Game & Hobi',
] as const;

type QuickFilter = 'all' | 'demo' | 'one_time' | 'promo';
type SortOption = 'bestseller' | 'rating' | 'price_asc' | 'price_desc';

export function HomePage() {
  const [apps, setApps] = useState<AppProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('Semua Menu');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('bestseller');

  useEffect(() => {
    let active = true;
    fetch('/api/apps')
      .then((res) => {
        if (!res.ok) throw new Error('Gagal memuat katalog aplikasi.');
        return res.json() as Promise<{ apps: AppProduct[] }>;
      })
      .then((data) => {
        if (active) {
          setApps(data.apps ?? []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Terjadi kesalahan jaringan.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = apps.filter((item) => {
      if (category !== 'Semua Menu' && item.category !== category) return false;
      if (quickFilter === 'one_time' && item.billing_type !== 'one_time') return false;
      if (quickFilter === 'promo' && getDiscountPercent(item.price, item.discount_price) <= 0) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.tagline} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'bestseller') return b.total_sales - a.total_sales;
      if (sortBy === 'rating') return b.average_rating - a.average_rating;
      if (sortBy === 'price_asc') return getEffectivePrice(a) - getEffectivePrice(b);
      return getEffectivePrice(b) - getEffectivePrice(a);
    });
  }, [apps, category, quickFilter, search, sortBy]);

  return (
    <div className="min-h-screen bg-[#FFFDF9] text-[#2B1B22]">
      <Navbar />

      <main>
        {/* Hero Section */}
        <section className="border-b border-[#FAD2DC] bg-gradient-to-b from-[#FFFDF9] to-[#FFE8EE]">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-xs font-bold tracking-wide text-[#D92B4B]">
                100% Aplikasi Web Interaktif · Coba Gratis Tanpa Login
              </p>
              <h1 className="mt-3 text-balance text-3xl font-extrabold tracking-tight text-[#2B1B22] sm:text-5xl sm:leading-[1.15]">
                Cicipi Fitur Gratisnya, Buka Rasa Penuhnya Sekali Klik.
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#8C6D78]">
                Uji coba setiap aplikasi langsung di browser Anda sebelum membeli. Begitu pembayaran digital lunas, akses Full Version langsung terbuka dan progres kerja demo tetap terjaga.
              </p>

              <div className="mx-auto mt-8 max-w-xl">
                <label htmlFor="catalog-search" className="sr-only">
                  Cari aplikasi web
                </label>
                <div className="relative flex items-center">
                  <Search
                    className="pointer-events-none absolute left-5 h-4 w-4 text-[#8C6D78]"
                    aria-hidden="true"
                  />
                  <input
                    id="catalog-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari aplikasi kasir, desain poster, kuis, atau planner..."
                    className="w-full rounded-full border border-[#FAD2DC] bg-white py-3.5 pr-5 pl-12 text-sm text-[#2B1B22] shadow-[0_12px_32px_-8px_rgba(217,43,75,0.12)] placeholder:text-[#8C6D78] focus:border-[#D92B4B] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Catalog & Filters */}
        <section id="katalog" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="flex flex-col gap-4">
            {/* Category Pills */}
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter kategori aplikasi">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#D92B4B] text-white'
                        : 'border border-[#FAD2DC] bg-white text-[#2B1B22] hover:bg-[#FFE8EE]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Quick Filters & Sort */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FAD2DC]/70 pb-5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQuickFilter(quickFilter === 'demo' ? 'all' : 'demo')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    quickFilter === 'demo'
                      ? 'bg-[#D1FAE5] text-[#065F46]'
                      : 'border border-[#FAD2DC] bg-white text-[#8C6D78] hover:text-[#2B1B22]'
                  }`}
                >
                  Bisa Coba Demo
                </button>
                <button
                  type="button"
                  onClick={() => setQuickFilter(quickFilter === 'one_time' ? 'all' : 'one_time')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    quickFilter === 'one_time'
                      ? 'bg-[#FFE8EE] text-[#D92B4B]'
                      : 'border border-[#FAD2DC] bg-white text-[#8C6D78] hover:text-[#2B1B22]'
                  }`}
                >
                  Beli Putus (Selamanya)
                </button>
                <button
                  type="button"
                  onClick={() => setQuickFilter(quickFilter === 'promo' ? 'all' : 'promo')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    quickFilter === 'promo'
                      ? 'bg-[#D92B4B] text-white'
                      : 'border border-[#FAD2DC] bg-white text-[#8C6D78] hover:text-[#2B1B22]'
                  }`}
                >
                  Sedang Promo
                </button>
              </div>

              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#8C6D78]" aria-hidden="true" />
                <label htmlFor="sort-apps" className="text-xs font-semibold text-[#8C6D78]">
                  Urutkan:
                </label>
                <select
                  id="sort-apps"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="rounded-full border border-[#FAD2DC] bg-white px-4 py-1.5 text-xs font-bold text-[#2B1B22] focus:border-[#D92B4B] focus:outline-none"
                >
                  <option value="bestseller">Paling Laris</option>
                  <option value="rating">Rating Tertinggi</option>
                  <option value="price_asc">Harga Terendah</option>
                  <option value="price_desc">Harga Tertinggi</option>
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-96 animate-pulse rounded-3xl border border-[#FAD2DC] bg-[#FFE8EE]/40"
                />
              ))}
            </div>
          ) : error ? (
            <div className="mt-8 rounded-3xl border border-[#FAD2DC] bg-[#FFE8EE] p-8 text-center text-sm font-semibold text-[#D92B4B]">
              {error}
            </div>
          ) : filteredApps.length === 0 ? (
            <div className="mt-8 rounded-3xl border border-[#FAD2DC] bg-white p-10 text-center">
              <p className="text-base font-bold text-[#2B1B22]">Belum ada aplikasi yang cocok</p>
              <p className="mt-1 text-sm text-[#8C6D78]">
                Coba ubah kata kunci pencarian atau pilih kategori lain.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategory('Semua Menu');
                  setQuickFilter('all');
                }}
                className="mt-4 rounded-full bg-[#D92B4B] px-5 py-2 text-xs font-bold text-white"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredApps.map((item) => (
                <AppCard key={item.id} app={item} />
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="mt-12 border-t border-[#FAD2DC] bg-[#FFFDF9] py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#8C6D78] sm:px-6">
          <span>© 2026 AppLapak · Marketplace Aplikasi Web Interaktif</span>
          <span>100% Pengiriman Digital Instan · Tanpa Ongkos Kirim</span>
        </div>
      </footer>
    </div>
  );
}
