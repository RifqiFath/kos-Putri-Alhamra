import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCard,
  Wrench,
  Plus,
  ArrowRight,
  FileCheck,
} from 'lucide-react';
import { useAuth } from '../../auth/context/AuthContext';
import formatMataUang from '../../../shared/utils/formatMataUang';
import DaftarTiketKerusakan from '../../laporan/components/DaftarTiketKerusakan';
import { ambilDaftarTagihan, pilihTagihanAktif } from '../../keuangan/services/keuanganService';
import { ambilSemuaTiket } from '../../laporan/services/kerusakanService';
import {
  LencanaStatusTagihan,
  LencanaPengingatJatuhTempo,
} from '../../keuangan/components/LencanaStatusTagihan';

export const DasborPenghuni = () => {
  const { pengguna } = useAuth();
  const [tagihanAktif, setTagihanAktif] = useState(null);
  const [jumlahTiketAktif, setJumlahTiketAktif] = useState(0);

  useEffect(() => {
    const tenantId = pengguna?.id || 'usr-tenant-003';
    ambilDaftarTagihan({ tenant_id: tenantId }).then((data) => {
      if (data && data.length > 0) {
        setTagihanAktif(pilihTagihanAktif(data));
      } else {
        setTagihanAktif(null);
      }
    });

    ambilSemuaTiket().then((tiket) => {
      // aktif = masih menunggu atau sedang diproses (ditolak & dibatalkan sudah masuk riwayat)
      const aktif = (tiket || []).filter((t) => ['menunggu', 'diproses'].includes(t.status));
      setJumlahTiketAktif(aktif.length);
    });
  }, [pengguna]);

  return (
    <div className="space-y-10">
      {/* Header Bersih */}
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-garis">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black text-marun tracking-tight">
            Halo, {pengguna?.nama_lengkap || 'Penghuni'}
          </h1>
          <p className="text-sm text-cokelat-tua/75">
            Pantau tagihan sewa dan laporan kerusakan fasilitas kamu di sini.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/penghuni/lapor-kerusakan"
            className="tombol-marun py-3 px-5 text-sm gap-2 shadow-sm"
          >
            <Plus className="w-4 h-4 text-kuning-mas" />
            <span>Lapor Kerusakan</span>
          </Link>
        </div>
      </header>

      {/* Ringkasan 2 Kolom Operasional Penghuni */}
      <section aria-label="Ringkasan Status Penghuni" className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 1. Tagihan Sewa */}
        <div className="rounded-2xl bg-permukaan border border-garis p-6 flex flex-col justify-between space-y-5 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-terakota">
                Tagihan Bulan Berjalan
              </span>
              <CreditCard className="w-4 h-4 text-marun/70" />
            </div>

            {tagihanAktif ? (
              <div>
                <p className="text-2xl font-black text-marun">
                  {formatMataUang(tagihanAktif.nominal)}
                </p>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <LencanaStatusTagihan status={tagihanAktif.status} />
                  {tagihanAktif.pengingat && (
                    <LencanaPengingatJatuhTempo pengingat={tagihanAktif.pengingat} />
                  )}
                </div>
              </div>
            ) : (
              <div>
                <p className="text-xl font-bold text-cokelat-tua">
                  Belum ada tagihan
                </p>
                <p className="text-xs text-cokelat-tua/65 mt-1">
                  Tagihan sewa muncul menjelang jatuh tempo kamarmu (tanggal masuk dikurangi 1 hari setiap bulan).
                </p>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-garis">
            <Link
              to="/penghuni/tagihan"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-marun hover:text-terakota transition-colors"
            >
              {tagihanAktif?.status === 'lunas' ? (
                <>
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>Lihat Kuitansi Digital</span>
                </>
              ) : (
                <>
                  <span>Kelola Tagihan & Pembayaran</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </Link>
          </div>
        </div>

        {/* 2. Laporan Fasilitas */}
        <div className="rounded-2xl bg-permukaan border border-garis p-6 flex flex-col justify-between space-y-5 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-terakota">
                Laporan Fasilitas
              </span>
              <Wrench className="w-4 h-4 text-marun/70" />
            </div>

            <div>
              <p className="text-2xl font-black text-marun">
                {jumlahTiketAktif} Aktif
              </p>
              <p className="text-xs text-cokelat-tua/65 mt-1">
                {jumlahTiketAktif > 0
                  ? 'Laporan kerusakan sedang dalam antrean atau penanganan penjaga.'
                  : 'Belum ada kendala fasilitas yang sedang dilaporkan.'}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-garis">
            <Link
              to="/penghuni/lapor-kerusakan"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-marun hover:text-terakota transition-colors"
            >
              <span>Buat Laporan Baru</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Modul Pelacakan Progres Laporan Tiket */}
      <section aria-labelledby="judul-status-tiket">
        <DaftarTiketKerusakan
          peranPengguna="tenant"
          judulBagian="Riwayat Laporan Kerusakan"
        />
      </section>
    </div>
  );
};

export default DasborPenghuni;
