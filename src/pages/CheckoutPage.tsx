import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Copy, CreditCard, LockOpen, Mail, QrCode, ShieldCheck, Smartphone, Tag } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { formatRupiah, getBillingLabel, getEffectivePrice } from '../lib/pricing';
import type { AppProduct, OrderRecord, PaymentMethod, UserLicense } from '../types/app';

const PAYMENT_OPTIONS: { id: PaymentMethod; label: string; desc: string }[] = [
  { id: 'qris', label: 'QRIS Instan', desc: 'Scan dari semua aplikasi e-wallet & m-banking' },
  { id: 'gopay', label: 'GoPay / E-Wallet', desc: 'Konfirmasi instan dari aplikasi Gojek' },
  { id: 'dana_ovo', label: 'DANA / OVO', desc: 'Pembayaran digital tanpa biaya admin' },
  { id: 'va_bank', label: 'Virtual Account Bank', desc: 'BCA, Mandiri, BNI, BRI otomatis terverifikasi' },
];

function QrisMatrixSvg({ seed }: { seed: string }) {
  const cells: boolean[] = [];
  for (let i = 0; i < 121; i++) {
    const ch = seed.charCodeAt(i % seed.length);
    cells.push(((ch * (i + 7)) % 5) < 2);
  }
  return (
    <svg viewBox="0 0 110 110" className="mx-auto h-44 w-44 rounded-2xl border border-[#FAD2DC] bg-white p-3" aria-label="Kode QRIS Pembayaran">
      {cells.map((filled, idx) => {
        const x = (idx % 11) * 10;
        const y = Math.floor(idx / 11) * 10;
        const inFinder =
          (x < 30 && y < 30) || (x >= 80 && y < 30) || (x < 30 && y >= 80);
        if (inFinder) return null;
        return filled ? <rect key={idx} x={x} y={y} width="8" height="8" rx="1.5" fill="#2B1B22" /> : null;
      })}
      <rect x="2" y="2" width="24" height="24" rx="4" fill="none" stroke="#D92B4B" strokeWidth="4" />
      <rect x="10" y="10" width="8" height="8" rx="1.5" fill="#2B1B22" />
      <rect x="84" y="2" width="24" height="24" rx="4" fill="none" stroke="#D92B4B" strokeWidth="4" />
      <rect x="92" y="10" width="8" height="8" rx="1.5" fill="#2B1B22" />
      <rect x="2" y="84" width="24" height="24" rx="4" fill="none" stroke="#D92B4B" strokeWidth="4" />
      <rect x="10" y="92" width="8" height="8" rx="1.5" fill="#2B1B22" />
    </svg>
  );
}

