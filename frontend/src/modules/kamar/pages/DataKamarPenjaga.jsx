import React, { useEffect, useState } from "react";
import {
  Bed,
  Search,
  Phone,
  User,
  Calendar,
  Wrench,
  RefreshCw,
  AlertCircle,
  GraduationCap,
} from "lucide-react";
import SkeletonLoader from "../../../shared/components/feedback/SkeletonLoader";
import { ambilDaftarKamar } from "../services/kamarService";

const GAYA_STATUS = {
  terisi: {
    label: "Terisi",
    kelas: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  kosong: {
    label: "Kosong",
    kelas: "bg-amber-50 text-amber-800 border-amber-200",
  },
  perbaikan: {
    label: "Perbaikan",
    kelas: "bg-red-50 text-red-800 border-red-200",
  },
};

// Tanggal saja (tanpa jam), contoh: 12 Oktober 2025
const formatTanggalSaja = (tanggal) =>
  tanggal
    ? new Date(tanggal).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "-";

// Nomor WhatsApp: 0812... -> 62812...
const linkWhatsApp = (noHp) =>
  `https://wa.me/${String(noHp).replace(/\D/g, "").replace(/^0/, "62")}`;

export const DataKamarPenjaga = () => {
  const [daftarKamar, setDaftarKamar] = useState([]);
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [pesanGalat, setPesanGalat] = useState("");
  const [filter, setFilter] = useState("semua");
  const [kataKunci, setKataKunci] = useState("");

  const muatData = async () => {
    setSedangMemuat(true);
    setPesanGalat("");
    try {
      setDaftarKamar(await ambilDaftarKamar());
    } catch (galat) {
      setPesanGalat(galat.message || "Gagal memuat data kamar.");
    } finally {
      setSedangMemuat(false);
    }
  };

  useEffect(() => {
    muatData();
  }, []);

  const jumlah = {
    semua: daftarKamar.length,
    sendiri: daftarKamar.filter((k) => k.tipe === "sendiri").length,
    berdua: daftarKamar.filter((k) => k.tipe === "berdua").length,
    kosong: daftarKamar.filter((k) => k.status === "kosong").length,
  };
  const jumlahPenghuni = daftarKamar.reduce(
    (total, k) => total + k.penghuni.length,
    0,
  );

  const kamarTampil = daftarKamar.filter((k) => {
    if (filter === "sendiri" && k.tipe !== "sendiri") return false;
    if (filter === "berdua" && k.tipe !== "berdua") return false;
    if (filter === "kosong" && k.status !== "kosong") return false;
    if (kataKunci.trim()) {
      const kunci = kataKunci.toLowerCase();
      const cocokNomor = k.nomor.toLowerCase().includes(kunci);
      const cocokNama = k.penghuni.some((p) =>
        (p.nama || "").toLowerCase().includes(kunci),
      );
      return cocokNomor || cocokNama;
    }
    return true;
  });

  return (
    <div className="space-y-8">
      <header className="space-y-5 pb-6 border-b border-garis">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-black text-marun tracking-tight">
              Data Kamar & Hunian
            </h1>
            <p className="text-sm text-cokelat-tua/75">
              {sedangMemuat
                ? "Memuat data kamar..."
                : `${jumlah.semua} kamar · ${jumlahPenghuni} penghuni aktif · ${jumlah.kosong} kamar kosong`}
            </p>
          </div>
          <button
            type="button"
            onClick={muatData}
            className="self-start sm:self-auto p-2.5 rounded-xl border border-garis bg-permukaan text-cokelat-tua hover:text-marun hover:border-marun transition-colors cursor-pointer"
            aria-label="Muat ulang data kamar"
          >
            <RefreshCw
              className={`w-4 h-4 ${sedangMemuat ? "animate-spin" : ""}`}
            />
          </button>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "semua", label: `Semua (${jumlah.semua})` },
              { id: "sendiri", label: `Sendiri (${jumlah.sendiri})` },
              { id: "berdua", label: `Berdua (${jumlah.berdua})` },
              { id: "kosong", label: `Kosong (${jumlah.kosong})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  filter === tab.id
                    ? "bg-marun text-permukaan"
                    : "bg-permukaan border border-garis text-cokelat-tua/75 hover:bg-latar"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative md:ml-auto md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cokelat-tua/45" />
            <input
              type="search"
              value={kataKunci}
              onChange={(e) => setKataKunci(e.target.value)}
              placeholder="Cari nomor kamar atau nama penghuni"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-garis bg-permukaan text-xs text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-marun/30"
            />
          </div>
        </div>
      </header>

      {sedangMemuat ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonLoader key={i} varian="kartu" />
          ))}
        </div>
      ) : pesanGalat ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
          <p className="text-sm text-red-800">{pesanGalat}</p>
          <button
            type="button"
            onClick={muatData}
            className="px-4 py-2 rounded-xl bg-marun text-permukaan text-xs font-bold cursor-pointer"
          >
            Coba lagi
          </button>
        </div>
      ) : kamarTampil.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-garis bg-permukaan p-12 text-center text-sm text-cokelat-tua/65">
          Tidak ada kamar yang cocok dengan filter atau pencarian.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {kamarTampil.map((kamar) => {
            const gaya = GAYA_STATUS[kamar.status] || GAYA_STATUS.kosong;
            return (
              <div
                key={kamar.id}
                className="rounded-2xl bg-permukaan border border-garis p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-bold text-base text-marun">
                      Kamar {kamar.nomor}
                    </span>
                    <p className="text-xs text-cokelat-tua/70 capitalize">
                      Tipe {kamar.tipe}
                      {kamar.lantai ? ` · Lantai ${kamar.lantai}` : ""}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${gaya.kelas}`}
                  >
                    {gaya.label}
                  </span>
                </div>

                <div className="pt-3 border-t border-garis space-y-3">
                  {kamar.penghuni.length === 0 ? (
                    <p className="flex items-center gap-1.5 text-xs text-cokelat-tua/55">
                      <Bed className="w-3.5 h-3.5" /> Belum ada penghuni
                    </p>
                  ) : (
                    kamar.penghuni.map((p) => (
                      <div
                        key={p.penghuni_id}
                        className="space-y-1 text-xs text-cokelat-tua/80"
                      >
                        <p className="flex items-center gap-1.5 font-semibold text-cokelat-tua">
                          <User className="w-3.5 h-3.5 text-terakota" />{" "}
                          {p.nama}
                        </p>
                        {p.asal_instansi && (
                          <p className="flex items-center gap-1.5">
                            <GraduationCap className="w-3.5 h-3.5 text-terakota" />{" "}
                            {p.asal_instansi}
                          </p>
                        )}
                        {p.no_hp && (
                          <a
                            href={linkWhatsApp(p.no_hp)}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-1.5 hover:text-marun"
                          >
                            <Phone className="w-3.5 h-3.5 text-terakota" />{" "}
                            {p.no_hp}
                          </a>
                        )}
                        <p className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-terakota" />{" "}
                          Masuk {formatTanggalSaja(p.tanggal_masuk)}
                        </p>
                        {p.kontak_darurat_hp && (
                          <p className="text-[11px] text-cokelat-tua/60">
                            Darurat: {p.kontak_darurat_nama || "-"} (
                            {p.kontak_darurat_hp})
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {kamar.laporanAktif > 0 && (
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    <Wrench className="w-3.5 h-3.5" /> {kamar.laporanAktif}{" "}
                    laporan kerusakan aktif
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DataKamarPenjaga;
