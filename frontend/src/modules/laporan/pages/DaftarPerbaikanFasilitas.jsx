import React from 'react';
import DaftarTiketKerusakan from '../components/DaftarTiketKerusakan';
import { useAuth } from '../../auth/context/AuthContext';
import GrafikLaporanKategori from '../components/GrafikLaporanKategori';
import Reveal from '../../../shared/components/common/Reveal';

export const DaftarPerbaikanFasilitas = () => {
  const { pengguna } = useAuth();

  return (
    <div className="space-y-8">
      {/* <!-- dikerjakan oleh Syifa 'Alin Anufy (Modul Pemantauan & Perbaikan Fasilitas) --> */}
      {/* Grafik hanya untuk pemilik & penjaga (rute ini memang hanya untuk mereka) */}
      {(pengguna?.role === 'owner' || pengguna?.role === 'staff') && (
        <Reveal>
          <GrafikLaporanKategori />
        </Reveal>
      )}
      <Reveal delay={80}>
        <div className="pt-4 border-t border-garis">
          <DaftarTiketKerusakan
            peranPengguna={pengguna?.role || 'staff'}
            judulBagian="Manajemen & Riwayat Perbaikan Fasilitas Kos"
          />
        </div>
      </Reveal>
    </div>
  );
};

export default DaftarPerbaikanFasilitas;
