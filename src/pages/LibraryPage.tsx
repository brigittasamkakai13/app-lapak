import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, KeyRound, LogOut, Mail, Play, Receipt, X } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { formatRupiah, getBillingLabel } from '../lib/pricing';
import type { OrderRecord, UserLicense } from '../types/app';

type LibraryTab = 'apps' | 'orders';

export function LibraryPage() {
  const { buyerToken, buyerEmail, setBuyerSession, clearBuyerSession } = useAuth();
  const [activeTab, setActiveTab] = useState<LibraryTab>('apps');

  const [emailInput, setEmailInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [licenses, setLicenses] = useState<UserLicense[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (!buyerToken) return;
    setLoadingLibrary(true);
    fetch('/api/library', {
      headers: { Authorization: `Bearer ${buyerToken}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Sesi berakhir.'))))
      .then((data: { licenses: UserLicense[]; orders: OrderRecord[] }) => {
        setLicenses(data.licenses ?? []);
        setOrders(data.orders ?? []);
        setLoadingLibrary(false);
      })
      .catch(() => {
        setLoadingLibrary(false);
      });
  }, [buyerToken]);

  async function handleSendOtp(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/magic-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput }),
      });
      const data = (await res.json()) as { ok?: boolean; previewOtp?: string; error?: string };
      if (!res.ok) {
        setAuthError(data.error || 'Gagal mengirim tautan verifikasi.');
        return;
      }
      setOtpSent(true);
      setPreviewOtp(data.previewOtp ?? null);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/magic-link/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput, otp: otpInput }),
      });
      const data = (await res.json()) as {
        buyerToken?: string;
        buyer?: { email: string };
        error?: string;
      };
      if (!res.ok || !data.buyerToken || !data.buyer) {
        setAuthError(data.error || 'Kode OTP tidak valid.');
        return;
      }
      setBuyerSession(data.buyerToken, data.buyer.email);
    } finally {
      setAuthLoading(false);
    }
  }

  function handleCopyLicense(key: string) {
    void navigator.clipboard?.writeText(key);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  }

  return (
    <div className="min-h-screen bg-[#FFFDF9] text-[#2B1B22]">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        {!buyerToken ? (
          <div className="mx-auto max-w-md rounded-3xl border border-[#FAD2DC] bg-white p-7 shadow-[0_12px_32px_-8px_rgba(217,43,75,0.08)]">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#FFE8EE] text-[#D92B4B]">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold text-[#2B1B22]">Akses Koleksi Pembeli</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#8C6D78]">
              Masukkan alamat email yang kamu gunakan saat checkout untuk menerima kode akses instan ke semua lisensi Full Version milikmu.
            </p>

            {authError && (
              <div className="mt-4 rounded-2xl bg-[#FFE8EE] p-3 text-xs font-bold text-[#D92B4B]">
                {authError}
              </div>
            )}

            {!otpSent ? (
              <form onSubmit={handleSendOtp} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="magic-email" className="block text-xs font-bold text-[#2B1B22]">
                    Email Pembelian
                  </label>
                  <input
                    id="magic-email"
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="nadia@contoh.id"
                    className="mt-1.5 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-5 py-3 text-sm text-[#2B1B22] focus:border-[#D92B4B] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full rounded-full bg-[#D92B4B] px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-[#B91C3C] disabled:opacity-50"
                >
                  {authLoading ? 'Mengirim...' : 'Kirim Kode Verifikasi (Magic Link)'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
                {previewOtp && (
                  <div className="rounded-2xl bg-[#D1FAE5] p-3.5 text-xs text-[#065F46]">
                    <strong>Mode Preview Email:</strong> Gunakan kode OTP{' '}
                    <span className="font-mono-tabular font-extrabold">{previewOtp}</span> untuk masuk.
                  </div>
                )}
                <div>
                  <label htmlFor="magic-otp" className="block text-xs font-bold text-[#2B1B22]">
                    Kode Verifikasi 6 Digit
                  </label>
                  <input
                    id="magic-otp"
                    type="text"
                    required
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="123456"
                    className="mt-1.5 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-5 py-3 text-center font-mono-tabular text-base font-bold tracking-widest text-[#2B1B22] focus:border-[#D92B4B] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full rounded-full bg-[#D92B4B] px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-[#B91C3C] disabled:opacity-50"
                >
                  {authLoading ? 'Memverifikasi...' : 'Buka Koleksi Aplikasi Saya'}
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[#2B1B22]">Koleksi Aplikasi &amp; Lisensi</h1>
                <p className="text-sm text-[#8C6D78]">Terverifikasi sebagai {buyerEmail}</p>
              </div>
              <button
                type="button"
                onClick={clearBuyerSession}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#FAD2DC] bg-white px-4 py-2 text-xs font-bold text-[#2B1B22] hover:bg-[#FFE8EE]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Ganti Email
              </button>
            </div>

            <div className="flex flex-wrap gap-2" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'apps'}
                onClick={() => setActiveTab('apps')}
                className={`rounded-full px-5 py-2 text-xs font-bold transition-colors ${
                  activeTab === 'apps'
                    ? 'bg-[#D92B4B] text-white'
                    : 'border border-[#FAD2DC] bg-white text-[#2B1B22] hover:bg-[#FFE8EE]'
                }`}
              >
                Aplikasi Saya ({licenses.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'orders'}
                onClick={() => setActiveTab('orders')}
                className={`rounded-full px-5 py-2 text-xs font-bold transition-colors ${
                  activeTab === 'orders'
                    ? 'bg-[#D92B4B] text-white'
                    : 'border border-[#FAD2DC] bg-white text-[#2B1B22] hover:bg-[#FFE8EE]'
                }`}
              >
                Riwayat Transaksi ({orders.length})
              </button>
            </div>

            {loadingLibrary ? (
              <div className="h-48 animate-pulse rounded-3xl bg-[#FFE8EE]/50" />
            ) : activeTab === 'apps' ? (
              licenses.length === 0 ? (
                <div className="rounded-3xl border border-[#FAD2DC] bg-white p-10 text-center">
                  <p className="text-base font-bold text-[#2B1B22]">Belum ada aplikasi berlisensi untuk email ini</p>
                  <p className="mt-1 text-sm text-[#8C6D78]">
                    Jelajahi katalog dan coba gratis aplikasi web interaktif sebelum membeli.
                  </p>
                  <Link
                    to="/"
                    className="mt-4 inline-block rounded-full bg-[#D92B4B] px-6 py-2.5 text-xs font-bold text-white"
                  >
                    Jelajahi Katalog
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {licenses.map((lic) => (
                    <div
                      key={lic.id}
                      className="flex flex-col justify-between rounded-3xl border border-[#FAD2DC] bg-white p-5 shadow-[0_12px_32px_-8px_rgba(217,43,75,0.08)]"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span className="inline-flex items-center rounded-full bg-[#D1FAE5] px-3 py-0.5 text-[11px] font-bold text-[#065F46]">
                              Full Version Aktif
                            </span>
                            <h2 className="mt-2 text-lg font-extrabold text-[#2B1B22]">
                              {lic.app?.title || 'Aplikasi AppLapak'}
                            </h2>
                            <p className="text-xs text-[#8C6D78]">
                              {lic.expires_at
                                ? `Berlaku hingga ${new Date(lic.expires_at).toLocaleDateString('id-ID')}`
                                : lic.app
                                ? getBillingLabel(lic.app.billing_type)
                                : 'Akses Selamanya'}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <KeyRound className="h-4 w-4 text-[#D92B4B]" aria-hidden="true" />
                            <span className="font-mono-tabular text-sm font-bold text-[#2B1B22]">
                              {lic.license_key}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyLicense(lic.license_key)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#FFE8EE] px-3 py-1 text-xs font-bold text-[#D92B4B]"
                          >
                            {copiedKey === lic.license_key ? (
                              <>
                                <Check className="h-3 w-3" /> Tersalin
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> Salin
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="mt-4 pt-2">
                        <Link
                          to={`/run/${lic.app?.slug || 'notamanis'}`}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#D92B4B] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#B91C3C]"
                        >
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          Jalankan Full App
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : orders.length === 0 ? (
              <div className="rounded-3xl border border-[#FAD2DC] bg-white p-10 text-center text-sm text-[#8C6D78]">
                Belum ada riwayat transaksi digital.
              </div>
            ) : (
              <div className="overflow-hidden rounded-3xl border border-[#FAD2DC] bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#FAD2DC] bg-[#FFE8EE]/40 text-xs font-bold text-[#8C6D78]">
                    <tr>
                      <th className="px-5 py-3.5">Invoice</th>
                      <th className="px-5 py-3.5">Aplikasi</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Total</th>
                      <th className="px-5 py-3.5 text-right">Bukti</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#FAD2DC]/50">
                    {orders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-[#FFFDF9]">
                        <td className="px-5 py-3.5 font-mono-tabular text-xs font-bold text-[#2B1B22]">
                          {ord.invoice_number}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-[#2B1B22]">{ord.app_title}</td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              ord.status === 'paid'
                                ? 'bg-[#D1FAE5] text-[#065F46]'
                                : 'bg-[#FFE8EE] text-[#D92B4B]'
                            }`}
                          >
                            {ord.status === 'paid' ? 'Lunas' : ord.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold tabular-nums text-[#2B1B22]">
                          {formatRupiah(ord.amount_total)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(ord)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#FAD2DC] px-3 py-1 text-xs font-bold text-[#2B1B22] hover:bg-[#FFE8EE]"
                          >
                            <Receipt className="h-3 w-3 text-[#D92B4B]" />
                            Lihat
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {selectedOrder && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1B22]/40 p-4 backdrop-blur-sm"
          onClick={() => setSelectedOrder(null)}
        >
          <div className="relative w-full max-w-md rounded-3xl border border-[#FAD2DC] bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              aria-label="Tutup invoice"
              className="absolute top-4 right-4 rounded-full p-1.5 text-[#8C6D78] hover:bg-[#FFE8EE]"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="text-lg font-extrabold text-[#2B1B22]">Bukti Pembayaran Digital</h2>
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#8C6D78]">Invoice</span>
                <span className="font-mono-tabular font-bold">{selectedOrder.invoice_number}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8C6D78]">Aplikasi</span>
                <span className="font-bold">{selectedOrder.app_title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8C6D78]">Email Penerima</span>
                <span>{selectedOrder.buyer_email}</span>
              </div>
              <div className="flex justify-between border-t border-[#FAD2DC] pt-2.5">
                <span className="font-bold">Total Dibayar</span>
                <span className="font-extrabold text-[#D92B4B] tabular-nums">
                  {formatRupiah(selectedOrder.amount_total)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