export function CheckoutPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const fromUnlock = searchParams.get('unlock') === '1';
  const { setBuyerSession } = useAuth();

  const [app, setApp] = useState<AppProduct | null>(null);
  const [loading, setLoading] = useState(true);

  const [buyerName, setBuyerName] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [calc, setCalc] = useState<{ subtotal: number; discountAmount: number; total: number } | null>(null);

  const [pendingOrder, setPendingOrder] = useState<OrderRecord | null>(null);
  const [checkoutToken, setCheckoutToken] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [copiedNominal, setCopiedNominal] = useState(false);

  const [paidLicense, setPaidLicense] = useState<UserLicense | null>(null);
  const [emailHtmlPreview, setEmailHtmlPreview] = useState<string | null>(null);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    fetch(`/api/apps/${encodeURIComponent(slug)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Aplikasi tidak ditemukan.'))))
      .then((data: { app: AppProduct }) => {
        setApp(data.app);
        const eff = getEffectivePrice(data.app);
        setCalc({ subtotal: eff, discountAmount: 0, total: eff });
        setLoading(false);
      })
      .catch(() => {
        setApp(null);
        setLoading(false);
      });
  }, [slug]);

  useEffect(() => {
    if (!pendingOrder || paidLicense) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pendingOrder, paidLicense]);

  async function handleApplyPromo() {
    if (!app) return;
    setPromoFeedback(null);
    const res = await fetch('/api/checkout/validate-promo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appSlug: app.slug, promoCode: promoInput }),
    });
    const data = (await res.json()) as {
      subtotal: number;
      discountAmount: number;
      total: number;
      promoValid: boolean;
      promoMessage?: string;
    };
    setCalc({ subtotal: data.subtotal, discountAmount: data.discountAmount, total: data.total });
    setPromoFeedback(data.promoMessage || null);
    if (data.promoValid) {
      setAppliedPromo(promoInput.trim().toUpperCase());
    } else {
      setAppliedPromo('');
    }
  }

  async function handleCreateOrder(e: FormEvent) {
    e.preventDefault();
    if (!app) return;
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/checkout/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appSlug: app.slug,
          buyerName,
          buyerEmail,
          paymentMethod,
          promoCode: appliedPromo || promoInput,
        }),
      });
      const data = (await res.json()) as {
        order?: OrderRecord;
        checkoutToken?: string;
        error?: string;
      };
      if (!res.ok || !data.order || !data.checkoutToken) {
        setErrorMsg(data.error || 'Gagal membuat pesanan digital.');
        return;
      }
      setPendingOrder(data.order);
      setCheckoutToken(data.checkoutToken);
      setSecondsLeft(15 * 60);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSimulatePaid() {
    if (!pendingOrder || !checkoutToken) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/checkout/simulate-paid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceNumber: pendingOrder.invoice_number,
          checkoutToken,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        order?: OrderRecord;
        license?: UserLicense;
        buyerToken?: string;
        emailPreview?: { html: string } | null;
        error?: string;
      };
      if (!res.ok || !data.license || !data.buyerToken) {
        setErrorMsg(data.error || 'Simulasi pembayaran gagal.');
        return;
      }
      setBuyerSession(data.buyerToken, pendingOrder.buyer_email);
      setPaidLicense(data.license);
      if (data.order) setPendingOrder(data.order);
      if (data.emailPreview?.html) setEmailHtmlPreview(data.emailPreview.html);
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyNominal() {
    if (!pendingOrder) return;
    void navigator.clipboard?.writeText(String(pendingOrder.amount_total));
    setCopiedNominal(true);
    setTimeout(() => setCopiedNominal(false), 2000);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFFDF9]">
        <Navbar />
        <div className="mx-auto max-w-4xl px-4 py-12 text-sm text-[#8C6D78]">Memuat halaman checkout...</div>
      </div>
    );
  }

  if (!app) {
    return (
      <div className="min-h-screen bg-[#FFFDF9]">
        <Navbar />
        <div className="mx-auto max-w-xl px-4 py-16 text-center">
          <h1 className="text-xl font-bold text-[#2B1B22]">Aplikasi tidak ditemukan</h1>
          <Link to="/" className="mt-4 inline-block rounded-full bg-[#D92B4B] px-5 py-2 text-xs font-bold text-white">
            Kembali ke Katalog
          </Link>
        </div>
      </div>
    );
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="min-h-screen bg-[#FFFDF9] text-[#2B1B22]">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Link
          to={fromUnlock ? `/run/${app.slug}` : `/app/${app.slug}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8C6D78] hover:text-[#D92B4B]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {fromUnlock ? 'Kembali ke Workspace Demo' : 'Kembali ke Detail Aplikasi'}
        </Link>

        {paidLicense ? (
          /* Success Celebration Screen */
          <section className="mx-auto mt-8 max-w-2xl rounded-3xl border border-[#A7F3D0] bg-[#ECFDF5] p-8 text-center shadow-[0_12px_32px_-8px_rgba(6,95,70,0.12)]">
            <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#D1FAE5] text-[#065F46]">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold text-[#065F46] sm:text-3xl">
              Pembayaran Lunas! Full Version Aktif
            </h1>
            <p className="mt-2 text-sm text-[#065F46]/90">
              Invoice digital dan kode lisensi untuk <strong>{app.title}</strong> telah dikirim ke <strong>{pendingOrder?.buyer_email}</strong>.
            </p>

            <div className="mt-6 rounded-2xl border border-[#A7F3D0] bg-white p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#8C6D78]">Kode Lisensi Aktif</div>
              <div className="mt-1 font-mono-tabular text-2xl font-extrabold tracking-widest text-[#065F46]">
                {paidLicense.license_key}
              </div>
              <div className="mt-1 text-xs text-[#8C6D78]">
                Invoice {pendingOrder?.invoice_number} · {getBillingLabel(app.billing_type)}
              </div>
            </div>

            <div className="mt-4 rounded-2xl bg-[#D1FAE5] p-3.5 text-xs font-semibold text-[#065F46]">
              Progres kerja yang kamu buat saat Mode Demo otomatis tersimpan dan siap dilanjutkan di Full Version.
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={`/run/${app.slug}`}
                className="inline-flex items-center gap-2 rounded-full bg-[#D92B4B] px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#B91C3C]"
              >
                <LockOpen className="h-4 w-4" aria-hidden="true" />
                Buka Full Aplikasi Sekarang
              </Link>
              <Link
                to="/dashboard/library"
                className="rounded-full border border-[#A7F3D0] bg-white px-5 py-3.5 text-sm font-bold text-[#065F46]"
              >
                Lihat Koleksi Saya
              </Link>
              {emailHtmlPreview && (
                <button
                  type="button"
                  onClick={() => setShowEmailModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#FAD2DC] bg-white px-4 py-3.5 text-xs font-bold text-[#2B1B22]"
                >
                  <Mail className="h-3.5 w-3.5 text-[#D92B4B]" />
                  Pratinjau Email Lisensi
                </button>
              )}
            </div>
          </section>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left Column: Express Form or QRIS Payment Screen */}
            <div className="lg:col-span-7">
              {!pendingOrder ? (
                <form
                  onSubmit={handleCreateOrder}
                  className="space-y-6 rounded-3xl border border-[#FAD2DC] bg-white p-6 shadow-[0_12px_32px_-8px_rgba(217,43,75,0.08)] sm:p-8"
                >
                  <div>
                    <h1 className="text-2xl font-extrabold text-[#2B1B22]">Checkout Digital Kilat</h1>
                    <p className="mt-1 text-sm text-[#8C6D78]">
                      Produk dikirim 100% secara digital melalui email dan langsung aktif di browser tanpa pengiriman fisik.
                    </p>
                  </div>

                  {errorMsg && (
                    <div className="rounded-2xl border border-[#FAD2DC] bg-[#FFE8EE] px-4 py-3 text-xs font-bold text-[#D92B4B]">
                      {errorMsg}
                    </div>
                  )}

                  <div className="space-y-4">
                    <div>
                      <label htmlFor="buyer-name" className="block text-xs font-bold text-[#2B1B22]">
                        Nama Lengkap
                      </label>
                      <input
                        id="buyer-name"
                        type="text"
                        required
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        placeholder="Contoh: Nadia Kusuma"
                        className="mt-1.5 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-5 py-3 text-sm text-[#2B1B22] focus:border-[#D92B4B] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="buyer-email" className="block text-xs font-bold text-[#2B1B22]">
                        Alamat Email Aktif (Untuk Pengiriman Invoice &amp; Kode Lisensi)
                      </label>
                      <input
                        id="buyer-email"
                        type="email"
                        required
                        value={buyerEmail}
                        onChange={(e) => setBuyerEmail(e.target.value)}
                        placeholder="nadia@contoh.id"
                        className="mt-1.5 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-5 py-3 text-sm text-[#2B1B22] focus:border-[#D92B4B] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold text-[#2B1B22]">Pilih Metode Pembayaran Digital</div>
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {PAYMENT_OPTIONS.map((opt) => {
                        const selected = paymentMethod === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setPaymentMethod(opt.id)}
                            className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-colors ${
                              selected
                                ? 'border-[#D92B4B] bg-[#FFE8EE]/50'
                                : 'border-[#FAD2DC] bg-[#FFFDF9] hover:bg-[#FFE8EE]/25'
                            }`}
                          >
                            <div className="flex items-center gap-2 text-xs font-bold text-[#2B1B22]">
                              {opt.id === 'qris' ? (
                                <QrCode className="h-4 w-4 text-[#D92B4B]" aria-hidden="true" />
                              ) : opt.id === 'va_bank' ? (
                                <CreditCard className="h-4 w-4 text-[#D92B4B]" aria-hidden="true" />
                              ) : (
                                <Smartphone className="h-4 w-4 text-[#D92B4B]" aria-hidden="true" />
                              )}
                              {opt.label}
                            </div>
                            <span className="mt-1 text-[11px] text-[#8C6D78]">{opt.desc}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-full bg-[#D92B4B] px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#B91C3C] disabled:opacity-50"
                  >
                    {submitting ? 'Membuat Pesanan...' : 'Buat Pesanan & Bayar Instan'}
                  </button>
                </form>
              ) : (
                /* QRIS / Payment Confirmation View */
                <div className="space-y-5 rounded-3xl border border-[#FAD2DC] bg-white p-6 text-center shadow-[0_12px_32px_-8px_rgba(217,43,75,0.08)] sm:p-8">
                  <div className="flex items-center justify-between border-b border-[#FAD2DC]/70 pb-4 text-left">
                    <div>
                      <div className="text-xs font-semibold text-[#8C6D78]">Invoice Digital</div>
                      <div className="font-mono-tabular text-sm font-extrabold text-[#2B1B22]">
                        {pendingOrder.invoice_number}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-semibold text-[#8C6D78]">Batas Waktu</div>
                      <div className="font-mono-tabular text-sm font-extrabold text-[#D92B4B]">
                        {mm}:{ss}
                      </div>
                    </div>
                  </div>

                  <QrisMatrixSvg seed={pendingOrder.invoice_number} />

                  <div>
                    <div className="text-xs font-semibold text-[#8C6D78]">Total Pembayaran Digital</div>
                    <div className="mt-1 flex items-center justify-center gap-2">
                      <span className="text-2xl font-extrabold text-[#D92B4B] tabular-nums">
                        {formatRupiah(pendingOrder.amount_total)}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyNominal}
                        className="inline-flex items-center gap-1 rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-3 py-1 text-xs font-bold text-[#2B1B22]"
                      >
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        {copiedNominal ? 'Tersalin' : 'Salin'}
                      </button>
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="rounded-2xl bg-[#FFE8EE] p-3 text-xs font-bold text-[#D92B4B]">
                      {errorMsg}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSimulatePaid}
                    className="w-full rounded-full bg-[#065F46] px-6 py-3.5 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {submitting ? 'Memverifikasi Pembayaran...' : 'Simulasikan Pembayaran Lunas (Mode Testing)'}
                  </button>
                </div>
              )}
            </div>

            {/* Right Column: Summary + Promo */}
            <aside className="lg:col-span-5">
              <div className="rounded-3xl border border-[#FAD2DC] bg-white p-6 shadow-[0_12px_32px_-8px_rgba(217,43,75,0.08)]">
                <div className="flex items-center gap-3.5">
                  <img
                    src={app.thumbnail_url}
                    alt={app.title}
                    referrerPolicy="no-referrer"
                    className="h-16 w-24 rounded-2xl object-cover bg-[#FFE8EE]"
                  />
                  <div>
                    <div className="text-xs font-semibold text-[#8C6D78]">{app.category}</div>
                    <h2 className="text-base font-extrabold text-[#2B1B22]">{app.title}</h2>
                    <div className="text-xs text-[#8C6D78]">{getBillingLabel(app.billing_type)}</div>
                  </div>
                </div>

                {!pendingOrder && (
                  <div className="mt-5 border-t border-[#FAD2DC]/70 pt-5">
                    <label htmlFor="promo-code" className="flex items-center gap-1.5 text-xs font-bold text-[#2B1B22]">
                      <Tag className="h-3.5 w-3.5 text-[#D92B4B]" aria-hidden="true" />
                      Kode Promo (Coba: MANIS20 atau VELVET10K)
                    </label>
                    <div className="mt-2 flex gap-2">
                      <input
                        id="promo-code"
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value)}
                        placeholder="MANIS20"
                        className="flex-1 rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2 text-xs font-bold uppercase text-[#2B1B22] focus:border-[#D92B4B] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleApplyPromo}
                        className="rounded-full border border-[#FAD2DC] bg-[#FFE8EE] px-4 py-2 text-xs font-bold text-[#D92B4B] hover:bg-[#D92B4B] hover:text-white transition-colors"
                      >
                        Pakai
                      </button>
                    </div>
                    {promoFeedback && (
                      <p className={`mt-2 text-xs font-semibold ${appliedPromo ? 'text-[#065F46]' : 'text-[#D92B4B]'}`}>
                        {promoFeedback}
                      </p>
                    )}
                  </div>
                )}

                {calc && (
                  <div className="mt-5 space-y-2.5 border-t border-[#FAD2DC]/70 pt-5 text-sm">
                    <div className="flex justify-between text-[#8C6D78]">
                      <span>Harga Lisensi</span>
                      <span className="tabular-nums font-semibold text-[#2B1B22]">
                        {formatRupiah(pendingOrder ? pendingOrder.amount_subtotal : calc.subtotal)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#8C6D78]">
                      <span>Potongan Promo</span>
                      <span className="tabular-nums font-semibold text-[#065F46]">
                        - {formatRupiah(pendingOrder ? pendingOrder.discount_amount : calc.discountAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-[#FAD2DC] pt-3 text-base font-extrabold text-[#2B1B22]">
                      <span>Total Bayar</span>
                      <span className="tabular-nums text-[#D92B4B]">
                        {formatRupiah(pendingOrder ? pendingOrder.amount_total : calc.total)}
                      </span>
                    </div>
                  </div>
                )}

                <div className="mt-5 flex items-start gap-2.5 rounded-2xl bg-[#D1FAE5]/70 p-3.5 text-xs text-[#065F46]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Progres Mode Demo Anda tetap tersimpan dan langsung terbuka penuh begitu pembayaran selesai.
                  </span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      {showEmailModal && emailHtmlPreview && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1B22]/40 p-4 backdrop-blur-sm"
          onClick={() => setShowEmailModal(false)}
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-3xl border border-[#FAD2DC] bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between px-2">
              <span className="text-sm font-bold text-[#2B1B22]">Pratinjau Email Lisensi &amp; Invoice</span>
              <button
                type="button"
                onClick={() => setShowEmailModal(false)}
                className="rounded-full bg-[#FFE8EE] px-3 py-1 text-xs font-bold text-[#D92B4B]"
              >
                Tutup
              </button>
            </div>
            <iframe
              title="Pratinjau Email"
              srcDoc={emailHtmlPreview}
              sandbox=""
              className="h-[60vh] w-full rounded-2xl border border-[#FAD2DC]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
