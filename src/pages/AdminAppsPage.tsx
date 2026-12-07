import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit3, LogOut, Plus, Trash2 } from 'lucide-react';
import { AppMediaUploader } from '../components/AppMediaUploader';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { formatRupiah } from '../lib/pricing';
import type { AppProduct, BillingType, FeatureComparisonRow, OrderRecord } from '../types/app';

const CATEGORIES = ['Produktivitas', 'Edukasi', 'Tools Kreatif', 'Keuangan', 'Game & Hobi'];

interface AppFormState {
  id?: string;
  title: string;
  slug: string;
  tagline: string;
  description: string;
  category: string;
  thumbnail_url: string;
  screenshots: string[];
  app_entry_url: string;
  price: number;
  discount_price: string;
  billing_type: BillingType;
  version: string;
  is_published: boolean;
  locked_features: string[];
  demo_banner_text: string;
  feature_comparison: FeatureComparisonRow[];
}

const EMPTY_FORM: AppFormState = {
  title: '',
  slug: '',
  tagline: '',
  description: '',
  category: 'Produktivitas',
  thumbnail_url: '/src/assets/images/app_fokustaktis_planner_1796402856126.jpg',
  screenshots: ['/src/assets/images/app_fokustaktis_planner_1796402856126.jpg'],
  app_entry_url: '/embedded-app/notamanis',
  price: 149000,
  discount_price: '',
  billing_type: 'one_time',
  version: '1.0.0',
  is_published: true,
  locked_features: ['export_csv'],
  demo_banner_text: 'Mode Demo aktif. Upgrade ke Full Version untuk membuka fitur ekspor.',
  feature_comparison: [
    { feature: 'Akses Fitur Inti', demo_value: 'Tersedia', full_value: 'Tanpa Batas' },
  ],
};

