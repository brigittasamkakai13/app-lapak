import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Expand, Play, ShieldCheck, ShoppingBag, Star, X } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { formatRupiah, getBillingLabel, getDiscountPercent, getEffectivePrice } from '../lib/pricing';
import type { AppChangelog, AppProduct, ReviewItem } from '../types/app';

type DetailTab = 'deskripsi' | 'perbandingan' | 'changelog' | 'ulasan';

export function AppDetailPage() {
  const { slug } = useParams();
  const { buyerToken } = useAuth();
  const [app, setApp] = useState<AppProduct | null>(null);
  const [changelogs, setChangelogs] = useState<AppChangelog[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [hasLicense, setHasLicense] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeShot, setActiveShot] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<DetailTab>('deskripsi');

  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    const headers: HeadersInit = buyerToken ? { Authorization: `Bearer ${buyerToken}` } : {};
    fetch(`/api/apps/${encodeURIComponent(slug)}`, { headers })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Aplikasi tidak ditemukan.'))))
      .then((data: { app: AppProduct; changelogs: AppChangelog[]; reviews: ReviewItem[]; hasLicense: boolean }) => {
        setApp(data.app);
        setChangelogs(data.changelogs ?? []);
        setReviews(data.reviews ?? []);
        setHasLicense(Boolean(data.hasLicense));
        setActiveShot(0);
        setLoading(false);
      })
      .catch(() => {
        setApp(null);
        setLoading(false);
      });
  }, [slug, buyerToken]);

  async function handleSubmitReview(e: FormEvent) {
    e.preventDefault();
    if (!app || !buyerToken || !commentInput.trim()) return;
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${buyerToken}`,
      },
      body: JSON.stringify({
        appSlug: app.slug,
        rating: ratingInput,
        comment: commentInput.trim(),
      }),
    });
    const data = (await res.json()) as { reviews?: ReviewItem[]; averageRating?: number; error?: string };
    if (res.ok && data.reviews) {
      setReviews(data.reviews);
      if (typeof data.averageRating === 'number') {
        setApp({ ...app, average_rating: data.averageRating });
      }
      setCommentInput('');
      setReviewMsg('Ulasan terverifikasi berhasil disimpan.');
    } else {
      setReviewMsg(data.error || 'Gagal mengirim ulasan.');
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFFDF9]">
        <Navbar />
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="h-80 animate-pulse rounded-3xl bg-[#FFE8EE]/60" />
        </div>
      </div>
    );
  }

  if (!app) {
    return (
      <div className="min-h-screen bg-[#FFFDF9]">
        <Navbar />
        <div className="mx-auto max-w-xl px-4 py-20 text-center">
          <h1 className="text-2xl font-extrabold text-[#2B1B22]">Aplikasi Tidak Ditemukan</h1>
          <Link to="/" className="mt-4 inline-block rounded-full bg-[#D92B4B] px-6 py-2.5 text-xs font-bold text-white">
            Kembali ke Katalog
          </Link>
        </div>
      </div>
    );
  }

  const gallery = app.screenshots.length > 0 ? app.screenshots : [app.thumbnail_url];
  const currentImg = gallery[activeShot] ?? app.thumbnail_url;
  const discountPct = getDiscountPercent(app.price, app.discount_price);
  const effectivePrice = getEffectivePrice(app);

  return (
    <div className="min-h-screen bg-[#FFFDF9] text-[#2B1B22]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8C6D78] hover:text-[#D92B4B]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke Katalog
        </Link>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Gallery + Tabs */}
          <div className="space-y-8 lg:col-span-8">
            <div className="overflow-hidden rounded-3xl border border-[#FAD2DC] bg-white p-3 shadow-[0_12px_32px_-8px_rgba(217,43,75,0.08)]">
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-[#FFE8EE]">
                <img
                  src={currentImg}
                  alt={`Screenshot ${app.title}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Perbesar gambar screenshot"
                  className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-[#FFFDF9]/90 px-3.5 py-1.5 text-xs font-bold text-[#2B1B22] backdrop-blur-md transition-colors hover:bg-white"
                >
                  <Expand className="h-3.5 w-3.5 text-[#D92B4B]" aria-hidden="true" />
                  Perbesar
                </button>
              </div>

              {gallery.length > 1 && (
                <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
                  {gallery.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setActiveShot(idx)}
                      aria-label={`Pilih gambar ${idx + 1}`}
                      className={`h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition-all ${
                        idx === activeShot ? 'border-[#D92B4B]' : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={url} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 4 Pill Navigation Tabs */}
            <div className="rounded-3xl border border-[#FAD2DC] bg-white p-6">
              <div className="flex flex-wrap gap-2 border-b border-[#FAD2DC]/70 pb-4" role="tablist">
                {(
                  [
                    ['deskripsi', 'Deskripsi'],
                    ['perbandingan', 'Demo vs Full'],
                    ['changelog', 'Riwayat Update'],
                    ['ulasan', `Ulasan (${reviews.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === key}
                    onClick={() => setActiveTab(key)}
                    className={`rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                      activeTab === key
                        ? 'bg-[#D92B4B] text-white'
                        : 'border border-[#FAD2DC] bg-[#FFFDF9] text-[#2B1B22] hover:bg-[#FFE8EE]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="pt-5">
                {activeTab === 'deskripsi' && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-extrabold text-[#2B1B22]">Tentang {app.title}</h2>
                    <p className="text-sm leading-relaxed text-[#8C6D78]">{app.description}</p>
                    <div className="rounded-2xl bg-[#D1FAE5] p-4 text-xs leading-relaxed text-[#065F46]">
                      <strong>Cara Kerja Try-Before-You-Buy:</strong> Klik “Buka &amp; Coba Gratis Sekarang” untuk mencoba langsung di browser tanpa perlu daftar akun. Data demo Anda otomatis terjaga saat Anda membuka Full Version.
                    </div>
                  </div>
                )}

                {activeTab === 'perbandingan' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#FAD2DC] text-xs font-bold text-[#8C6D78]">
                        <tr>
                          <th className="py-2.5 pr-4">Kemampuan Fitur</th>
                          <th className="py-2.5 px-4">Mode Demo Gratis</th>
                          <th className="py-2.5 pl-4 text-[#065F46]">Full Version</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#FAD2DC]/50">
                        {app.feature_comparison.map((row) => (
                          <tr key={row.feature}>
                            <td className="py-3 pr-4 font-semibold text-[#2B1B22]">{row.feature}</td>
                            <td className="py-3 px-4 text-xs text-[#8C6D78]">{row.demo_value}</td>
                            <td className="py-3 pl-4 text-xs font-bold text-[#065F46]">{row.full_value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {activeTab === 'changelog' && (
                  <div className="space-y-4">
                    {changelogs.length === 0 ? (
                      <p className="text-sm text-[#8C6D78]">Belum ada catatan rilis tambahan.</p>
                    ) : (
                      changelogs.map((log) => (
                        <div key={log.id} className="rounded-2xl border border-[#FAD2DC]/70 bg-[#FFFDF9] p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tabular text-xs font-bold text-[#D92B4B]">
                              Versi {log.version}
                            </span>
                            <span className="text-xs text-[#8C6D78] tabular-nums">
                              {new Date(log.released_at).toLocaleDateString('id-ID')}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm text-[#2B1B22]">{log.release_notes}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {activeTab === 'ulasan' && (
                  <div className="space-y-5">
                    {hasLicense && (
                      <form onSubmit={handleSubmitReview} className="rounded-2xl border border-[#FAD2DC] bg-[#FFE8EE]/35 p-4 space-y-3">
                        <div className="text-xs font-bold text-[#2B1B22]">Tulis Ulasan Pembeli Terverifikasi</div>
                        <div className="flex items-center gap-2">
                          <label htmlFor="rating-select" className="text-xs text-[#8C6D78]">Rating:</label>
                          <select
                            id="rating-select"
                            value={ratingInput}
                            onChange={(e) => setRatingInput(Number(e.target.value))}
                            className="rounded-full border border-[#FAD2DC] bg-white px-3 py-1 text-xs font-bold"
                          >
                            {[5, 4, 3, 2, 1].map((n) => (
                              <option key={n} value={n}>{n} Bintang</option>
                            ))}
                          </select>
                        </div>
                        <textarea
                          rows={2}
                          required
                          value={commentInput}
                          onChange={(e) => setCommentInput(e.target.value)}
                          placeholder="Bagikan pengalaman Anda menggunakan Full Version..."
                          className="w-full rounded-2xl border border-[#FAD2DC] bg-white p-3 text-sm"
                        />
                        <button
                          type="submit"
                          className="rounded-full bg-[#D92B4B] px-5 py-2 text-xs font-bold text-white hover:bg-[#B91C3C]"
                        >
                          Kirim Ulasan
                        </button>
                        {reviewMsg && <p className="text-xs font-semibold text-[#065F46]">{reviewMsg}</p>}
                      </form>
                    )}

                    {reviews.length === 0 ? (
                      <p className="text-sm text-[#8C6D78]">Belum ada ulasan pembeli.</p>
                    ) : (
                      reviews.map((rev) => (
                        <div key={rev.id} className="rounded-2xl border border-[#FAD2DC]/60 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-[#2B1B22]">{rev.author_name}</span>
                              {rev.verified_buyer && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-[11px] font-bold text-[#065F46]">
                                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                  Pembeli Terverifikasi
                                </span>
                              )}
                            </div>
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#D92B4B] tabular-nums">
                              <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                              {rev.rating}.0
                            </span>
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-[#8C6D78]">{rev.comment}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Sticky Purchase Module */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-3xl border border-[#FAD2DC] bg-white p-6 shadow-[0_12px_32px_-8px_rgba(217,43,75,0.08)]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#8C6D78]">
                <span>{app.category}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Versi {app.version}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums text-[#2B1B22]">
                  <Star className="h-3.5 w-3.5 fill-[#D92B4B] text-[#D92B4B]" aria-hidden="true" />
                  {app.average_rating.toFixed(1)}
                </span>
              </div>

              <h1 className="mt-2 text-2xl font-extrabold leading-tight text-[#2B1B22]">{app.title}</h1>
              <p className="mt-2 text-sm leading-relaxed text-[#8C6D78]">{app.tagline}</p>

              <div className="mt-5 border-t border-[#FAD2DC]/70 pt-5">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-3xl font-extrabold text-[#D92B4B] tabular-nums">
                    {formatRupiah(effectivePrice)}
                  </span>
                  {discountPct > 0 && (
                    <span className="text-sm text-[#8C6D78] line-through tabular-nums">
                      {formatRupiah(app.price)}
                    </span>
                  )}
                </div>
                <div className="mt-1 text-xs font-semibold text-[#8C6D78]">
                  Lisensi: {getBillingLabel(app.billing_type)} · Maks. 2 perangkat aktif
                </div>
              </div>

              <div className="mt-6 space-y-3">
                <Link
                  to={`/checkout/${app.slug}`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#D92B4B] px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#B91C3C]"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  Beli Full Version
                </Link>
                <Link
                  to={`/run/${app.slug}`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#FAD2DC] bg-[#FFE8EE]/50 px-6 py-3.5 text-sm font-bold text-[#2B1B22] transition-colors hover:bg-[#FFE8EE]"
                >
                  <Play className="h-4 w-4 text-[#D92B4B]" aria-hidden="true" />
                  Buka &amp; Coba Gratis Sekarang
                </Link>
              </div>

              <div className="mt-5 flex items-start gap-2.5 rounded-2xl bg-[#D1FAE5]/70 p-3.5 text-xs text-[#065F46]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  100% Produk Digital. Kode lisensi dikirim instan ke email dan akses langsung terbuka.
                </span>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1B22]/80 p-4 backdrop-blur-sm"
          onClick={() => setLightboxOpen(false)}
        >
          <div className="relative max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Tutup lightbox"
              className="absolute -top-3 -right-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#2B1B22] shadow"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={currentImg}
              alt={`Perbesaran ${app.title}`}
              referrerPolicy="no-referrer"
              className="max-h-[82vh] rounded-2xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
