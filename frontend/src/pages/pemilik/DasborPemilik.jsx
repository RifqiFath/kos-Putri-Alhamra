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
  Wrench,
  Snowflake,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ambilRingkasanLabaRugi, ambilTrenKeuangan } from '../../services/keuanganService';
import LencanaPerubahan from '../../components/keuangan/LencanaPerubahan';
import { GrafikTren } from '../../components/keuangan/GrafikKeuangan';
import formatMataUang from '../../utils/formatMataUang';
import SkeletonLoader from '../../components/feedback/SkeletonLoader';
import { ambilDaftarKamar } from '../../services/kamarService';

export const DasborPemilik = () => {
  const { pengguna } = useAuth();
  const [ringkasan, setRingkasan] = useState(null);
  const [tren, setTren] = useState([]);
  const [sedangMemuat, setSedangMemuat] = useState(true);

  const [daftarKamar, setDaftarKamar] = useState([]);
  const [memuatKamar, setMemuatKamar] = useState(true);
  const [galatKamar, setGalatKamar] = useState('');

  // Kamar dianggap terisi kalau ada hunian aktif (bukan dari kolom status yang bisa terlambat diperbarui)
  const kamarTerisi = daftarKamar.filter((k) => k.penghuni.length > 0).length;
  const totalKamar = daftarKamar.length;
  const persenOkupansi = totalKamar ? Math.round((kamarTerisi / totalKamar) * 100) : 0;
  const jumlahSendiri = daftarKamar.filter((k) => k.tipe === 'sendiri').length;
  const jumlahBerdua = daftarKamar.filter((k) => k.tipe === 'berdua').length;
  const namaPendek = (nama = '') => {
    const kata = nama.replace(/\s*\(dummy\)\s*/i, '').trim().split(/\s+/);
    if (kata.length < 2 || /^\d+$/.test(kata[1])) return kata.slice(0, 2).join(' ') || '-'; // "Penghuni 009"
    return `${kata[0]} ${kata[1][0]}.`; // "Nadia Salsabila" -> "Nadia S."
  };

  useEffect(() => {
    ambilDaftarKamar()
      .then(setDaftarKamar)
      .catch((err) => setGalatKamar(err.message || 'Data kamar gagal dimuat'))
      .finally(() => setMemuatKamar(false));
  }, []);

  useEffect(() => {
    ambilRingkasanLabaRugi()
      .then((data) => setRingkasan(data))
      .catch((err) => console.error('Gagal mengambil ringkasan:', err))
      .finally(() => setSedangMemuat(false));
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
            Selamat datang, {pengguna?.nama_lengkap || 'Pak Yusuf'}. Pantau operasional, arus kas sewa, dan okupansi {totalKamar || ''} kamar secara real-time.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-kuning-mas/20 border border-kuning-mas/40 text-xs font-bold text-cokelat-tua shadow-sm">
            <Bed className="w-4 h-4 text-terakota" />
            <span>
              {memuatKamar
                ? 'Memuat okupansi...'
                : `Okupansi: ${kamarTerisi} / ${totalKamar} Kamar Terisi (${persenOkupansi}%)`}
            </span>
          </div>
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
              {formatMataUang(ringkasan.nominal_menunggak)} tertahan
            </p>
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

      {/* Visualisasi Denah Okupansi 20 Kamar (Soft Bento Grid) */}
      <section aria-labelledby="judul-okupansi-kamar" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Bed className="w-5 h-5 text-marun" />
              <h2 id="judul-okupansi-kamar" className="text-lg font-bold text-marun">
                Denah Okupansi {totalKamar || ''} Kamar Kos Putri Alhamra
              </h2>
            </div>
            <p className="text-xs text-cokelat-tua/70 mt-0.5">
              {jumlahSendiri} Kamar Tipe Sendiri & {jumlahBerdua} Kamar Tipe Berdua
            </p>
          </div>
          {/* Legenda Warna */}
          <div className="flex items-center gap-3 text-xs flex-wrap">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
              <span className="text-cokelat-tua font-medium">Terisi ({kamarTerisi})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-kuning-mas ring-2 ring-kuning-mas/40 animate-pulse"></span>
              <span className="text-cokelat-tua font-bold text-terakota">Tersedia ({totalKamar - kamarTerisi})</span>
            </div>
          </div>
        </div>

        {/* Bento Grid kamar (data dari GET /kamar) */}
        {memuatKamar ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="h-[84px] rounded-2xl bg-latar animate-pulse" />
            ))}
          </div>
        ) : galatKamar ? (
          <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
            {galatKamar}
          </p>
        ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
          {daftarKamar.map((kamar) => {
            const apakahTerisi = kamar.penghuni.length > 0;
            const sisaSlot = kamar.kapasitas - kamar.penghuni.length;
            const namaPenghuni = kamar.penghuni.map((p) => namaPendek(p.nama)).join(' & ');
            return (
              <Link
                to="/pemilik/penghuni"
                key={kamar.id}
                title={
                  apakahTerisi
                    ? `${kamar.penghuni.map((p) => p.nama).join(', ')}${kamar.laporanAktif ? ` · ${kamar.laporanAktif} laporan kerusakan aktif` : ''}`
                    : 'Kamar kosong'
                }
                className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between ${
                  apakahTerisi
                    ? 'bg-white border-emerald-200/80 hover:border-emerald-400 shadow-sm'
                    : 'bg-kuning-mas/20 border-kuning-mas border-2 hover:bg-kuning-mas/30 shadow-md ring-2 ring-kuning-mas/20'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-extrabold text-sm text-marun">
                    Kamar {String(kamar.nomor).replace(/^K/i, '')}
                  </span>
                  <span className="flex items-center gap-1">
                    {kamar.ac && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                        <Snowflake className="w-2.5 h-2.5" /> AC
                      </span>
                    )}
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        kamar.tipe === 'sendiri'
                          ? 'bg-latar text-cokelat-tua border border-garis'
                          : 'bg-terakota/15 text-terakota border border-terakota/30'
                      }`}
                    >
                      {kamar.tipe === 'sendiri' ? 'Sendiri' : 'Berdua'}
                    </span>
                  </span>
                </div>

                <div className="mt-2.5 pt-2 border-t border-garis/60 flex items-center justify-between gap-1 text-xs">
                  {apakahTerisi ? (
                    <div className="flex items-center gap-1 text-[11px] text-cokelat-tua/80 min-w-0">
                      <User className="w-3 h-3 text-emerald-600 shrink-0" />
                      <span className="truncate">{namaPenghuni}</span>
                      {kamar.tipe === 'berdua' && sisaSlot > 0 && (
                        <span className="shrink-0 text-[10px] font-bold text-terakota">(1/2)</span>
                      )}
                    </div>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-marun text-kuning-mas">
                      Siap Huni
                    </span>
                  )}
                  <span className="flex items-center gap-1 shrink-0">
                    {kamar.laporanAktif > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700">
                        <Wrench className="w-3 h-3" />
                        {kamar.laporanAktif}
                      </span>
                    )}
                    <span
                      className={`w-2 h-2 rounded-full ${
                        apakahTerisi ? 'bg-emerald-500' : 'bg-kuning-mas animate-ping'
                      }`}
                    ></span>
                  </span>
                </div>
              </Link>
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
