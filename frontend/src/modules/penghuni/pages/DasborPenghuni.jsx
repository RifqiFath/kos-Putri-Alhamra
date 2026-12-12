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
import LoncengNotifikasi from '../../notifikasi/components/LoncengNotifikasi';
import Reveal from '../../../shared/components/common/Reveal';

const LABEL_STATUS_TAGIHAN = {
  belum_bayar: 'Belum Bayar',
  menunggu_verifikasi: 'Menunggu Verifikasi',
  lunas: 'Lunas',
  ditolak: 'Ditolak',
  terlambat: 'Terlambat',
};

export const DasborPenghuni = () => {
  const { pengguna } = useAuth();
  const [tagihanAktif, setTagihanAktif] = useState(null);
  const [jumlahTiketAktif, setJumlahTiketAktif] = useState(0);
  const [memuat, setMemuat] = useState(true);

  useEffect(() => {
    let aktif = true;
    const tenantId = pengguna?.id || 'usr-tenant-003';

    Promise.all([
      ambilDaftarTagihan({ tenant_id: tenantId })
        .then((data) => {
          if (!aktif) return;
          setTagihanAktif(data && data.length > 0 ? pilihTagihanAktif(data) : null);
        })
        .catch(() => {
          if (aktif) setTagihanAktif(null);
        }),
      ambilSemuaTiket()
        .then((tiket) => {
          if (!aktif) return;
          const tiketBerjalan = (tiket || []).filter((t) =>
            ['menunggu', 'diproses'].includes(t.status)
          );
          setJumlahTiketAktif(tiketBerjalan.length);
        })
        .catch(() => {
          if (aktif) setJumlahTiketAktif(0);
        }),
    ]).finally(() => {
      if (aktif) setMemuat(false);
    });

    return () => {
      aktif = false;
    };
  }, [pengguna]);

  const adaTagihanBelumLunas =
    tagihanAktif && tagihanAktif.status !== 'lunas';

  return (
    <div className="space-y-10">
      {/* Header Editorial Bersih */}
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-garis">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black text-marun tracking-tight">
            Halo, {pengguna?.nama_lengkap || 'Penghuni'}
          </h1>
          <p className="text-sm text-cokelat-tua/75 leading-relaxed">
            Pantau tagihan sewa dan progres perbaikan fasilitas kamarmu di sini.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden md:block">
            <LoncengNotifikasi varian="ikon" />
          </div>
          <Link
            to="/penghuni/lapor-kerusakan"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-marun hover:bg-marun/90 text-permukaan text-xs sm:text-sm font-bold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4 text-kuning-mas" />
            <span>Lapor Kerusakan</span>
          </Link>
        </div>
      </header>

      {/* Ringkasan Asimetris (7 : 5) */}
      <Reveal>
        <section
          aria-label="Ringkasan Status Penghuni"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
        >
        {/* Kiri (7 Kolom): Fokus Utama Tagihan Sewa */}
        <div
          className={`lg:col-span-7 rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6 border transition-colors ${
            adaTagihanBelumLunas
              ? 'bg-marun text-permukaan border-marun shadow-lg shadow-marun/15'
              : 'bg-permukaan text-cokelat-tua border-garis'
          }`}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span
                className={`text-xs font-bold uppercase tracking-widest ${
                  adaTagihanBelumLunas ? 'text-kuning-mas' : 'text-terakota'
                }`}
              >
                Tagihan Bulan Berjalan
              </span>
              <CreditCard
                className={`w-4 h-4 ${
                  adaTagihanBelumLunas ? 'text-kuning-mas' : 'text-marun/60'
                }`}
              />
            </div>

            {memuat ? (
              <div className="space-y-2.5 py-2 animate-pulse">
                <div
                  className={`h-9 w-44 rounded-lg ${
                    adaTagihanBelumLunas ? 'bg-permukaan/20' : 'bg-garis'
                  }`}
                />
                <div
                  className={`h-4 w-56 rounded ${
                    adaTagihanBelumLunas ? 'bg-permukaan/15' : 'bg-garis/70'
                  }`}
                />
              </div>
            ) : tagihanAktif ? (
              <div className="space-y-2">
                <p
                  className={`text-3xl sm:text-4xl font-black tracking-tight tabular-nums ${
                    adaTagihanBelumLunas ? 'text-permukaan' : 'text-marun'
                  }`}
                >
                  {formatMataUang(tagihanAktif.nominal)}
                </p>
                <div
                  className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm font-semibold ${
                    adaTagihanBelumLunas
                      ? 'text-permukaan/85'
                      : 'text-cokelat-tua/75'
                  }`}
                >
                  <span>
                    Status:{' '}
                    <strong
                      className={
                        adaTagihanBelumLunas ? 'text-kuning-mas' : 'text-emerald-700'
                      }
                    >
                      {LABEL_STATUS_TAGIHAN[tagihanAktif.status] || tagihanAktif.status}
                    </strong>
                  </span>
                  {tagihanAktif.pengingat?.teks && (
                    <>
                      <span className="opacity-40">·</span>
                      <span>{tagihanAktif.pengingat.teks}</span>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <p className="text-xl sm:text-2xl font-black text-marun">
                  Belum ada tagihan aktif
                </p>
                <p className="text-xs sm:text-sm text-cokelat-tua/70 leading-relaxed max-w-md">
                  Tagihan sewa terbit otomatis menjelang jatuh tempo kamarmu
                  (sehari sebelum tanggal masuk setiap bulan).
                </p>
              </div>
            )}
          </div>

          <div
            className={`pt-4 border-t ${
              adaTagihanBelumLunas ? 'border-permukaan/15' : 'border-garis'
            }`}
          >
            <Link
              to="/penghuni/tagihan"
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-colors ${
                adaTagihanBelumLunas
                  ? 'bg-kuning-mas text-marun hover:bg-kuning-mas/90'
                  : 'bg-latar text-marun border border-garis hover:border-marun/40'
              }`}
            >
              {tagihanAktif?.status === 'lunas' ? (
                <>
                  <FileCheck className="w-4 h-4" />
                  <span>Lihat Kuitansi Digital</span>
                </>
              ) : (
                <>
                  <span>Kelola Tagihan &amp; Pembayaran</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Link>
          </div>
        </div>

        {/* Kanan (5 Kolom): Status Laporan Fasilitas */}
        <div className="lg:col-span-5 rounded-3xl bg-permukaan border border-garis p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-widest text-terakota">
                Laporan Fasilitas
              </span>
              <Wrench className="w-4 h-4 text-marun/60" />
            </div>

            {memuat ? (
              <div className="space-y-2.5 py-2 animate-pulse">
                <div className="h-9 w-28 rounded-lg bg-garis" />
                <div className="h-4 w-48 rounded bg-garis/70" />
              </div>
            ) : (
              <div className="space-y-1.5">
                <p className="text-3xl sm:text-4xl font-black text-marun tracking-tight tabular-nums">
                  {jumlahTiketAktif} Aktif
                </p>
                <p className="text-xs sm:text-sm text-cokelat-tua/70 leading-relaxed">
                  {jumlahTiketAktif > 0
                    ? 'Laporan kerusakan sedang dalam antrean atau penanganan penjaga.'
                    : 'Belum ada kendala fasilitas yang sedang dilaporkan.'}
                </p>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-garis">
            <Link
              to="/penghuni/lapor-kerusakan"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-latar border border-garis hover:border-marun/40 text-xs sm:text-sm font-bold text-marun transition-colors"
            >
              <span>Buat Laporan Baru</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
        </section>
      </Reveal>

      {/* Modul Pelacakan Progres Laporan Tiket */}
      <Reveal delay={100}>
        <section
          aria-labelledby="judul-status-tiket"
          className="pt-4 border-t border-garis"
        >
          <DaftarTiketKerusakan
            peranPengguna="tenant"
            judulBagian="Riwayat Laporan Kerusakan"
          />
        </section>
      </Reveal>
    </div>
  );
};

export default DasborPenghuni;