export function AdminAppsPage() {
  const navigate = useNavigate();
  const { adminToken, adminEmail, clearAdminSession } = useAuth();
  const [apps, setApps] = useState<AppProduct[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEditor, setShowEditor] = useState(false);
  const [form, setForm] = useState<AppFormState>(EMPTY_FORM);
  const [chipInput, setChipInput] = useState('');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!adminToken) {
      navigate('/admin/login', { replace: true });
      return;
    }
    fetch('/api/admin/apps', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Sesi Admin berakhir.'))))
      .then((data: { apps: AppProduct[]; orders: OrderRecord[] }) => {
        setApps(data.apps ?? []);
        setOrders(data.orders ?? []);
        setLoading(false);
      })
      .catch(() => {
        clearAdminSession();
        navigate('/admin/login', { replace: true });
      });
  }, [adminToken, clearAdminSession, navigate]);

  function openNewApp() {
    setForm(EMPTY_FORM);
    setShowEditor(true);
    setSaveMessage(null);
    setErrorMsg(null);
  }

  function openEditApp(app: AppProduct) {
    setForm({
      id: app.id,
      title: app.title,
      slug: app.slug,
      tagline: app.tagline,
      description: app.description,
      category: app.category,
      thumbnail_url: app.thumbnail_url,
      screenshots: app.screenshots,
      app_entry_url: app.app_entry_url,
      price: app.price,
      discount_price: app.discount_price ? String(app.discount_price) : '',
      billing_type: app.billing_type,
      version: app.version,
      is_published: app.is_published,
      locked_features: app.demo_limits.locked_features ?? [],
      demo_banner_text: app.demo_limits.demo_banner_text ?? '',
      feature_comparison: app.feature_comparison ?? [],
    });
    setShowEditor(true);
    setSaveMessage(null);
    setErrorMsg(null);
  }

  async function handleSaveApp(e: FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    setErrorMsg(null);
    setSaveMessage(null);

    const payload = {
      id: form.id,
      title: form.title,
      slug: form.slug,
      tagline: form.tagline,
      description: form.description,
      category: form.category,
      thumbnail_url: form.thumbnail_url,
      screenshots: form.screenshots,
      app_type: 'hosted_web',
      app_entry_url: form.app_entry_url,
      price: Number(form.price),
      discount_price: form.discount_price ? Number(form.discount_price) : null,
      billing_type: form.billing_type,
      version: form.version,
      is_published: form.is_published,
      demo_limits: {
        mode: 'feature_gated',
        max_trial_sessions: 99,
        preview_duration_seconds: 0,
        locked_features: form.locked_features,
        demo_banner_text: form.demo_banner_text,
      },
      feature_comparison: form.feature_comparison,
    };

    const res = await fetch('/api/admin/apps', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(payload),
    });

    const data = (await res.json()) as { app?: AppProduct; error?: string };
    if (!res.ok || !data.app) {
      setErrorMsg(data.error || 'Gagal menyimpan aplikasi.');
      return;
    }

    setApps((prev) => {
      const exists = prev.some((a) => a.id === data.app!.id);
      return exists ? prev.map((a) => (a.id === data.app!.id ? data.app! : a)) : [data.app!, ...prev];
    });
    setSaveMessage(`Aplikasi "${data.app.title}" berhasil disimpan.`);
    setShowEditor(false);
  }

  async function togglePublish(app: AppProduct) {
    if (!adminToken) return;
    const res = await fetch('/api/admin/apps', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        ...app,
        is_published: !app.is_published,
      }),
    });
    const data = (await res.json()) as { app?: AppProduct };
    if (res.ok && data.app) {
      setApps((prev) => prev.map((a) => (a.id === data.app!.id ? data.app! : a)));
    }
  }

  function addLockedChip() {
    const clean = chipInput.trim();
    if (!clean || form.locked_features.includes(clean)) return;
    setForm({ ...form, locked_features: [...form.locked_features, clean] });
    setChipInput('');
  }

  if (!adminToken) return null;

  return (
    <div className="min-h-screen bg-[#FFFDF9] text-[#2B1B22]">
      <Navbar />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#FAD2DC] pb-5">
          <div>
            <h1 className="text-2xl font-extrabold text-[#2B1B22]">Admin Studio AppLapak</h1>
            <p className="text-xs text-[#8C6D78]">Masuk sebagai {adminEmail}</p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={openNewApp}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D92B4B] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#B91C3C]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Aplikasi Baru
            </button>
            <button
              type="button"
              onClick={() => {
                clearAdminSession();
                navigate('/admin/login');
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#FAD2DC] bg-white px-4 py-2.5 text-xs font-bold text-[#2B1B22] hover:bg-[#FFE8EE]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Keluar
            </button>
          </div>
        </div>

        {saveMessage && (
          <div className="rounded-2xl bg-[#D1FAE5] px-4 py-3 text-xs font-bold text-[#065F46]">
            {saveMessage}
          </div>
        )}

        {showEditor && (
          <form onSubmit={handleSaveApp} className="space-y-6 rounded-3xl border border-[#FAD2DC] bg-white p-6 shadow-[0_12px_32px_-8px_rgba(217,43,75,0.08)]">
            <div className="flex items-center justify-between border-b border-[#FAD2DC]/70 pb-4">
              <h2 className="text-lg font-extrabold text-[#2B1B22]">
                {form.id ? `Edit Aplikasi: ${form.title}` : 'Tambah Aplikasi Web Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="text-xs font-bold text-[#8C6D78] hover:text-[#D92B4B]"
              >
                Batal
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-2xl bg-[#FFE8EE] p-3 text-xs font-bold text-[#D92B4B]">{errorMsg}</div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-[#2B1B22]">Nama Aplikasi</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="mt-1 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2B1B22]">Slug URL</label>
                <input
                  required
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  placeholder="notamanis-pro"
                  className="mt-1 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2B1B22]">Kategori</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="mt-1 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2.5 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2B1B22]">URL Entry Aplikasi</label>
                <input
                  required
                  value={form.app_entry_url}
                  onChange={(e) => setForm({ ...form, app_entry_url: e.target.value })}
                  className="mt-1 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2B1B22]">Harga Normal (Rp)</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                  className="mt-1 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2.5 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2B1B22]">Harga Promo (Opsional)</label>
                <input
                  type="number"
                  min={0}
                  value={form.discount_price}
                  onChange={(e) => setForm({ ...form, discount_price: e.target.value })}
                  className="mt-1 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2.5 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2B1B22]">Tipe Lisensi</label>
                <select
                  value={form.billing_type}
                  onChange={(e) => setForm({ ...form, billing_type: e.target.value as BillingType })}
                  className="mt-1 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2.5 text-sm"
                >
                  <option value="one_time">Beli Putus (Akses Selamanya)</option>
                  <option value="monthly">Langganan Bulanan</option>
                  <option value="yearly">Langganan Tahunan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2B1B22]">Versi Rilis</label>
                <input
                  value={form.version}
                  onChange={(e) => setForm({ ...form, version: e.target.value })}
                  className="mt-1 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2B1B22]">Tagline Singkat</label>
              <input
                required
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="mt-1 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2B1B22]">Deskripsi Lengkap</label>
              <textarea
                rows={3}
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1 w-full rounded-2xl border border-[#FAD2DC] bg-[#FFFDF9] p-3.5 text-sm"
              />
            </div>

            <AppMediaUploader
              adminToken={adminToken}
              thumbnailUrl={form.thumbnail_url}
              screenshots={form.screenshots}
              onThumbnailChange={(url) => setForm({ ...form, thumbnail_url: url })}
              onScreenshotsChange={(urls) => setForm({ ...form, screenshots: urls })}
            />

            {/* Locked Features Chip Manager */}
            <div className="space-y-2 border-t border-[#FAD2DC]/70 pt-4">
              <label className="block text-xs font-bold text-[#2B1B22]">
                Fitur Terkunci di Mode Demo (locked_features)
              </label>
              <div className="flex gap-2">
                <input
                  value={chipInput}
                  onChange={(e) => setChipInput(e.target.value)}
                  placeholder="contoh: export_pdf"
                  className="flex-1 rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={addLockedChip}
                  className="rounded-full border border-[#FAD2DC] bg-[#FFE8EE] px-4 py-2 text-xs font-bold text-[#D92B4B]"
                >
                  Tambah Kunci
                </button>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {form.locked_features.map((feat) => (
                  <span
                    key={feat}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE8EE] px-3 py-1 text-xs font-bold text-[#D92B4B]"
                  >
                    {feat}
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          locked_features: form.locked_features.filter((f) => f !== feat),
                        })
                      }
                      aria-label={`Hapus kunci ${feat}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Feature Comparison Editor */}
            <div className="space-y-3 border-t border-[#FAD2DC]/70 pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#2B1B22]">Tabel Perbandingan Demo vs Full</span>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      feature_comparison: [
                        ...form.feature_comparison,
                        { feature: '', demo_value: '', full_value: '' },
                      ],
                    })
                  }
                  className="text-xs font-bold text-[#D92B4B] underline"
                >
                  + Tambah Baris
                </button>
              </div>
              {form.feature_comparison.map((row, idx) => (
                <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    value={row.feature}
                    onChange={(e) => {
                      const next = [...form.feature_comparison];
                      next[idx] = { ...row, feature: e.target.value };
                      setForm({ ...form, feature_comparison: next });
                    }}
                    placeholder="Nama Fitur"
                    className="rounded-full border border-[#FAD2DC] px-3 py-1.5 text-xs sm:col-span-5"
                  />
                  <input
                    value={row.demo_value}
                    onChange={(e) => {
                      const next = [...form.feature_comparison];
                      next[idx] = { ...row, demo_value: e.target.value };
                      setForm({ ...form, feature_comparison: next });
                    }}
                    placeholder="Mode Demo"
                    className="rounded-full border border-[#FAD2DC] px-3 py-1.5 text-xs sm:col-span-3"
                  />
                  <input
                    value={row.full_value}
                    onChange={(e) => {
                      const next = [...form.feature_comparison];
                      next[idx] = { ...row, full_value: e.target.value };
                      setForm({ ...form, feature_comparison: next });
                    }}
                    placeholder="Full Version"
                    className="rounded-full border border-[#FAD2DC] px-3 py-1.5 text-xs sm:col-span-3"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        feature_comparison: form.feature_comparison.filter((_, i) => i !== idx),
                      })
                    }
                    className="inline-flex items-center justify-center rounded-full text-[#D92B4B] hover:bg-[#FFE8EE]"
                    aria-label="Hapus baris perbandingan"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-[#FAD2DC]/70 pt-4">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#2B1B22]">
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                  className="accent-[#D92B4B]"
                />
                Terbitkan di Katalog Utama (Publish)
              </label>

              <button
                type="submit"
                className="rounded-full bg-[#D92B4B] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#B91C3C]"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="h-48 animate-pulse rounded-3xl bg-[#FFE8EE]/40" />
        ) : (
          <div className="overflow-hidden rounded-3xl border border-[#FAD2DC] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#FAD2DC] bg-[#FFE8EE]/40 text-xs font-bold text-[#8C6D78]">
                <tr>
                  <th className="px-5 py-3.5">Aplikasi</th>
                  <th className="px-5 py-3.5">Kategori</th>
                  <th className="px-5 py-3.5 text-right">Harga</th>
                  <th className="px-5 py-3.5 text-right">Terjual</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Kelola</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FAD2DC]/50">
                {apps.map((app) => (
                  <tr key={app.id} className="hover:bg-[#FFFDF9]">
                    <td className="px-5 py-3.5 font-bold text-[#2B1B22]">{app.title}</td>
                    <td className="px-5 py-3.5 text-xs text-[#8C6D78]">{app.category}</td>
                    <td className="px-5 py-3.5 text-right font-bold tabular-nums text-[#2B1B22]">
                      {formatRupiah(app.discount_price ?? app.price)}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-[#8C6D78]">{app.total_sales}</td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => void togglePublish(app)}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                          app.is_published
                            ? 'bg-[#D1FAE5] text-[#065F46]'
                            : 'bg-[#FFE8EE] text-[#8C6D78]'
                        }`}
                      >
                        {app.is_published ? 'Published' : 'Draft'}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEditApp(app)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#FAD2DC] px-3 py-1 text-xs font-bold text-[#2B1B22] hover:bg-[#FFE8EE]"
                      >
                        <Edit3 className="h-3 w-3 text-[#D92B4B]" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {orders.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-extrabold text-[#2B1B22]">Transaksi Digital Terbaru ({orders.length})</h2>
            <div className="overflow-hidden rounded-3xl border border-[#FAD2DC] bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#FAD2DC] bg-[#FFE8EE]/35 font-bold text-[#8C6D78]">
                  <tr>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Pembeli</th>
                    <th className="px-4 py-3">Aplikasi</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#FAD2DC]/50">
                  {orders.slice(0, 8).map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-3 font-mono-tabular font-bold">{o.invoice_number}</td>
                      <td className="px-4 py-3">{o.buyer_email}</td>
                      <td className="px-4 py-3 font-semibold">{o.app_title}</td>
                      <td className="px-4 py-3 font-bold text-[#065F46]">{o.status}</td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums">{formatRupiah(o.amount_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
