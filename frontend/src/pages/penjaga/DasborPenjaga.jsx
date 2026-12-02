import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Wrench,
  CheckCircle2,
  Clock,
  AlertOctagon,
  Check,
  ClipboardCheck,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ambilSemuaTiket } from '../../services/kerusakanService';
import DaftarTiketKerusakan from '../../components/cards/DaftarTiketKerusakan';

const AREA_KONTROL_AWAL = [
  { id: 'area-dapur', area: 'Dapur Bersama & Tempat Cuci Piring', sudahDicek: false, waktu: null },
  { id: 'area-jemuran', area: 'Area Jemuran Lantai 2', sudahDicek: false, waktu: null },
  { id: 'area-parkir', area: 'Parkiran Motor & Lorong Masuk', sudahDicek: false, waktu: null },
  { id: 'area-gerbang', area: 'Ruang TV & Pagar Gerbang Utama', sudahDicek: false, waktu: null },
];

export const DasborPenjaga = () => {
  const { pengguna } = useAuth();
  const [semuaTiket, setSemuaTiket] = useState([]);
  const [daftarKontrol, setDaftarKontrol] = useState(() => {
    try {
      const tersimpan = localStorage.getItem('kontrol_harian_penjaga_alhamra');
      return tersimpan ? JSON.parse(tersimpan) : AREA_KONTROL_AWAL;
    } catch {
      return AREA_KONTROL_AWAL;
    }
  });

  useEffect(() => {
    ambilSemuaTiket().then((data) => setSemuaTiket(data || []));
  }, []);

  const totalMenunggu = semuaTiket.filter((t) => t.status === 'menunggu').length;
  const totalDiproses = semuaTiket.filter((t) => t.status === 'diproses').length;
  const totalSelesai = semuaTiket.filter((t) => t.status === 'selesai').length;
  const totalUrgensiTinggi = semuaTiket.filter(
    // tinggi & darurat yang belum ditutup (menunggu / diproses)
    (t) => ['tinggi', 'darurat'].includes(t.tingkat_urgensi) && ['menunggu', 'diproses'].includes(t.status)
  ).length;

  const toggleKontrolArea = (id) => {
    const jamSekarang = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    setDaftarKontrol((prev) => {
      const baru = prev.map((item) =>
        item.id === id
          ? {
              ...item,
              sudahDicek: !item.sudahDicek,
              waktu: !item.sudahDicek ? `${jamSekarang} WIB` : null,
            }
          : item
      );
      localStorage.setItem('kontrol_harian_penjaga_alhamra', JSON.stringify(baru));
      return baru;
    });
  };

  const resetKontrolHarian = () => {
    setDaftarKontrol(AREA_KONTROL_AWAL);
    localStorage.setItem('kontrol_harian_penjaga_alhamra', JSON.stringify(AREA_KONTROL_AWAL));
  };

  const jumlahAreaSelesai = daftarKontrol.filter((a) => a.sudahDicek).length;

  const kartuMetrik = [
    {
      label: 'Tiket Menunggu',
      nilai: totalMenunggu,
      keterangan: 'Perlu pengecekan awal',
      ikon: Clock,
    },
    {
      label: 'Sedang Diproses',
      nilai: totalDiproses,
      keterangan: 'Dalam penanganan perbaikan',
      ikon: Wrench,
    },
    {
      label: 'Selesai Dikerjakan',
      nilai: totalSelesai,
      keterangan: 'Terdokumentasi foto sesudah',
      ikon: CheckCircle2,
    },
    {
      label: 'Prioritas Tinggi',
      nilai: totalUrgensiTinggi,
      keterangan: 'Perlu tindakan segera',
      ikon: AlertOctagon,
    },
  ];

  return (
    <div className="space-y-10">
      {/* Header Bersih Selaras dengan Dasbor Penghuni */}
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-garis">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black text-marun tracking-tight">
            Halo, {pengguna?.nama_lengkap || 'Penjaga Kos'}
          </h1>
          <p className="text-sm text-cokelat-tua/75">
            Kelola antrean perbaikan fasilitas dan kontrol kebersihan harian kos di sini.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/penjaga/pengeluaran"
            className="tombol-marun py-3 px-5 text-sm gap-2 shadow-sm"
          >
            <Wallet className="w-4 h-4 text-kuning-mas" />
            <span>Catat Pengeluaran</span>
          </Link>
        </div>
      </header>

      {/* Ringkasan 4 Metrik Operasional Seragam */}
      <section aria-label="Ringkasan Tiket Perbaikan" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {kartuMetrik.map((m) => {
          const Ikon = m.ikon;
          return (
            <div
              key={m.label}
              className="rounded-2xl bg-permukaan border border-garis p-6 space-y-3 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-terakota">
                  {m.label}
                </span>
                <Ikon className="w-4 h-4 text-marun/70" />
              </div>
              <p className="text-3xl font-black text-marun">{m.nilai}</p>
              <p className="text-xs text-cokelat-tua/65">{m.keterangan}</p>
            </div>
          );
        })}
      </section>

      {/* Kontrol Kebersihan & Area Bersama Harian (Kosong/Interaktif Tanpa Dummy) */}
      <section aria-labelledby="judul-kontrol-harian" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-marun" />
            <h2 id="judul-kontrol-harian" className="text-lg font-bold text-marun">
              Kontrol Kebersihan & Fasilitas Harian
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="text-cokelat-tua/70 font-medium">
              {jumlahAreaSelesai} dari {daftarKontrol.length} area selesai dicek
            </span>
            {jumlahAreaSelesai > 0 && (
              <button
                type="button"
                onClick={resetKontrolHarian}
                className="font-semibold text-terakota hover:text-marun underline cursor-pointer"
              >
                Reset Hari Ini
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {daftarKontrol.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => toggleKontrolArea(item.id)}
              className={`rounded-2xl border p-5 flex items-center justify-between gap-4 text-left transition-all duration-200 cursor-pointer ${
                item.sudahDicek
                  ? 'bg-emerald-50/60 border-emerald-200'
                  : 'bg-permukaan border-garis hover:border-marun/40'
              }`}
            >
              <div className="space-y-1">
                <p className="text-sm font-bold text-cokelat-tua">{item.area}</p>
                <p className="text-xs text-cokelat-tua/65">
                  {item.sudahDicek
                    ? `Dicek pada ${item.waktu}`
                    : 'Belum dicek hari ini — klik untuk menandai bersih'}
                </p>
              </div>
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                  item.sudahDicek
                    ? 'bg-emerald-700 border-emerald-700 text-white'
                    : 'bg-latar border-garis text-transparent'
                }`}
              >
                <Check className="w-4 h-4" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Daftar Antrean Tiket Perbaikan Fasilitas */}
      <section aria-label="Daftar Antrean Tiket Perbaikan">
        <DaftarTiketKerusakan
          peranPengguna="staff"
          judulBagian="Daftar Antrean Tiket Perbaikan"
        />
      </section>
    </div>
  );
};

export default DasborPenjaga;
