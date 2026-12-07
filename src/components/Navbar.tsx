import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const location = useLocation();
  const { buyerEmail, adminToken } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isCatalog = location.pathname === '/' || location.pathname.startsWith('/app/');
  const isLibrary = location.pathname.startsWith('/dashboard/library');
  const isAdmin = location.pathname.startsWith('/admin');

  return (
    <header className="sticky top-0 z-40 border-b border-[#FAD2DC] bg-[#FFFDF9]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6 sm:py-3.5">
        <Link
          to="/"
          className="text-xl font-extrabold tracking-tight text-[#2B1B22] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92B4B] rounded-md"
        >
          AppLapak
        </Link>

        <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-6 text-sm font-semibold">
          <Link
            to="/#katalog"
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#D92B4B] ${
              isCatalog ? 'text-[#D92B4B]' : 'text-[#8C6D78]'
            }`}
          >
            Katalog Aplikasi
          </Link>
          <Link
            to="/dashboard/library"
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#D92B4B] ${
              isLibrary ? 'text-[#D92B4B]' : 'text-[#8C6D78]'
            }`}
          >
            Koleksi Saya
          </Link>
          <Link
            to={adminToken ? '/admin/apps' : '/admin/login'}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#D92B4B] ${
              isAdmin ? 'text-[#D92B4B]' : 'text-[#8C6D78]'
            }`}
          >
            Panel Admin
          </Link>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {buyerEmail ? (
            <Link
              to="/dashboard/library"
              className="rounded-full bg-[#D1FAE5] px-4 py-2 text-xs font-bold text-[#065F46] whitespace-nowrap shrink-0 transition-transform hover:scale-[1.02]"
            >
              Koleksi: {buyerEmail.split('@')[0]}
            </Link>
          ) : (
            <Link
              to="/run/notamanis"
              className="rounded-full bg-[#D92B4B] px-4 py-2 text-xs font-bold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#B91C3C] sm:px-5"
            >
              Coba Demo Gratis
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#FAD2DC] bg-white text-[#2B1B22] md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav aria-label="Navigasi seluler" className="border-t border-[#FAD2DC] bg-[#FFFDF9] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-2 text-sm font-semibold">
            <Link
              to="/#katalog"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-3 py-2 text-[#2B1B22] hover:bg-[#FFE8EE]"
            >
              Katalog Aplikasi
            </Link>
            <Link
              to="/dashboard/library"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-3 py-2 text-[#2B1B22] hover:bg-[#FFE8EE]"
            >
              Koleksi Saya
            </Link>
            <Link
              to={adminToken ? '/admin/apps' : '/admin/login'}
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-3 py-2 text-[#2B1B22] hover:bg-[#FFE8EE]"
            >
              Panel Admin
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
