import React from 'react';
import RiwayatKebersihan from '../../components/kebersihan/RiwayatKebersihan';

// Riwayat kebersihan untuk petugas (sama dengan yang dilihat pemilik)
export const RiwayatKebersihanPetugas = () => (
  <div className="space-y-6">
    <header className="pb-5 border-b border-garis space-y-1">
      <h1 className="text-2xl sm:text-3xl font-black text-marun tracking-tight">Riwayat Kebersihan</h1>
      <p className="text-sm text-cokelat-tua/75">Area yang sudah dibersihkan beberapa hari terakhir, lengkap dengan fotonya.</p>
    </header>
    <RiwayatKebersihan judul="Rekap Harian" />
  </div>
);

export default RiwayatKebersihanPetugas;
