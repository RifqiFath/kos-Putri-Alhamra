import React from 'react';
import RingkasanKebersihanHariIni from '../../components/kebersihan/RingkasanKebersihanHariIni';
import RiwayatKebersihan from '../../components/kebersihan/RiwayatKebersihan';

// Pemilik memantau kebersihan harian: hari ini + riwayat dengan foto bukti
export const LaporanKebersihan = () => (
  <div className="space-y-8">
    <header className="pb-5 border-b border-garis space-y-1">
      <h1 className="text-2xl sm:text-3xl font-black text-marun tracking-tight">Laporan Kebersihan</h1>
      <p className="text-sm text-cokelat-tua/75">
        Petugas kebersihan memfoto setiap area setelah dibersihkan (mulai jam 09.00). Klik foto untuk memperbesar.
      </p>
    </header>
    <RingkasanKebersihanHariIni />
    <RiwayatKebersihan />
  </div>
);

export default LaporanKebersihan;
