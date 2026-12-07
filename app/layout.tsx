import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

export const metadata: Metadata = {
  title: 'AppLapak — Coba Aplikasi Langsung di Web, Buka Full Version Instan',
  description: 'Marketplace aplikasi web interaktif tanpa ongkir dan tanpa instalasi.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className={`${plusJakarta.className} bg-[#FFFDF9] text-[#2B1B22] antialiased`}>
        {children}
      </body>
    </html>
  );
}