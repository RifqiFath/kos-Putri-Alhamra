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
import LoncengNotifikasi from "../../notifikasi/components/LoncengNotifikasi";
import Reveal from "../../../shared/components/common/Reveal";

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

  const adaAntrean = totalMenunggu > 0 || totalUrgensiTinggi > 0;

  return (
    <div className="space-y-10">
      {/* Header Editorial Bersih */}
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-garis">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black text-marun tracking-tight">
            Halo, {pengguna?.nama_lengkap || "Penjaga Kos"}
          </h1>
          <p className="text-sm text-cokelat-tua/75 leading-relaxed">
            Kelola antrean perbaikan fasilitas dan kontrol kebersihan harian kos
            di sini.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden md:block">
            <LoncengNotifikasi varian="ikon" />
          </div>
          <Link
            to="/penjaga/pengeluaran"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-marun hover:bg-marun/90 text-permukaan text-xs sm:text-sm font-bold shadow-sm transition-colors"
          >
            <Wallet className="w-4 h-4 text-kuning-mas" />
            <span>Catat Pengeluaran</span>
          </Link>
        </div>
      </header>

      {/* Ringkasan Asimetris (5 : 7) */}
      <Reveal>
        <section
          aria-label="Ringkasan Tiket Perbaikan"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
        >
          {/* Kiri (5 Kolom): Fokus Antrean & Prioritas Tinggi */}
          <div
            className={`lg:col-span-5 rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-5 border transition-colors ${
              adaAntrean
                ? "bg-marun text-permukaan border-marun shadow-lg shadow-marun/15"
                : "bg-permukaan text-cokelat-tua border-garis"
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`text-xs font-bold uppercase tracking-widest ${
                  adaAntrean ? "text-kuning-mas" : "text-terakota"
                }`}
              >
                Perlu Tindakan
              </span>
              <AlertOctagon
                className={`w-4 h-4 ${
                  adaAntrean ? "text-kuning-mas" : "text-marun/60"
                }`}
              />
            </div>

            <div className="space-y-1.5">
              <p
                className={`text-3xl sm:text-4xl font-black tracking-tight tabular-nums ${
                  adaAntrean ? "text-permukaan" : "text-marun"
                }`}
              >
                {totalMenunggu} Menunggu
              </p>
              <p
                className={`text-xs sm:text-sm ${
                  adaAntrean ? "text-permukaan/80" : "text-cokelat-tua/70"
                }`}
              >
                {totalUrgensiTinggi > 0
                  ? `${totalUrgensiTinggi} tiket berprioritas tinggi / darurat.`
                  : "Tidak ada tiket darurat saat ini."}
              </p>
            </div>
          </div>

          {/* Kanan (7 Kolom): Strip Metrik Pelengkap */}
          <div className="lg:col-span-7 rounded-3xl bg-permukaan border border-garis p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-3 gap-6 items-center">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-terakota">
                <Wrench className="w-3.5 h-3.5" />
                Diproses
              </span>
              <p className="text-3xl font-black text-marun tabular-nums">
                {totalDiproses}
              </p>
              <p className="text-xs text-cokelat-tua/65">Sedang ditangani</p>
            </div>

            <div className="space-y-1.5 sm:border-l sm:border-garis sm:pl-6">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-terakota">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Selesai
              </span>
              <p className="text-3xl font-black text-marun tabular-nums">
                {totalSelesai}
              </p>
              <p className="text-xs text-cokelat-tua/65">Terdokumentasi</p>
            </div>

            <div className="space-y-1.5 sm:border-l sm:border-garis sm:pl-6">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-terakota">
                <Clock className="w-3.5 h-3.5" />
                Total Tiket
              </span>
              <p className="text-3xl font-black text-marun tabular-nums">
                {semuaTiket.length}
              </p>
              <p className="text-xs text-cokelat-tua/65">Semua laporan</p>
            </div>
          </div>
        </section>
      </Reveal>

      {/* Kebersihan hari ini: diisi petugas kebersihan, penjaga cukup memantau */}
      <Reveal delay={80}>
        <RingkasanKebersihanHariIni judul="Kebersihan Area Bersama Hari Ini" />
      </Reveal>

      {/* Daftar Antrean Tiket Perbaikan Fasilitas */}
      <Reveal delay={120}>
        <section
          aria-label="Daftar Antrean Tiket Perbaikan"
          className="pt-4 border-t border-garis"
        >
          <DaftarTiketKerusakan
            peranPengguna="staff"
            judulBagian="Daftar Antrean Tiket Perbaikan"
          />
        </section>
      </Reveal>
    </div>
  );
};

export default DasborPenjaga;
