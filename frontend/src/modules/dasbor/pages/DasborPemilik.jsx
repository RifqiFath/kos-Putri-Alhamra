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
    <div className="space-y-8">
      {/* <!-- dikerjakan oleh Fathin Ahmad Zidan & Anggita Natarina --> */}
      {/* Header Dasbor */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-garis">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-marun">Dasbor Pemilik Kos (Owner)</h1>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-marun text-kuning-mas border border-kuning-mas/30">
              Hak Akses Penuh
            </span>
          </div>
          <p className="text-sm text-cokelat-tua/75 mt-0.5">
            Selamat datang, {pengguna?.nama_lengkap || 'Pak Yusuf'}. Pantau operasional, arus kas sewa, dan okupansi kamar secara real-time.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-kuning-mas/20 border border-kuning-mas/40 text-xs font-bold text-cokelat-tua shadow-sm">
            <Bed className="w-4 h-4 text-terakota" />
            <span>
              {ketersediaan
                ? `Okupansi: ${ketersediaan.jumlahKamarTerisi} / ${ketersediaan.totalKamar - ketersediaan.kamarPerbaikan} Kamar Terisi (${ketersediaan.persenOkupansi}%)`
                : 'Okupansi: memuat…'}
            </span>
          </div>
          {ketersediaan && (
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-garis text-xs font-bold text-cokelat-tua shadow-sm">
              <span>{ketersediaan.jumlahKamarKosong} kamar kosong</span>
              <span className="text-cokelat-tua/30">·</span>
              <span>{ketersediaan.jumlahTempatKosongBerdua} tempat kosong di kamar berdua</span>
            </div>
          )}
        </div>
      </div>

      {/* Banner Peringatan Verifikasi Pembayaran Tertunda */}
      {ringkasan && ringkasan.kamar_menunggu > 0 && (
        <div className="p-4 sm:p-5 rounded-3xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fadeIn shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold shrink-0 shadow-md">
              <Clock className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-blue-950">
                Ada {ringkasan.kamar_menunggu} Pembayaran Sewa Menunggu Verifikasi
              </h3>
              <p className="text-xs text-blue-900/80 mt-0.5">
                Mahasiswi telah mengunggah struk transfer. Tinjau bukti bayar untuk mencatatnya otomatis ke kas masuk.
              </p>
            </div>
          </div>
          <Link
            to="/pemilik/verifikasi"
            className="tombol-marun py-2 px-4 text-xs font-bold gap-1.5 shrink-0 shadow-sm"
          >
            <span>Verifikasi Sekarang</span>
            <CheckCircle className="w-3.5 h-3.5 text-kuning-mas" />
          </Link>
        </div>
      )}

      {/* Metrik Utama Bento Keuangan */}
      {sedangMemuat ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <SkeletonLoader varian="kartu" />
          <SkeletonLoader varian="kartu" />
          <SkeletonLoader varian="kartu" />
          <SkeletonLoader varian="kartu" />
        </div>
      ) : ringkasan ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Pemasukan */}
          <div className="kartu-bento p-5 space-y-2 border-emerald-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Pemasukan Bulan Ini
              </span>
              <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-emerald-800">
              {formatMataUang(ringkasan.bulan_ini ? ringkasan.bulan_ini.pemasukan : ringkasan.total_pemasukan)}
            </p>
            {ringkasan.perubahan_sebanding && (
              <LencanaPerubahan persen={ringkasan.perubahan_sebanding.pemasukan_persen} bagusKalauNaik keterangan="vs periode sama bulan lalu" />
            )}
            <p className="text-xs text-cokelat-tua/70">
              Keseluruhan: {formatMataUang(ringkasan.total_pemasukan)} · {ringkasan.kamar_lunas} sewa lunas ({ringkasan.persentase_pelunasan}%)
            </p>
          </div>

          {/* Pengeluaran */}
          <div className="kartu-bento p-5 space-y-2 border-rose-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-800">
                Pengeluaran Bulan Ini
              </span>
              <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
                <ArrowDownRight className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-rose-800">
              {formatMataUang(ringkasan.bulan_ini ? ringkasan.bulan_ini.pengeluaran : ringkasan.total_pengeluaran)}
            </p>
            {ringkasan.perubahan_sebanding && (
              <LencanaPerubahan persen={ringkasan.perubahan_sebanding.pengeluaran_persen} bagusKalauNaik={false} keterangan="vs periode sama bulan lalu" />
            )}
            <p className="text-xs text-cokelat-tua/70">Keseluruhan: {formatMataUang(ringkasan.total_pengeluaran)}</p>
          </div>

          {/* Saldo Bersih */}
          <div className="kartu-bento p-5 space-y-2 border-marun/20 bg-gradient-to-br from-permukaan to-kuning-mas/10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-marun">
                Saldo Kas Bersih (Keseluruhan)
              </span>
              <div className="w-7 h-7 rounded-lg bg-marun text-kuning-mas flex items-center justify-center font-bold">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <p
              className={`text-2xl font-extrabold ${
                ringkasan.saldo_bersih >= 0 ? 'text-marun' : 'text-rose-700'
              }`}
            >
              {formatMataUang(ringkasan.saldo_bersih)}
            </p>
            <p className="text-xs text-cokelat-tua/70">Arus kas bersih berjalan</p>
          </div>

          {/* Kamar Menunggak */}
          <div className="kartu-bento p-5 space-y-2 border-amber-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Tunggakan Sewa
              </span>
              <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-amber-700">
              {ringkasan.kamar_menunggak} Kamar
            </p>
            <p className="text-xs text-cokelat-tua/70">
              {ringkasan.tagihan_menunggak} tagihan lewat jatuh tempo · {formatMataUang(ringkasan.nominal_menunggak)}
            </p>
            {ringkasan.kamar_belum_jatuh_tempo > 0 && (
              <p className="text-[11px] text-cokelat-tua/55">
                Belum jatuh tempo: {ringkasan.kamar_belum_jatuh_tempo} kamar · {formatMataUang(ringkasan.nominal_belum_jatuh_tempo)}
              </p>
            )}
          </div>
        </div>
      ) : null}

      {/* Tren kas 12 bulan */}
      {tren.length > 0 && (
        <section aria-labelledby="judul-tren-dasbor" className="kartu-bento p-5 bg-permukaan space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 id="judul-tren-dasbor" className="text-sm font-bold text-marun">Tren Kas 12 Bulan Terakhir</h2>
            <Link to="/pemilik/keuangan" className="text-xs font-semibold text-terakota hover:underline">Lihat rincian keuangan</Link>
          </div>
          <GrafikTren bulan={tren} tinggi={240} />
        </section>
      )}

      {/* Denah okupansi: dihitung dari hunian aktif di database */}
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
          {ketersediaan && (
            <div className="flex items-center gap-3 text-xs flex-wrap">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
                <span className="text-cokelat-tua font-medium">Penuh ({ketersediaan.kamar.filter((k) => k.kategori === 'penuh').length})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-amber-400"></span>
                <span className="text-cokelat-tua font-medium">Sisa 1 tempat ({ketersediaan.kamarSisa.length})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-kuning-mas ring-2 ring-kuning-mas/40"></span>
                <span className="font-bold text-terakota">Kosong ({ketersediaan.jumlahKamarKosong})</span>
              </div>
              {ketersediaan.kamarPerbaikan > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-gray-400"></span>
                  <span className="text-cokelat-tua font-medium">Perbaikan ({ketersediaan.kamarPerbaikan})</span>
                </div>
              )}
            </div>
          )}
        </div>

        {galatKamar ? (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">{galatKamar}</p>
        ) : !ketersediaan ? (
          <SkeletonLoader />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {ketersediaan.kamar.map((kamar) => {
              const gaya = {
                penuh: 'bg-white border-emerald-200/80 hover:border-emerald-400 shadow-sm',
                sisa: 'bg-amber-50 border-amber-300 hover:border-amber-400 shadow-sm',
                kosong: 'bg-kuning-mas/20 border-kuning-mas border-2 hover:bg-kuning-mas/30 shadow-md ring-2 ring-kuning-mas/20',
                perbaikan: 'bg-gray-100 border-gray-300 opacity-80',
              }[kamar.kategori];
              return (
                <div key={kamar.id} className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between ${gaya}`}>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-extrabold text-sm text-marun">Kamar {kamar.nomor}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold whitespace-nowrap ${
                        adalahBerdua(kamar.tipe)
                          ? 'bg-terakota/15 text-terakota border border-terakota/30'
                          : 'bg-latar text-cokelat-tua border border-garis'
                      }`}
                    >
                      {labelTipeKamar(kamar.tipe)}
                    </span>
                  </div>
                  <div className="mt-2.5 pt-2 border-t border-garis/60 text-xs space-y-1">
                    {kamar.terisi > 0 && (
                      <div className="flex items-center gap-1 text-[11px] text-cokelat-tua/80 truncate">
                        <User className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span className="truncate">{kamar.namaPenghuni.join(' & ')}</span>
                      </div>
                    )}
                    {kamar.kategori === 'sisa' && (
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-200 text-amber-900">
                        {kamar.sisa} tempat kosong
                      </span>
                    )}
                    {kamar.kategori === 'kosong' && (
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-marun text-kuning-mas">
                        Siap Huni
                      </span>
                    )}
                    {kamar.kategori === 'perbaikan' && (
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-gray-300 text-gray-700">
                        Perbaikan
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Pintasan Modul Manajemen */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Link
          to="/pemilik/verifikasi"
          className="kartu-bento p-6 space-y-2 hover:border-marun transition-all group"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-marun text-base">Verifikasi Pembayaran</h2>
            <CheckCircle className="w-5 h-5 text-kuning-mas group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-xs text-cokelat-tua/70 leading-relaxed">
            Periksa struk transfer bank dari mahasiswi, setujui pelunasan otomatis, atau tolak dengan alasan.
          </p>
          <span className="inline-block text-xs font-semibold text-terakota pt-2">
            Buka Verifikasi &rarr;
          </span>
        </Link>

        <Link
          to="/pemilik/keuangan"
          className="kartu-bento p-6 space-y-2 hover:border-marun transition-all group"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-marun text-base">Manajemen Arus Kas</h2>
            <DollarSign className="w-5 h-5 text-emerald-600 group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-xs text-cokelat-tua/70 leading-relaxed">
            Catat pengeluaran listrik, token, gaji penjaga kos, dan pemeliharaan fasilitas harian.
          </p>
          <span className="inline-block text-xs font-semibold text-terakota pt-2">
            Buka Ledger Kas &rarr;
          </span>
        </Link>

        <Link
          to="/pemilik/prediksi-churn"
          className="kartu-bento p-6 space-y-2 hover:border-marun transition-all group"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-marun text-base">Prediksi Retensi AI</h2>
            <TrendingUp className="w-5 h-5 text-blue-600 group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-xs text-cokelat-tua/70 leading-relaxed">
            Pantau probabilitas perpanjangan sewa mahasiswi dan mitigasi dini risiko kamar kosong.
          </p>
          <span className="inline-block text-xs font-semibold text-terakota pt-2">
            Lihat Model AI &rarr;
          </span>
        </Link>
      </div>
    </div>
  );
};

export default DasborPemilik;
