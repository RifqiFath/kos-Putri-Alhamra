import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Hook paginasi sisi klien.
 * - `daftar`: array yang sudah difilter.
 * - `ukuran`: jumlah item per halaman (default 10).
 * - `kunciReset`: daftar nilai filter; jika salah satunya berubah, kembali ke halaman 1.
 * Mengembalikan item halaman aktif + props untuk komponen <Paginasi />.
 */
export const usePaginasi = (daftar, ukuran = 10, kunciReset = []) => {
  const [halaman, setHalaman] = useState(1);
  const totalHalaman = Math.max(1, Math.ceil(daftar.length / ukuran));
  const kunci = JSON.stringify(kunciReset);

  // Filter/tab/pencarian berubah -> mulai lagi dari halaman 1
  useEffect(() => {
    setHalaman(1);
  }, [kunci]);

  // Data berkurang (mis. setelah verifikasi) -> jangan tertinggal di halaman kosong
  const halamanAman = Math.min(halaman, totalHalaman);
  const mulai = (halamanAman - 1) * ukuran;

  return {
    itemHalaman: daftar.slice(mulai, mulai + ukuran),
    propsPaginasi: {
      halaman: halamanAman,
      totalHalaman,
      totalItem: daftar.length,
      ukuran,
      onGanti: setHalaman,
    },
  };
};

/** Nomor halaman yang ditampilkan: 1 … 4 5 6 … 20 */
const susunNomor = (aktif, total) => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const hasil = [1];
  const kiri = Math.max(2, aktif - 1);
  const kanan = Math.min(total - 1, aktif + 1);
  if (kiri > 2) hasil.push('…kiri');
  for (let i = kiri; i <= kanan; i++) hasil.push(i);
  if (kanan < total - 1) hasil.push('…kanan');
  hasil.push(total);
  return hasil;
};

/**
 * Kontrol paginasi: "Menampilkan 11–20 dari 460" + Sebelumnya / nomor / Berikutnya.
 * Saat halaman berganti, layar digulir ke awal daftar (elemen di atas komponen ini
 * tidak perlu ref; cukup taruh <Paginasi /> langsung di bawah daftar).
 */
const Paginasi = ({ halaman, totalHalaman, totalItem, ukuran, onGanti }) => {
  const jangkar = useRef(null);
  if (totalItem <= ukuran) return null;

  const ganti = (h) => {
    if (h < 1 || h > totalHalaman || h === halaman) return;
    onGanti(h);
    // Gulir ke atas daftar supaya item pertama halaman baru langsung terlihat
    const wadah = jangkar.current?.parentElement;
    const daftar = wadah?.firstElementChild;
    (daftar || wadah)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const awal = (halaman - 1) * ukuran + 1;
  const akhir = Math.min(halaman * ukuran, totalItem);
  const kelasTombol =
    'inline-flex items-center justify-center min-w-9 h-9 px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <nav
      ref={jangkar}
      aria-label="Navigasi halaman"
      className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2"
    >
      <p className="text-xs text-cokelat-tua/65">
        Menampilkan <span className="font-semibold text-cokelat-tua">{awal}–{akhir}</span> dari{' '}
        <span className="font-semibold text-cokelat-tua">{totalItem}</span>
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => ganti(halaman - 1)}
          disabled={halaman === 1}
          className={`${kelasTombol} border-garis bg-permukaan text-cokelat-tua hover:border-marun hover:text-marun`}
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="hidden sm:inline ml-1">Sebelumnya</span>
        </button>

        {susunNomor(halaman, totalHalaman).map((n) =>
          typeof n === 'string' ? (
            <span key={n} className="px-1 text-xs text-cokelat-tua/50">…</span>
          ) : (
            <button
              key={n}
              type="button"
              onClick={() => ganti(n)}
              aria-current={n === halaman ? 'page' : undefined}
              className={`${kelasTombol} ${
                n === halaman
                  ? 'bg-marun border-marun text-permukaan'
                  : 'border-garis bg-permukaan text-cokelat-tua hover:border-marun hover:text-marun'
              }`}
            >
              {n}
            </button>
          ),
        )}

        <button
          type="button"
          onClick={() => ganti(halaman + 1)}
          disabled={halaman === totalHalaman}
          className={`${kelasTombol} border-garis bg-permukaan text-cokelat-tua hover:border-marun hover:text-marun`}
        >
          <span className="hidden sm:inline mr-1">Berikutnya</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </nav>
  );
};

export default Paginasi;
