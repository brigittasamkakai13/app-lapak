import { useEffect, useState, type FormEvent } from 'react';
import { BarChart3, Download, Lock, Plus, Trash2 } from 'lucide-react';
import type { AppLapakClient } from '../../../sdk/AppLapakClient';
import { formatRupiah } from '../../lib/pricing';

interface LedgerEntry {
  id: string;
  title: string;
  type: 'income' | 'expense';
  amount: number;
  createdAt: string;
}

const DEFAULT_ENTRIES: LedgerEntry[] = [
  {
    id: 'seed-1',
    title: 'Penjualan 6x Tart Stroberi',
    type: 'income',
    amount: 270000,
    createdAt: '09:15',
  },
  {
    id: 'seed-2',
    title: 'Belanja Bahan Krim Vanila',
    type: 'expense',
    amount: 85000,
    createdAt: '10:30',
  },
];

export function NotaManisApp({
  client,
  isFull,
}: {
  client: AppLapakClient;
  isFull: boolean;
}) {
  const [entries, setEntries] = useState<LedgerEntry[]>(DEFAULT_ENTRIES);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('income');
  const [amountInput, setAmountInput] = useState('');
  const [exportPreview, setExportPreview] = useState<string | null>(null);
  const [showBranchPanel, setShowBranchPanel] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    void client.loadProgress<LedgerEntry[]>('notamanis_ledger').then((saved) => {
      if (!active) return;
      if (Array.isArray(saved) && saved.length > 0) {
        setEntries(saved);
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, [client]);

  function persist(next: LedgerEntry[]) {
    setEntries(next);
    void client.saveProgress(next, 'notamanis_ledger');
  }

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    const numeric = Number(amountInput.replace(/[^0-9]/g, ''));
    if (!title.trim() || !Number.isFinite(numeric) || numeric <= 0) return;

    const next: LedgerEntry[] = [
      {
        id: `tx_${Date.now()}`,
        title: title.trim(),
        type,
        amount: numeric,
        createdAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      },
      ...entries,
    ];
    persist(next);
    setTitle('');
    setAmountInput('');
  }

  function handleExportCsv() {
    client.guard('export_csv', 'Ekspor Laporan PDF/CSV', () => {
      const header = 'Waktu,Keterangan,Tipe,Nominal';
      const rows = entries.map(
        (item) => `${item.createdAt},"${item.title.replace(/"/g, '""')}",${item.type},${item.amount}`
      );
      setExportPreview([header, ...rows].join('\n'));
    });
  }

  function handleBranchAnalytics() {
    client.guard('multi_branch_analytics', 'Analitik Multi-Cabang', () => {
      setShowBranchPanel((prev) => !prev);
    });
  }

  const totalIncome = entries.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0);
  const totalExpense = entries.filter((e) => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
  const netProfit = totalIncome - totalExpense;

  return (
    <div className="min-h-screen bg-[#FFFDF9] p-4 sm:p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#FAD2DC] pb-4">
          <div>
            <h1 className="text-xl font-extrabold text-[#2B1B22]">NotaManis — Buku Kas Harian</h1>
            <p className="text-xs text-[#8C6D78]">
              {hydrated ? 'Progres transaksi otomatis tersimpan.' : 'Memuat buku kas...'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleBranchAnalytics}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition-colors ${
                isFull
                  ? 'border-[#A7F3D0] bg-[#D1FAE5] text-[#065F46]'
                  : 'border-[#FAD2DC] bg-white text-[#2B1B22] hover:bg-[#FFE8EE]'
              }`}
            >
              {!isFull && <Lock className="h-3.5 w-3.5 text-[#D92B4B]" aria-hidden="true" />}
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              Analitik Multi-Cabang
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D92B4B] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#B91C3C]"
            >
              {!isFull && <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Ekspor Laporan PDF/CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#FAD2DC] bg-white p-4">
            <div className="text-xs font-semibold text-[#8C6D78]">Total Pemasukan</div>
            <div className="mt-1 text-2xl font-extrabold text-[#065F46] tabular-nums">
              {formatRupiah(totalIncome)}
            </div>
          </div>
          <div className="rounded-2xl border border-[#FAD2DC] bg-white p-4">
            <div className="text-xs font-semibold text-[#8C6D78]">Total Pengeluaran</div>
            <div className="mt-1 text-2xl font-extrabold text-[#D92B4B] tabular-nums">
              {formatRupiah(totalExpense)}
            </div>
          </div>
          <div className="rounded-2xl border border-[#FAD2DC] bg-[#FFE8EE]/60 p-4">
            <div className="text-xs font-semibold text-[#8C6D78]">Laba Bersih Hari Ini</div>
            <div className="mt-1 text-2xl font-extrabold text-[#2B1B22] tabular-nums">
              {formatRupiah(netProfit)}
            </div>
          </div>
        </div>

        {showBranchPanel && isFull && (
          <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-sm text-[#065F46]">
            <div className="font-bold">Perbandingan Cabang Aktif (Full Version)</div>
            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-white p-3 border border-[#A7F3D0]">
                <div className="text-xs text-[#8C6D78]">Cabang Utama (Aktif)</div>
                <div className="font-bold text-[#2B1B22] tabular-nums">{formatRupiah(netProfit)}</div>
              </div>
              <div className="rounded-xl bg-white p-3 border border-[#A7F3D0]">
                <div className="text-xs text-[#8C6D78]">Cabang Kemang</div>
                <div className="font-bold text-[#2B1B22] tabular-nums">Rp 1.420.000</div>
              </div>
              <div className="rounded-xl bg-white p-3 border border-[#A7F3D0]">
                <div className="text-xs text-[#8C6D78]">Cabang Bandung</div>
                <div className="font-bold text-[#2B1B22] tabular-nums">Rp 980.000</div>
              </div>
            </div>
          </div>
        )}

        {exportPreview && isFull && (
          <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#065F46]">Pratinjau CSV Siap Unduh</span>
              <button
                type="button"
                onClick={() => setExportPreview(null)}
                className="text-xs font-semibold text-[#065F46] underline"
              >
                Tutup
              </button>
            </div>
            <pre className="mt-2 overflow-x-auto rounded-xl bg-white p-3 font-mono-tabular text-xs text-[#2B1B22]">
              {exportPreview}
            </pre>
          </div>
        )}

        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-3 rounded-2xl border border-[#FAD2DC] bg-white p-4 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label htmlFor="tx-title" className="block text-xs font-semibold text-[#8C6D78]">
              Keterangan Transaksi
            </label>
            <input
              id="tx-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Penjualan Tart Strawberry"
              className="mt-1 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2 text-sm text-[#2B1B22] focus:border-[#D92B4B] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="tx-type" className="block text-xs font-semibold text-[#8C6D78]">
              Jenis
            </label>
            <select
              id="tx-type"
              value={type}
              onChange={(e) => setType(e.target.value as 'income' | 'expense')}
              className="mt-1 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2 text-sm text-[#2B1B22] focus:border-[#D92B4B] focus:outline-none"
            >
              <option value="income">Pemasukan</option>
              <option value="expense">Pengeluaran</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="tx-amount" className="block text-xs font-semibold text-[#8C6D78]">
              Nominal (Rp)
            </label>
            <input
              id="tx-amount"
              type="number"
              min={100}
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="150000"
              className="mt-1 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-4 py-2 text-sm text-[#2B1B22] tabular-nums focus:border-[#D92B4B] focus:outline-none"
            />
          </div>
          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#D92B4B] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#B91C3C]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Catat
            </button>
          </div>
        </form>

        <div className="overflow-hidden rounded-2xl border border-[#FAD2DC] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#FAD2DC] bg-[#FFE8EE]/40 text-xs font-bold text-[#8C6D78]">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Keterangan</th>
                <th className="px-4 py-3">Jenis</th>
                <th className="px-4 py-3 text-right">Nominal</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#FAD2DC]/50">
              {entries.map((item) => (
                <tr key={item.id} className="hover:bg-[#FFFDF9]">
                  <td className="px-4 py-3 text-xs text-[#8C6D78] tabular-nums">{item.createdAt}</td>
                  <td className="px-4 py-3 font-semibold text-[#2B1B22]">{item.title}</td>
                  <td className="px-4 py-3 text-xs font-semibold">
                    {item.type === 'income' ? (
                      <span className="text-[#065F46]">Pemasukan</span>
                    ) : (
                      <span className="text-[#D92B4B]">Pengeluaran</span>
                    )}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-bold tabular-nums ${
                      item.type === 'income' ? 'text-[#065F46]' : 'text-[#D92B4B]'
                    }`}
                  >
                    {item.type === 'income' ? '+' : '-'} {formatRupiah(item.amount)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      aria-label={`Hapus transaksi ${item.title}`}
                      onClick={() => persist(entries.filter((e) => e.id !== item.id))}
                      className="rounded-full p-1.5 text-[#8C6D78] hover:bg-[#FFE8EE] hover:text-[#D92B4B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
