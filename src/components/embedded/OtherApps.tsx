import { useEffect, useState } from 'react';
import { Award, Check, Download, Lock, Pause, Play, Plus, RotateCcw, Sparkles } from 'lucide-react';
import type { AppLapakClient } from '../../../sdk/AppLapakClient';
import { formatRupiah } from '../../lib/pricing';

export function KanvasKueApp({ client, isFull }: { client: AppLapakClient; isFull: boolean }) {
  const [headline, setHeadline] = useState('Promo Akhir Pekan');
  const [subtitle, setSubtitle] = useState('Nikmati potongan 20% untuk seluruh tart stroberi dan macaron.');
  const [theme, setTheme] = useState<'vanilla' | 'strawberry' | 'mint'>('strawberry');
  const [exportedNote, setExportedNote] = useState<string | null>(null);

  useEffect(() => {
    void client.loadProgress<{ headline: string; subtitle: string; theme: 'vanilla' | 'strawberry' | 'mint' }>('kanvaskue_state').then((saved) => {
      if (saved) {
        setHeadline(saved.headline);
        setSubtitle(saved.subtitle);
        setTheme(saved.theme);
      }
    });
  }, [client]);

  function updateState(next: { headline: string; subtitle: string; theme: 'vanilla' | 'strawberry' | 'mint' }) {
    setHeadline(next.headline);
    setSubtitle(next.subtitle);
    setTheme(next.theme);
    void client.saveProgress(next, 'kanvaskue_state');
  }

  return (
    <div className="min-h-screen bg-[#FFFDF9] p-6">
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-3xl border border-[#FAD2DC] bg-white p-5 lg:col-span-5">
          <h1 className="text-lg font-extrabold text-[#2B1B22]">KanvasKue Studio</h1>
          <div>
            <label htmlFor="kk-head" className="block text-xs font-bold text-[#8C6D78]">Judul Poster</label>
            <input
              id="kk-head"
              value={headline}
              onChange={(e) => updateState({ headline: e.target.value, subtitle, theme })}
              className="mt-1 w-full rounded-full border border-[#FAD2DC] px-4 py-2 text-sm text-[#2B1B22]"
            />
          </div>
          <div>
            <label htmlFor="kk-sub" className="block text-xs font-bold text-[#8C6D78]">Subjudul</label>
            <textarea
              id="kk-sub"
              rows={3}
              value={subtitle}
              onChange={(e) => updateState({ headline, subtitle: e.target.value, theme })}
              className="mt-1 w-full rounded-2xl border border-[#FAD2DC] p-3 text-sm text-[#2B1B22]"
            />
          </div>
          <div>
            <div className="text-xs font-bold text-[#8C6D78]">Palet Kartu</div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => updateState({ headline, subtitle, theme: 'strawberry' })}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${theme === 'strawberry' ? 'bg-[#D92B4B] text-white' : 'bg-[#FFE8EE] text-[#2B1B22]'}`}
              >
                Strawberry
              </button>
              <button
                type="button"
                onClick={() => updateState({ headline, subtitle, theme: 'vanilla' })}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${theme === 'vanilla' ? 'bg-[#D92B4B] text-white' : 'bg-[#FFFDF9] border border-[#FAD2DC] text-[#2B1B22]'}`}
              >
                Vanilla
              </button>
              <button
                type="button"
                onClick={() =>
                  client.guard('premium_palettes', 'Palet Warna Kurasi Premium', () =>
                    updateState({ headline, subtitle, theme: 'mint' })
                  )
                }
                className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold ${theme === 'mint' ? 'bg-[#065F46] text-white' : 'bg-[#D1FAE5] text-[#065F46]'}`}
              >
                {!isFull && <Lock className="h-3 w-3" aria-hidden="true" />}
                Mint Gelato
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              client.guard('export_hd_png', 'Unduh Hasil Desain HD', () => {
                setExportedNote(`Desain "${headline}" berhasil disiapkan dalam resolusi tinggi 4K tanpa watermark!`);
              })
            }
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#D92B4B] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#B91C3C]"
          >
            {!isFull && <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Unduh Poster HD
          </button>

          {exportedNote && (
            <div className="rounded-2xl bg-[#D1FAE5] p-3 text-xs font-semibold text-[#065F46]">
              {exportedNote}
            </div>
          )}
        </div>

        <div className="flex items-center justify-center rounded-3xl border border-[#FAD2DC] bg-[#FFE8EE]/40 p-8 lg:col-span-7">
          <div
            className={`w-full max-w-md rounded-3xl border border-[#FAD2DC] p-8 text-center shadow-lg ${
              theme === 'mint'
                ? 'bg-[#ECFDF5] text-[#065F46]'
                : theme === 'vanilla'
                ? 'bg-[#FFFDF9] text-[#2B1B22]'
                : 'bg-[#FFE8EE] text-[#2B1B22]'
            }`}
          >
            <div className="text-xs font-bold uppercase tracking-wider text-[#D92B4B]">Koleksi Spesial</div>
            <h2 className="mt-3 text-3xl font-extrabold leading-tight">{headline || 'Judul Poster'}</h2>
            <p className="mt-3 text-sm leading-relaxed opacity-85">{subtitle}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FokusTaktisApp({ client, isFull }: { client: AppLapakClient; isFull: boolean }) {
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [tasks, setTasks] = useState<{ id: string; text: string; done: boolean }[]>([
    { id: 't1', text: 'Rancang menu paket hampers akhir tahun', done: false },
    { id: 't2', text: 'Evaluasi stok bahan baku mingguan', done: true },
  ]);
  const [newTask, setNewTask] = useState('');
  const [showStats, setShowStats] = useState(false);

  useEffect(() => {
    void client.loadProgress<typeof tasks>('fokustaktis_tasks').then((saved) => {
      if (Array.isArray(saved) && saved.length > 0) setTasks(saved);
    });
  }, [client]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  function addTask() {
    if (!newTask.trim()) return;
    if (!isFull && tasks.length >= 5) {
      client.openPaywall('Tugas & Proyek Tanpa Batas', 'unlimited_projects');
      return;
    }
    const next = [{ id: `task_${Date.now()}`, text: newTask.trim(), done: false }, ...tasks];
    setTasks(next);
    setNewTask('');
    void client.saveProgress(next, 'fokustaktis_tasks');
  }

  return (
    <div className="min-h-screen bg-[#FFFDF9] p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#FAD2DC] bg-white p-6">
          <div>
            <div className="text-xs font-bold text-[#8C6D78]">Timer Fokus Pomodoro</div>
            <div className="mt-1 font-mono-tabular text-5xl font-extrabold text-[#2B1B22]">
              {mins}:{secs}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D92B4B] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#B91C3C]"
            >
              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {running ? 'Jeda' : 'Mulai Fokus'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(25 * 60);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#FAD2DC] bg-white px-4 py-2.5 text-xs font-bold text-[#2B1B22]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={() =>
                client.guard('weekly_analytics', 'Analitik Produktivitas Mingguan', () =>
                  setShowStats((s) => !s)
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE8EE] px-4 py-2.5 text-xs font-bold text-[#D92B4B]"
            >
              {!isFull && <Lock className="h-3.5 w-3.5" />}
              Statistik Mingguan
            </button>
          </div>
        </div>

        {showStats && isFull && (
          <div className="rounded-3xl border border-[#A7F3D0] bg-[#ECFDF5] p-5 text-sm text-[#065F46]">
            <strong>Skor Fokus Mingguan:</strong> 14 sesi fokus selesai · Rata-rata 3,2 jam kerja mendalam per hari.
          </div>
        )}

        <div className="rounded-3xl border border-[#FAD2DC] bg-white p-6">
          <h2 className="text-base font-bold text-[#2B1B22]">Daftar Tugas Harian</h2>
          <div className="mt-3 flex gap-2">
            <input
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              placeholder="Tambah tugas baru..."
              className="flex-1 rounded-full border border-[#FAD2DC] px-4 py-2 text-sm text-[#2B1B22]"
            />
            <button
              type="button"
              onClick={addTask}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D92B4B] px-4 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Tambah
            </button>
          </div>
          <ul className="mt-4 space-y-2">
            {tasks.map((t) => (
              <li key={t.id} className="flex items-center gap-3 rounded-2xl border border-[#FAD2DC]/60 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const next = tasks.map((item) => (item.id === t.id ? { ...item, done: !item.done } : item));
                    setTasks(next);
                    void client.saveProgress(next, 'fokustaktis_tasks');
                  }}
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full border ${
                    t.done ? 'border-[#065F46] bg-[#D1FAE5] text-[#065F46]' : 'border-[#FAD2DC]'
                  }`}
                >
                  {t.done && <Check className="h-3 w-3" />}
                </button>
                <span className={`text-sm ${t.done ? 'line-through text-[#8C6D78]' : 'text-[#2B1B22]'}`}>{t.text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function KuisCepatApp({ client, isFull }: { client: AppLapakClient; isFull: boolean }) {
  const [questions] = useState([
    {
      q: 'Berapa suhu ideal memanggang tart stroberi renyah?',
      options: ['120°C', '180°C', '250°C'],
      answer: 1,
    },
    {
      q: 'Model pembelian aplikasi di AppLapak menggunakan alur apa?',
      options: ['Coba Gratis di Browser lalu Buka Full Instan', 'Kirim DVD Fisik', 'Harus daftar KTP'],
      answer: 0,
    },
  ]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [exported, setExported] = useState(false);

  const score = questions.reduce((s, q, idx) => s + (answers[idx] === q.answer ? 50 : 0), 0);

  return (
    <div className="min-h-screen bg-[#FFFDF9] p-6">
      <div className="mx-auto max-w-3xl space-y-5 rounded-3xl border border-[#FAD2DC] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-extrabold text-[#2B1B22]">KuisCepat — Simulasi Kuis Kelas</h1>
            <p className="text-xs text-[#8C6D78]">Skor saat ini: <strong className="tabular-nums text-[#D92B4B]">{score}/100</strong></p>
          </div>
          <button
            type="button"
            onClick={() => client.guard('export_scores', 'Ekspor Rekap Nilai CSV', () => setExported(true))}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D92B4B] px-4 py-2 text-xs font-bold text-white"
          >
            {!isFull && <Lock className="h-3.5 w-3.5" />}
            Ekspor Nilai
          </button>
        </div>
        {exported && isFull && (
          <div className="rounded-2xl bg-[#D1FAE5] p-3 text-xs font-bold text-[#065F46]">
            Rekap nilai peserta berhasil diekspor (Skor: {score}/100).
          </div>
        )}
        {questions.map((item, idx) => (
          <div key={item.q} className="rounded-2xl border border-[#FAD2DC]/70 p-4">
            <div className="font-bold text-[#2B1B22]">{idx + 1}. {item.q}</div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {item.options.map((opt, optIdx) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    const next = { ...answers, [idx]: optIdx };
                    setAnswers(next);
                    void client.saveProgress(next, 'kuiscepat_answers');
                  }}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                    answers[idx] === optIdx ? 'bg-[#D92B4B] text-white' : 'bg-[#FFE8EE]/60 text-[#2B1B22]'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PixelPastryApp({ client, isFull }: { client: AppLapakClient; isFull: boolean }) {
  const menu = ['Tart Stroberi', 'Macaron Mint', 'Mille-Feuille'];
  const [coins, setCoins] = useState(120);
  const [orderIdx, setOrderIdx] = useState(0);
  const [endlessActive, setEndlessActive] = useState(false);

  useEffect(() => {
    void client.loadProgress<{ coins: number }>('pixelpastry_save').then((saved) => {
      if (saved && typeof saved.coins === 'number') setCoins(saved.coins);
    });
  }, [client]);

  function serve(choiceIdx: number) {
    const bonus = choiceIdx === orderIdx ? 35 : 5;
    const nextCoins = coins + bonus;
    setCoins(nextCoins);
    setOrderIdx((prev) => (prev + 1) % menu.length);
    void client.saveProgress({ coins: nextCoins }, 'pixelpastry_save');
  }

  return (
    <div className="min-h-screen bg-[#FFFDF9] p-6">
      <div className="mx-auto max-w-2xl rounded-3xl border border-[#FAD2DC] bg-white p-6 text-center">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#FFE8EE] px-4 py-1.5 text-xs font-bold text-[#D92B4B] tabular-nums">
          <Award className="h-4 w-4" /> Koin Butik: {coins}
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-[#2B1B22]">Pesanan Pelanggan Berikutnya</h1>
        <div className="mt-3 rounded-2xl bg-[#FFE8EE]/60 py-6 text-xl font-extrabold text-[#D92B4B]">
          {menu[orderIdx]}
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {menu.map((item, idx) => (
            <button
              key={item}
              type="button"
              onClick={() => serve(idx)}
              className="rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-5 py-2.5 text-xs font-bold text-[#2B1B22] hover:bg-[#FFE8EE]"
            >
              Sajikan {item}
            </button>
          ))}
        </div>
        <div className="mt-6 border-t border-[#FAD2DC] pt-4">
          <button
            type="button"
            onClick={() => client.guard('endless_mode', 'Mode Endless Rush & Combo', () => setEndlessActive(true))}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D92B4B] px-5 py-2 text-xs font-bold text-white"
          >
            {!isFull && <Lock className="h-3.5 w-3.5" />}
            <Sparkles className="h-3.5 w-3.5" />
            {endlessActive ? 'Mode Endless Aktif (Combo x2)' : 'Buka Mode Endless'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AnggaranPintarApp({ client, isFull }: { client: AppLapakClient; isFull: boolean }) {
  const [monthly, setMonthly] = useState(2000000);
  const [years, setYears] = useState(5);
  const [inflationAdjusted, setInflationAdjusted] = useState(false);

  const annualRate = inflationAdjusted ? 0.05 : 0.09;
  const months = years * 12;
  const r = annualRate / 12;
  const futureValue = Math.round(monthly * ((Math.pow(1 + r, months) - 1) / r));

  return (
    <div className="min-h-screen bg-[#FFFDF9] p-6">
      <div className="mx-auto max-w-3xl space-y-5 rounded-3xl border border-[#FAD2DC] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg font-extrabold text-[#2B1B22]">AnggaranPintar — Proyeksi Investasi</h1>
          <button
            type="button"
            onClick={() =>
              client.guard('inflation_simulator', 'Penyesuaian Inflasi Otomatis', () =>
                setInflationAdjusted((v) => !v)
              )
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE8EE] px-4 py-2 text-xs font-bold text-[#D92B4B]"
          >
            {!isFull && <Lock className="h-3.5 w-3.5" />}
            {inflationAdjusted ? 'Mode Riil (Sudah Dipotong Inflasi)' : 'Aktifkan Simulasi Inflasi'}
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-bold text-[#8C6D78]">Setoran Bulanan: {formatRupiah(monthly)}</label>
            <input
              type="range"
              min={500000}
              max={10000000}
              step={250000}
              value={monthly}
              onChange={(e) => setMonthly(Number(e.target.value))}
              className="mt-2 w-full accent-[#D92B4B]"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-[#8C6D78]">Durasi: {years} Tahun</label>
            <input
              type="range"
              min={1}
              max={20}
              value={years}
              onChange={(e) => setYears(Number(e.target.value))}
              className="mt-2 w-full accent-[#D92B4B]"
            />
          </div>
        </div>
        <div className="rounded-2xl bg-[#FFE8EE]/50 p-5">
          <div className="text-xs font-bold text-[#8C6D78]">Estimasi Saldo Akhir ({years} Tahun)</div>
          <div className="mt-1 text-3xl font-extrabold text-[#D92B4B] tabular-nums">
            {formatRupiah(futureValue)}
          </div>
        </div>
      </div>
    </div>
  );
}
