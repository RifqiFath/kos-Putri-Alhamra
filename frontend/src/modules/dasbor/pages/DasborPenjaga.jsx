import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Wrench,
  CheckCircle2,
  Clock,
  AlertOctagon,
  Wallet,
} from "lucide-react";
import { useAuth } from "../../auth/context/AuthContext";
import { ambilSemuaTiket } from "../../laporan/services/kerusakanService";
import DaftarTiketKerusakan from "../../laporan/components/DaftarTiketKerusakan";
import RingkasanKebersihanHariIni from "../../kebersihan/components/RingkasanKebersihanHariIni";

export const DasborPenjaga = () => {
  const { pengguna } = useAuth();
  const [semuaTiket, setSemuaTiket] = useState([]);
  useEffect(() => {
    ambilSemuaTiket().then((data) => setSemuaTiket(data || []));
  }, []);

  const totalMenunggu = semuaTiket.filter(
    (t) => t.status === "menunggu",
  ).length;
  const totalDiproses = semuaTiket.filter(
    (t) => t.status === "diproses",
  ).length;
  const totalSelesai = semuaTiket.filter((t) => t.status === "selesai").length;
  const totalUrgensiTinggi = semuaTiket.filter(
    // tinggi & darurat yang belum ditutup (menunggu / diproses)
    (t) =>
      ["tinggi", "darurat"].includes(t.tingkat_urgensi) &&
      ["menunggu", "diproses"].includes(t.status),
  ).length;

  const kartuMetrik = [
    {
      label: "Tiket Menunggu",
      nilai: totalMenunggu,
      keterangan: "Perlu pengecekan awal",
      ikon: Clock,
    },
    {
      label: "Sedang Diproses",
      nilai: totalDiproses,
      keterangan: "Dalam penanganan perbaikan",
      ikon: Wrench,
    },
    {
      label: "Selesai Dikerjakan",
      nilai: totalSelesai,
      keterangan: "Terdokumentasi foto sesudah",
      ikon: CheckCircle2,
    },
    {
      label: "Prioritas Tinggi",
      nilai: totalUrgensiTinggi,
      keterangan: "Perlu tindakan segera",
      ikon: AlertOctagon,
    },
  ];

  return (
    <div className="space-y-10">
      {/* Header Bersih Selaras dengan Dasbor Penghuni */}
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-garis">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black text-marun tracking-tight">
            Halo, {pengguna?.nama_lengkap || "Penjaga Kos"}
          </h1>
          <p className="text-sm text-cokelat-tua/75">
            Kelola antrean perbaikan fasilitas dan kontrol kebersihan harian kos
            di sini.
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
      <section
        aria-label="Ringkasan Tiket Perbaikan"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
      >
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

      {/* Kebersihan hari ini: diisi petugas kebersihan, penjaga cukup memantau */}
      <RingkasanKebersihanHariIni judul="Kebersihan Area Bersama Hari Ini" />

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
