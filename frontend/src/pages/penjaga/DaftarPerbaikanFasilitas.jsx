import React from 'react';
import DaftarTiketKerusakan from '../../components/cards/DaftarTiketKerusakan';
import { useAuth } from '../../context/AuthContext';
import GrafikLaporanKategori from '../../components/cards/GrafikLaporanKategori';

export const DaftarPerbaikanFasilitas = () => {
  const { pengguna } = useAuth();

  return (
    <div className="space-y-6">
      {/* <!-- dikerjakan oleh Syifa 'Alin Anufy (Modul Pemantauan & Perbaikan Fasilitas) --> */}
      {/* Grafik hanya untuk pemilik & penjaga (rute ini memang hanya untuk mereka) */}
      {(pengguna?.role === 'owner' || pengguna?.role === 'staff') && <GrafikLaporanKategori />}
      <DaftarTiketKerusakan
        peranPengguna={pengguna?.role || 'staff'}
        judulBagian="Manajemen & Riwayat Perbaikan Fasilitas Kos"
      />
    </div>
  );
};

export default DaftarPerbaikanFasilitas;
