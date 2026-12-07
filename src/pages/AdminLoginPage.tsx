import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { adminToken, setAdminSession } = useAuth();
  const [needsBootstrap, setNeedsBootstrap] = useState<boolean | null>(null);
  const [email, setEmail] = useState('admin@applapak.id');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (adminToken) {
      navigate('/admin/apps', { replace: true });
      return;
    }
    fetch('/api/auth/admin/status')
      .then((res) => res.json() as Promise<{ needsBootstrap: boolean }>)
      .then((data) => setNeedsBootstrap(Boolean(data.needsBootstrap)))
      .catch(() => setNeedsBootstrap(false));
  }, [adminToken, navigate]);

  async function handleBootstrap(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (password.length < 8) {
      setErrorMsg('Kata sandi minimal 8 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { adminToken?: string; email?: string; error?: string };
      if (!res.ok || !data.adminToken || !data.email) {
        setErrorMsg(data.error || 'Gagal mengklaim akses Admin.');
        return;
      }
      setAdminSession(data.adminToken, data.email);
      navigate('/admin/apps', { replace: true });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { adminToken?: string; email?: string; error?: string };
      if (!res.ok || !data.adminToken || !data.email) {
        setErrorMsg(data.error || 'Email atau kata sandi Admin salah.');
        return;
      }
      setAdminSession(data.adminToken, data.email);
      navigate('/admin/apps', { replace: true });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FFFDF9] text-[#2B1B22]">
      <Navbar />

      <main className="mx-auto max-w-md px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-[#FAD2DC] bg-white p-7 shadow-[0_12px_32px_-8px_rgba(217,43,75,0.08)]">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#FFE8EE] text-[#D92B4B]">
            {needsBootstrap ? <ShieldCheck className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
          </div>

          {needsBootstrap === null ? (
            <p className="mt-4 text-sm text-[#8C6D78]">Memeriksa status Panel Admin...</p>
          ) : needsBootstrap ? (
            <form onSubmit={handleBootstrap} className="mt-4 space-y-4">
              <h1 className="text-2xl font-extrabold text-[#2B1B22]">Aktivasi Perdana Admin Studio</h1>
              <p className="text-sm leading-relaxed text-[#8C6D78]">
                Buat kata sandi pengelola untuk akun <strong className="text-[#2B1B22]">admin@applapak.id</strong>. Pengaturan awal ini hanya berjalan sekali.
              </p>

              {errorMsg && (
                <div className="rounded-2xl bg-[#FFE8EE] p-3 text-xs font-bold text-[#D92B4B]">{errorMsg}</div>
              )}

              <div>
                <label htmlFor="admin-claim-pass" className="block text-xs font-bold text-[#2B1B22]">
                  Kata Sandi Baru (Min. 8 karakter)
                </label>
                <input
                  id="admin-claim-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-5 py-3 text-sm focus:border-[#D92B4B] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="admin-claim-confirm" className="block text-xs font-bold text-[#2B1B22]">
                  Konfirmasi Kata Sandi
                </label>
                <input
                  id="admin-claim-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-5 py-3 text-sm focus:border-[#D92B4B] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-[#D92B4B] px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-[#B91C3C] disabled:opacity-50"
              >
                {submitting ? 'Menyimpan...' : 'Aktifkan & Masuk ke Panel Admin'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="mt-4 space-y-4">
              <h1 className="text-2xl font-extrabold text-[#2B1B22]">Login Admin Studio</h1>
              <p className="text-sm text-[#8C6D78]">
                Khusus pengelola toko untuk mengunggah aplikasi web, mengatur fitur demo, dan memantau pesanan.
              </p>

              {errorMsg && (
                <div className="rounded-2xl bg-[#FFE8EE] p-3 text-xs font-bold text-[#D92B4B]">{errorMsg}</div>
              )}

              <div>
                <label htmlFor="admin-email" className="block text-xs font-bold text-[#2B1B22]">
                  Email Admin
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-5 py-3 text-sm focus:border-[#D92B4B] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-xs font-bold text-[#2B1B22]">
                  Kata Sandi Admin
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-5 py-3 text-sm focus:border-[#D92B4B] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-[#D92B4B] px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-[#B91C3C] disabled:opacity-50"
              >
                {submitting ? 'Memverifikasi...' : 'Masuk ke Admin Studio'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
