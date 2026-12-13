import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  Bed,
  AlertTriangle,
  TrendingUp,
  CheckCircle,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  Wallet,
  Sparkles,
  Users,
  User,
  Info,
} from 'lucide-react';
import { useAuth } from '../../auth/context/AuthContext';
import { ambilRingkasanLabaRugi, ambilTrenKeuangan } from '../../keuangan/services/keuanganService';
import LencanaPerubahan from '../../keuangan/components/LencanaPerubahan';
import { GrafikTren } from '../../keuangan/components/GrafikKeuangan';
import { ambilDaftarKamar } from '../../kamar/services/kamarService';
import { hitungKetersediaan, labelTipeKamar, adalahBerdua } from '../../kamar/utils/ketersediaanKamar';
import formatMataUang from '../../../shared/utils/formatMataUang';
import SkeletonLoader from '../../../shared/components/feedback/SkeletonLoader';
import LoncengNotifikasi from '../../notifikasi/components/LoncengNotifikasi';
import Reveal from '../../../shared/components/common/Reveal';

export const DasborPemilik = () => {
  const { pengguna } = useAuth();
  const [ringkasan, setRingkasan] = useState(null);
  const [tren, setTren] = useState([]);
  const [sedangMemuat, setSedangMemuat] = useState(true);

  const [daftarKamar, setDaftarKamar] = useState(null); // null = memuat
  const [galatKamar, setGalatKamar] = useState('');
  const ketersediaan = daftarKamar ? hitungKetersediaan(daftarKamar) : null;

  useEffect(() => {
    ambilRingkasanLabaRugi()
      .then((data) => setRingkasan(data))
      .catch((err) => console.error('Gagal mengambil ringkasan:', err))
      .finally(() => setSedangMemuat(false));
    ambilDaftarKamar()
      .then((data) => setDaftarKamar(data))
      .catch((err) => setGalatKamar(err.message || 'Gagal memuat data kamar.'));
    ambilTrenKeuangan(12)
      .then((data) => setTren(data))
      .catch((err) => console.error('Gagal mengambil tren:', err));
  }, []);

  return (
    <div className="space-y-10">
      {/* <!-- dikerjakan oleh Fathin Ahmad Zidan & Anggita Natarina --> */}
      {/* Header Editorial Bersih */}
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-garis">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black text-marun tracking-tight">
            Halo, {pengguna?.nama_lengkap || 'Pak Yusuf'}
          </h1>
          <p className="text-sm text-cokelat-tua/75 leading-relaxed">
            Pantau arus kas sewa, verifikasi pembayaran, dan okupansi kamar kos di sini.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/pemilik/keuangan"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-marun hover:bg-marun/90 text-permukaan text-xs sm:text-sm font-bold shadow-sm transition-colors"
          >
            <Wallet className="w-4 h-4 text-kuning-mas" />
            <span>Kelola Keuangan</span>
          </Link>
        </div>
      </header>

      {/* Banner Peringatan Verifikasi Pembayaran Tertunda */}
      {ringkasan && ringkasan.kamar_menunggu > 0 && (
        <Reveal>
          <div className="p-4 sm:p-5 rounded-2xl bg-latar border border-garis border-l-4 border-l-marun flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h3 className="font-bold text-sm text-marun">
                Ada {ringkasan.kamar_menunggu} Pembayaran Sewa Menunggu Verifikasi
              </h3>
              <p className="text-xs text-cokelat-tua/75">
                Mahasiswi telah mengunggah struk transfer. Tinjau bukti bayar untuk mencatatnya otomatis ke kas masuk.
              </p>
            </div>
            <Link
              to="/pemilik/verifikasi"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-marun hover:bg-marun/90 text-permukaan text-xs font-bold shrink-0 transition-colors"
            >
              <span>Verifikasi Sekarang</span>
              <CheckCircle className="w-3.5 h-3.5 text-kuning-mas" />
            </Link>
          </div>
        </Reveal>
      )}

      {/* Ringkasan Asimetris Keuangan & Okupansi (5 : 7) */}
      {sedangMemuat ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <SkeletonLoader varian="kartu" />
          </div>
          <div className="lg:col-span-7">
            <SkeletonLoader varian="kartu" />
          </div>
        </div>
      ) : ringkasan ? (
        <Reveal>
          <section
            aria-label="Ringkasan Keuangan dan Okupansi"
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
          >
            {/* Kiri (5 Kolom): Fokus Saldo Kas Bersih + Okupansi */}
            <div className="lg:col-span-5 rounded-3xl bg-marun text-permukaan p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-lg shadow-marun/15">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-widest text-kuning-mas">
                  Saldo Kas Bersih
                </span>
                <Wallet className="w-4 h-4 text-kuning-mas" />
              </div>

              <div className="space-y-1.5">
                <p className="text-3xl sm:text-4xl font-black tracking-tight tabular-nums text-permukaan">
                  {formatMataUang(ringkasan.saldo_bersih)}
                </p>
                <p className="text-xs sm:text-sm text-permukaan/80">
                  {ketersediaan
                    ? `Okupansi: ${ketersediaan.jumlahKamarTerisi}/${ketersediaan.totalKamar - ketersediaan.kamarPerbaikan} kamar terisi (${ketersediaan.persenOkupansi}%)`
                    : 'Memuat okupansi kamar…'}
                </p>
              </div>
            </div>

            {/* Kanan (7 Kolom): Strip Metrik Pelengkap */}
            <div className="lg:col-span-7 rounded-3xl bg-permukaan border border-garis p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-3 gap-6 items-center">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-emerald-700">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  Pemasukan
                </span>
                <p className="text-2xl font-black text-marun tabular-nums">
                  {formatMataUang(ringkasan.bulan_ini ? ringkasan.bulan_ini.pemasukan : ringkasan.total_pemasukan)}
                </p>
                <p className="text-xs text-cokelat-tua/65">
                  {ringkasan.kamar_lunas} lunas ({ringkasan.persentase_pelunasan}%)
                </p>
              </div>

              <div className="space-y-1.5 sm:border-l sm:border-garis sm:pl-6">
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-rose-700">
                  <ArrowDownRight className="w-3.5 h-3.5" />
                  Pengeluaran
                </span>
                <p className="text-2xl font-black text-marun tabular-nums">
                  {formatMataUang(ringkasan.bulan_ini ? ringkasan.bulan_ini.pengeluaran : ringkasan.total_pengeluaran)}
                </p>
                <p className="text-xs text-cokelat-tua/65">Bulan berjalan</p>
              </div>

              <div className="space-y-1.5 sm:border-l sm:border-garis sm:pl-6">
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-terakota">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Tunggakan
                </span>
                <p className="text-2xl font-black text-marun tabular-nums">
                  {ringkasan.kamar_menunggak} Kamar
                </p>
                <p className="text-xs text-cokelat-tua/65">
                  {formatMataUang(ringkasan.nominal_menunggak)}
                </p>
              </div>
            </div>
          </section>
        </Reveal>
      ) : null}

      {/* Tren kas 12 bulan */}
      {tren.length > 0 && (
        <Reveal delay={80}>
          <section aria-labelledby="judul-tren-dasbor" className="rounded-3xl border border-garis p-6 bg-permukaan space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h2 id="judul-tren-dasbor" className="text-sm font-bold text-marun">Tren Kas 12 Bulan Terakhir</h2>
              <Link to="/pemilik/keuangan" className="text-xs font-semibold text-terakota hover:underline">Lihat rincian keuangan</Link>
            </div>
            <GrafikTren bulan={tren} tinggi={240} />
          </section>
        </Reveal>
      )}

      {/* Denah okupansi: dihitung dari hunian aktif di database */}
      <Reveal delay={120}>
        <section aria-labelledby="judul-okupansi-kamar" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Bed className="w-5 h-5 text-marun" />
              <h2 id="judul-okupansi-kamar" className="text-lg font-bold text-marun">
                Denah Okupansi {ketersediaan ? ketersediaan.totalKamar : ''} Kamar Kos Putri Alhamra
              </h2>
            </div>
            {ketersediaan && (
              <p className="text-xs text-cokelat-tua/70 mt-0.5">
                {ketersediaan.kamar.filter((k) => !adalahBerdua(k.tipe)).length} kamar tipe sendiri &amp;{' '}
                {ketersediaan.kamar.filter((k) => adalahBerdua(k.tipe)).length} kamar tipe berdua
              </p>
            )}
          </div>
        </div>

        {galatKamar ? (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">{galatKamar}</p>
        ) : !ketersediaan ? (
          <SkeletonLoader />
        ) : (
          <div className="rounded-3xl bg-permukaan border border-garis p-5 sm:p-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {ketersediaan.kamar.map((kamar) => {
                const gaya = {
                  penuh: 'bg-latar/70 border-garis border-l-4 border-l-emerald-600',
                  sisa: 'bg-amber-50/60 border-amber-200/80 border-l-4 border-l-amber-500',
                  kosong: 'bg-kuning-mas/20 border-kuning-mas/60 border-l-4 border-l-kuning-mas',
                  perbaikan: 'bg-latar/40 border-garis border-l-4 border-l-cokelat-tua/30 opacity-65',
                }[kamar.kategori];
                return (
                  <div
                    key={kamar.id}
                    className={`p-3.5 rounded-xl border transition-colors flex flex-col justify-between gap-2 ${gaya}`}
                  >
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="font-black text-sm text-marun tabular-nums">
                        K{String(kamar.nomor).replace(/^K/i, '')}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          adalahBerdua(kamar.tipe) ? 'text-terakota' : 'text-cokelat-tua/50'
                        }`}
                      >
                        {labelTipeKamar(kamar.tipe)}
                      </span>
                    </div>

                    <div className="text-[11px] leading-snug">
                      {kamar.terisi > 0 && (
                        <p className="font-medium text-cokelat-tua/85 truncate">
                          {kamar.namaPenghuni.join(' & ')}
                        </p>
                      )}
                      {kamar.kategori === 'sisa' && (
                        <p className="font-bold text-amber-800 mt-0.5">
                          {kamar.sisa} tempat kosong
                        </p>
                      )}
                      {kamar.kategori === 'kosong' && (
                        <p className="font-bold text-marun">Siap Huni</p>
                      )}
                      {kamar.kategori === 'perbaikan' && (
                        <p className="font-semibold text-cokelat-tua/60">Perbaikan</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        </section>
      </Reveal>
    </div>
  );
};

export default DasborPemilik;
