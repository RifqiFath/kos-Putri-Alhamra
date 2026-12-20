import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  Wrench,
  Search,
  Filter,
  RefreshCw,
  Camera,
  CheckCircle2,
  Clock,
  History,
  AlertCircle,
  X,
  Save,
  RotateCcw,
  Sparkles,
  UploadCloud,
  XCircle,
  Ban,
  Tags,
  Pencil,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import KartuTiketKerusakan from "./KartuTiketKerusakan";
import BarisTiketKerusakan from "./BarisTiketKerusakan";
import TimelineLaporan from "./TimelineLaporan";
import SkeletonLoader from "../../../shared/components/feedback/SkeletonLoader";
import Paginasi, {
  usePaginasi,
} from "../../../shared/components/feedback/Paginasi";
import {
  ambilSemuaTiket,
  ambilTiketBerdasarkanId,
  editTiket,
  batalkanTiket,
  koreksiKategoriTiket,
  periksaHasilTiket,
  konfirmasiKategoriTiket,
  perbaruiStatusTiket,
  ambilDaftarPenjaga,
  tugaskanKePenjaga,
  resetDataTiketKeAwal,
} from "../services/kerusakanService";
import { useToast } from "../../../shared/context/ToastContext";
import { BATAS_FOTO_ASLI } from "../../../shared/utils/kompresFoto";

const STATUS_AKTIF = ["menunggu", "diproses"];
const STATUS_RIWAYAT = ["selesai", "ditolak", "dibatalkan"];

const PILIHAN_KATEGORI = [
  { nilai: "plumbing", label: "Plumbing / Air" },
  { nilai: "listrik", label: "Kelistrikan" },
  {
    nilai: "furnitur",
    label: "Furnitur (termasuk atap, plafon, dinding, pintu)",
  },
  { nilai: "kebersihan", label: "Kebersihan" },
  { nilai: "lainnya", label: "Lain-lain (wifi, kunci, hama, dll.)" },
];
const PILIHAN_URGENSI = ["rendah", "sedang", "tinggi", "darurat"];

const kelasInput =
  "w-full px-3.5 py-2.5 rounded-xl border border-garis bg-latar text-xs text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-marun";
const kelasLabel =
  "block font-bold uppercase tracking-wider text-cokelat-tua mb-1.5 text-xs";

export const DaftarTiketKerusakan = ({
  peranPengguna = "tenant",
  idPelapor = null,
  tampilkanHanyaMilikPelapor = false,
  judulBagian = "Daftar Tiket Perbaikan Fasilitas",
}) => {
  const { tampilkanToast } = useToast();

  const [daftarTiket, setDaftarTiket] = useState([]);
  const [sedangMemuat, setSedangMemuat] = useState(true);

  // Filter State
  // 'aktif' = menunggu + diproses, 'riwayat' = selesai + ditolak (terkunci, tidak bisa diubah)
  const [tabStatus, setTabStatus] = useState("aktif"); // 'aktif' | 'menunggu' | 'diproses' | 'riwayat'
  const [filterKategori, setFilterKategori] = useState("semua");
  const [filterUrgensi, setFilterUrgensi] = useState("semua");
  const [kataKunci, setKataKunci] = useState("");

  // Modal State Pembaruan Tiket (Staff / Owner)
  const [tiketDipilih, setTiketDipilih] = useState(null);
  const [statusBaru, setStatusBaru] = useState("diproses");
  const [catatanTeknisi, setCatatanTeknisi] = useState("");
  const [fotoSesudahUrl, setFotoSesudahUrl] = useState(null);
  const [biayaRealisasi, setBiayaRealisasi] = useState("");
  const [sedangMenyimpan, setSedangMenyimpan] = useState(false);

  const fileAfterRef = useRef(null);

  // Laporan yang sedang dibuka detailnya (null = tampilan daftar saja)
  const [tiketDetail, setTiketDetail] = useState(null);
  const [alasanTolak, setAlasanTolak] = useState("");

  // Modal koreksi kategori (pemilik, penjaga)
  const [tiketKoreksi, setTiketKoreksi] = useState(null);
  const [formKoreksi, setFormKoreksi] = useState({
    kategori: "",
    prioritas: "",
    catatan: "",
  });
  // Modal ubah & batalkan (penghuni pelapor)
  const [tiketEdit, setTiketEdit] = useState(null);
  const [formEdit, setFormEdit] = useState({
    judul_masalah: "",
    deskripsi: "",
    lokasi_fasilitas: "",
  });
  const [tiketBatal, setTiketBatal] = useState(null);
  const [tiketUlang, setTiketUlang] = useState(null); // pemilik: minta perbaikan ulang
  const [catatanUlang, setCatatanUlang] = useState("");
  const [alasanBatal, setAlasanBatal] = useState("");
  const [sedangAksi, setSedangAksi] = useState(false);

  // ?laporan=ID di URL (dari klik notifikasi) -> langsung buka detail laporan itu
  const [parameterUrl, setParameterUrl] = useSearchParams();

  // Buka detail: tampilkan data yang ada dulu, lalu lengkapi dengan timeline dari backend
  const bukaDetail = async (tiket) => {
    setTiketDetail({ ...tiket, riwayat: null });
    try {
      const lengkap = await ambilTiketBerdasarkanId(tiket.id);
      setTiketDetail((sekarang) =>
        sekarang && sekarang.id === tiket.id ? lengkap : sekarang,
      );
    } catch (galat) {
      setTiketDetail((sekarang) =>
        sekarang ? { ...sekarang, riwayat: [] } : sekarang,
      );
      tampilkanToast(galat.message || "Gagal memuat riwayat laporan.", "galat");
    }
  };

  // Tutup detail dengan tombol Escape
  useEffect(() => {
    if (!tiketDetail) return undefined;
    const tanganiTombol = (e) => {
      if (e.key === "Escape") {
        // tutup modal paling atas dulu
        if (tiketUlang) setTiketUlang(null);
        else if (tiketKoreksi) setTiketKoreksi(null);
        else if (tiketEdit) setTiketEdit(null);
        else if (tiketBatal) setTiketBatal(null);
        else setTiketDetail(null);
      }
    };
    window.addEventListener("keydown", tanganiTombol);
    return () => window.removeEventListener("keydown", tanganiTombol);
  }, [tiketDetail, tiketKoreksi, tiketEdit, tiketBatal, tiketUlang]);

  // Modal State Penugasan (khusus Pemilik)
  const [tiketDitugaskan, setTiketDitugaskan] = useState(null);
  const [daftarPenjaga, setDaftarPenjaga] = useState([]);
  const [penjagaTerpilih, setPenjagaTerpilih] = useState("");
  const [sedangMenugaskan, setSedangMenugaskan] = useState(false);

  const bukaModalTugaskan = async (tiket) => {
    setTiketDetail(null);
    setTiketDitugaskan(tiket);
    setPenjagaTerpilih(tiket.penjaga_id ? String(tiket.penjaga_id) : "");
    try {
      setDaftarPenjaga(await ambilDaftarPenjaga());
    } catch (galat) {
      tampilkanToast(galat.message || "Gagal memuat daftar penjaga.", "galat");
    }
  };

  const tutupModalTugaskan = () => {
    setTiketDitugaskan(null);
    setPenjagaTerpilih("");
  };

  const simpanPenugasan = async (e) => {
    e.preventDefault();
    if (!tiketDitugaskan || !penjagaTerpilih) {
      tampilkanToast("Pilih penjaga terlebih dahulu.", "galat");
      return;
    }
    setSedangMenugaskan(true);
    try {
      const { pesan } = await tugaskanKePenjaga(
        tiketDitugaskan.id,
        Number(penjagaTerpilih),
      );
      tampilkanToast(pesan || "Laporan berhasil ditugaskan.", "sukses");
      tutupModalTugaskan();
      muatData();
    } catch (galat) {
      tampilkanToast(galat.message || "Gagal menugaskan laporan.", "galat");
    } finally {
      setSedangMenugaskan(false);
    }
  };

  // Dari detail -> buka modal perbarui penanganan
  const bukaPembaruanDariDetail = (tiket) => {
    setTiketDetail(null);
    bukaModalPembaruan(tiket);
  };

  // Ambil data tiket
  const muatData = async () => {
    setSedangMemuat(true);
    try {
      const data = await ambilSemuaTiket();
      setDaftarTiket(data);
    } catch (err) {
      console.error("Gagal mengambil tiket:", err);
      tampilkanToast("Gagal memuat daftar tiket kerusakan.", "galat");
    } finally {
      setSedangMemuat(false);
    }
  };

  useEffect(() => {
    muatData();
  }, []);

  useEffect(() => {
    const idDariUrl = Number(parameterUrl.get("laporan"));
    if (!idDariUrl || sedangMemuat) return;
    const tiket = daftarTiket.find((t) => t.id === idDariUrl);
    if (tiket) {
      setTabStatus(STATUS_RIWAYAT.includes(tiket.status) ? "riwayat" : "aktif");
      bukaDetail(tiket);
    } else {
      tampilkanToast(`Laporan #${idDariUrl} tidak ditemukan.`, "galat");
    }
    parameterUrl.delete("laporan");
    setParameterUrl(parameterUrl, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parameterUrl, sedangMemuat, daftarTiket]);

  // Setelah aksi di modal: muat ulang daftar & detail yang sedang terbuka
  const segarkanSetelahAksi = async (id, bukaLagi = true) => {
    await muatData();
    if (bukaLagi && id) {
      try {
        setTiketDetail(await ambilTiketBerdasarkanId(id));
      } catch {
        setTiketDetail(null);
      }
    }
  };

  // ---------- Koreksi kategori
  const bukaKoreksi = (tiket) => {
    setTiketKoreksi(tiket);
    setFormKoreksi({
      kategori: tiket.kategori_ai || "",
      prioritas: tiket.tingkat_urgensi || "",
      catatan: "",
    });
  };
  const simpanKoreksi = async (e) => {
    e.preventDefault();
    setSedangAksi(true);
    try {
      const { pesan } = await koreksiKategoriTiket(
        tiketKoreksi.id,
        formKoreksi,
      );
      tampilkanToast(pesan, "sukses");
      const id = tiketKoreksi.id;
      setTiketKoreksi(null);
      await segarkanSetelahAksi(id);
    } catch (galat) {
      tampilkanToast(galat.message || "Gagal mengoreksi kategori.", "galat");
    } finally {
      setSedangAksi(false);
    }
  };

  // ---------- Pemilik memeriksa hasil perbaikan
  const periksaHasil = async (tiket, keputusan) => {
    if (keputusan === "ulang") {
      setCatatanUlang("");
      setTiketUlang(tiket);
      return;
    }
    setSedangAksi(true);
    try {
      const { pesan } = await periksaHasilTiket(tiket.id, "terima");
      tampilkanToast(pesan, "sukses");
      await segarkanSetelahAksi(tiket.id);
    } catch (galat) {
      tampilkanToast(
        galat.message || "Gagal menerima hasil perbaikan.",
        "galat",
      );
    } finally {
      setSedangAksi(false);
    }
  };

  const simpanUlang = async () => {
    if (catatanUlang.trim().length < 5) {
      tampilkanToast(
        "Jelaskan apa yang perlu diperbaiki ulang (minimal 5 karakter).",
        "galat",
      );
      return;
    }
    setSedangAksi(true);
    try {
      const { pesan } = await periksaHasilTiket(
        tiketUlang.id,
        "ulang",
        catatanUlang.trim(),
      );
      tampilkanToast(pesan, "sukses");
      const id = tiketUlang.id;
      setTiketUlang(null);
      await segarkanSetelahAksi(id);
    } catch (galat) {
      tampilkanToast(
        galat.message || "Gagal mengembalikan laporan ke penjaga.",
        "galat",
      );
    } finally {
      setSedangAksi(false);
    }
  };

  // ---------- Konfirmasi tebakan AI (hapus tanda perlu ditinjau)
  const konfirmasiKategori = async (tiket) => {
    setSedangAksi(true);
    try {
      const { pesan } = await konfirmasiKategoriTiket(tiket.id);
      tampilkanToast(pesan, "sukses");
      await segarkanSetelahAksi(tiket.id);
    } catch (galat) {
      tampilkanToast(galat.message || "Gagal mengonfirmasi kategori.", "galat");
    } finally {
      setSedangAksi(false);
    }
  };

  // ---------- Ubah laporan (penghuni)
  const bukaEdit = (tiket) => {
    setTiketEdit(tiket);
    setFormEdit({
      judul_masalah: tiket.judul_masalah || "",
      deskripsi: tiket.deskripsi || "",
      lokasi_fasilitas:
        tiket.lokasi_fasilitas === "-" ? "" : tiket.lokasi_fasilitas || "",
    });
  };
  const simpanEdit = async (e) => {
    e.preventDefault();
    if (!formEdit.judul_masalah.trim()) {
      tampilkanToast("Judul laporan wajib diisi.", "galat");
      return;
    }
    setSedangAksi(true);
    try {
      const { pesan } = await editTiket(tiketEdit.id, formEdit);
      tampilkanToast(pesan, "sukses");
      const id = tiketEdit.id;
      setTiketEdit(null);
      await segarkanSetelahAksi(id);
    } catch (galat) {
      tampilkanToast(galat.message || "Gagal mengubah laporan.", "galat");
    } finally {
      setSedangAksi(false);
    }
  };

  // ---------- Batalkan laporan (penghuni)
  const simpanBatal = async () => {
    setSedangAksi(true);
    try {
      const { pesan } = await batalkanTiket(tiketBatal.id, alasanBatal.trim());
      tampilkanToast(pesan, "sukses");
      setTiketBatal(null);
      setAlasanBatal("");
      setTiketDetail(null);
      await segarkanSetelahAksi(null, false);
    } catch (galat) {
      tampilkanToast(galat.message || "Gagal membatalkan laporan.", "galat");
    } finally {
      setSedangAksi(false);
    }
  };

  // Buka Modal Pembaruan Penanganan
  const bukaModalPembaruan = (tiket) => {
    setTiketDipilih(tiket);
    // Dari menunggu -> pilihan awal "diproses"; status tidak bisa kembali ke menunggu
    setStatusBaru("diproses");
    setAlasanTolak("");
    setCatatanTeknisi(tiket.catatan_teknisi || "");
    setFotoSesudahUrl(null); // foto baru saja; foto lama tetap tampil di detail
    setBiayaRealisasi(
      tiket.biaya_realisasi ? String(tiket.biaya_realisasi) : "",
    );
  };

  const tutupModal = () => {
    setTiketDipilih(null);
    setFotoSesudahUrl(null);
    setCatatanTeknisi("");
    setBiayaRealisasi("");
  };

  // Unggah foto hasil perbaikan (After)
  const tanganiUnggahFotoAfter = (e) => {
    const berkas = e.target.files?.[0];
    if (!berkas) return;

    if (!berkas.type.startsWith("image/")) {
      tampilkanToast(
        "Harap pilih berkas gambar yang valid (JPG/PNG).",
        "galat",
      );
      return;
    }

    if (berkas.size > BATAS_FOTO_ASLI) {
      tampilkanToast("Ukuran foto melebihi batas 15 MB.", "galat");
      return;
    }

    const pembaca = new FileReader();
    pembaca.onload = (event) => {
      setFotoSesudahUrl(event.target.result);
      tampilkanToast("Foto berhasil dimuat.", "sukses");
    };
    pembaca.readAsDataURL(berkas);
  };

  // Simpan Pembaruan Status
  const simpanPembaruan = async (e) => {
    e.preventDefault();
    if (!tiketDipilih) return;
    if (statusBaru === "ditolak" && alasanTolak.trim().length < 5) {
      tampilkanToast(
        "Tulis alasan penolakan (minimal 5 karakter) supaya penghuni tahu alasannya.",
        "galat",
      );
      return;
    }

    setSedangMenyimpan(true);
    try {
      const tolak = statusBaru === "ditolak";
      const hasil = await perbaruiStatusTiket(tiketDipilih.id, statusBaru, {
        catatan_teknisi: tolak ? null : catatanTeknisi,
        foto_sesudah_url: tolak ? null : fotoSesudahUrl,
        biaya_realisasi:
          !tolak && biayaRealisasi ? Number(biayaRealisasi) : null,
        alasan: tolak ? alasanTolak.trim() : undefined,
      });

      tampilkanToast(
        `Laporan #${hasil.id} diperbarui menjadi '${statusBaru.toUpperCase()}'.`,
        "sukses",
      );
      if (hasil.peringatan_foto) {
        tampilkanToast(
          `Status tersimpan, tapi foto gagal diunggah: ${hasil.peringatan_foto}`,
          "galat",
        );
      }
      const id = tiketDipilih.id;
      tutupModal();
      await segarkanSetelahAksi(id, false);
    } catch (err) {
      console.error("Gagal memperbarui tiket:", err);
      tampilkanToast("Gagal memperbarui status tiket: " + err.message, "galat");
    } finally {
      setSedangMenyimpan(false);
    }
  };

  // Reset data ke awal
  const tanganiResetData = () => {
    if (
      window.confirm(
        "Reset data tiket ke kondisi pengujian awal (5 tiket standar)?",
      )
    ) {
      resetDataTiketKeAwal();
      tampilkanToast(
        "Data tiket berhasil direset ke data sampel awal.",
        "info",
      );
      muatData();
    }
  };

  // Filter Tiket
  const tiketTerfilter = daftarTiket.filter((t) => {
    // Filter milik pelapor jika diperlukan (misal di halaman profil tenant)
    if (
      tampilkanHanyaMilikPelapor &&
      idPelapor &&
      t.reporter_id !== idPelapor
    ) {
      return false;
    }

    // Filter Tab Status
    const statusTiket = (t.status || "").toLowerCase();
    if (tabStatus === "aktif" && !STATUS_AKTIF.includes(statusTiket))
      return false;
    if (tabStatus === "riwayat" && !STATUS_RIWAYAT.includes(statusTiket))
      return false;
    if (
      ["menunggu", "diproses"].includes(tabStatus) &&
      statusTiket !== tabStatus
    )
      return false;

    // Filter Kategori
    if (filterKategori === "perlu_ditinjau") {
      if (!t.perlu_ditinjau || statusTiket === "dibatalkan") return false;
    } else if (
      filterKategori !== "semua" &&
      (t.kategori_ai || "").toLowerCase() !== filterKategori.toLowerCase()
    ) {
      return false;
    }

    // Filter Urgensi
    if (
      filterUrgensi !== "semua" &&
      (t.tingkat_urgensi || "").toLowerCase() !== filterUrgensi.toLowerCase()
    ) {
      return false;
    }

    // Filter Kata Kunci
    if (kataKunci.trim()) {
      const k = kataKunci.toLowerCase();
      const teks = (nilai) => String(nilai ?? "").toLowerCase();
      const cocokJudul = teks(t.judul_masalah).includes(k);
      const cocokDeskripsi = teks(t.deskripsi).includes(k);
      const cocokLokasi = teks(t.lokasi_fasilitas).includes(k);
      const cocokId = teks(t.id).includes(k);
      const cocokNama = teks(t.nama_pelapor).includes(k);
      return (
        cocokJudul || cocokDeskripsi || cocokLokasi || cocokId || cocokNama
      );
    }

    return true;
  });

  // Paginasi: 10 laporan per halaman, kembali ke halaman 1 saat filter berubah
  const { itemHalaman: tiketHalamanIni, propsPaginasi } = usePaginasi(
    tiketTerfilter,
    10,
    [tabStatus, filterKategori, filterUrgensi, kataKunci],
  );

  // Hitung ringkasan
  const jumlahMenunggu = daftarTiket.filter(
    (t) => t.status === "menunggu",
  ).length;
  const jumlahDiproses = daftarTiket.filter(
    (t) => t.status === "diproses",
  ).length;
  const jumlahAktif = jumlahMenunggu + jumlahDiproses;
  const jumlahRiwayat = daftarTiket.filter((t) =>
    STATUS_RIWAYAT.includes(t.status),
  ).length;

  return (
    <div className="space-y-6">
      {/* Header & Tombol Aksi */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-marun">
            {judulBagian}
          </h2>
          <p className="text-xs sm:text-sm text-cokelat-tua/75 mt-0.5">
            Pelacakan progres perbaikan transparan dengan dokumentasi
            before-after.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={muatData}
            title="Muat Ulang Data"
            className="p-2.5 rounded-xl border border-garis bg-permukaan hover:bg-latar text-cokelat-tua transition-colors cursor-pointer"
            aria-label="Segarkan data tiket"
          >
            <RefreshCw
              className={`w-4 h-4 ${sedangMemuat ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* Tab Filter Status */}
      <div className="flex flex-wrap gap-2 pb-4 border-b border-garis">
        {[
          { id: "aktif", label: "Laporan Aktif", jumlah: jumlahAktif },
          { id: "menunggu", label: "Menunggu", jumlah: jumlahMenunggu },
          { id: "diproses", label: "Diproses", jumlah: jumlahDiproses },
          { id: "riwayat", label: "Riwayat", jumlah: jumlahRiwayat },
        ].map((tab) => {
          const aktif = tabStatus === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTabStatus(tab.id)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                aktif
                  ? "bg-marun text-permukaan shadow-sm"
                  : "bg-latar border border-garis text-cokelat-tua/75 hover:border-marun/40 hover:text-marun"
              }`}
            >
              {tab.label} ({tab.jumlah})
            </button>
          );
        })}
      </div>

      {/* Filter Tambahan: Kategori, Urgensi, & Pencarian */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-6 relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Cari ID tiket, judul, lokasi, atau pelapor..."
            value={kataKunci}
            onChange={(e) => setKataKunci(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-garis bg-permukaan text-xs text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-marun"
          />
        </div>

        <div className="sm:col-span-3">
          <select
            value={filterKategori}
            onChange={(e) => setFilterKategori(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-garis bg-permukaan text-xs text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-marun"
          >
            <option value="semua">Semua Kategori</option>
            <option value="plumbing">Plumbing / Air</option>
            <option value="listrik">Kelistrikan</option>
            <option value="furnitur">Furnitur</option>
            <option value="kebersihan">Kebersihan</option>
            <option value="lainnya">Lain-lain</option>
            {peranPengguna !== "tenant" && (
              <option value="perlu_ditinjau">⚠ Perlu Ditinjau</option>
            )}
          </select>
        </div>

        <div className="sm:col-span-3">
          <select
            value={filterUrgensi}
            onChange={(e) => setFilterUrgensi(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-garis bg-permukaan text-xs text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-marun"
          >
            <option value="semua">Semua Tingkat Urgensi</option>
            <option value="darurat">Darurat</option>
            <option value="tinggi">Urgensi Tinggi</option>
            <option value="sedang">Urgensi Sedang</option>
            <option value="rendah">Urgensi Rendah</option>
          </select>
        </div>
      </div>

      {/* Daftar Tiket atau Skeleton Loader */}
      {sedangMemuat ? (
        <div className="space-y-4">
          <SkeletonLoader varian="kartu" />
          <SkeletonLoader varian="kartu" />
        </div>
      ) : tiketTerfilter.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-garis p-12 text-center space-y-2 bg-permukaan">
          <AlertCircle className="w-8 h-8 text-cokelat-tua/35 mx-auto" />
          <h3 className="font-bold text-sm text-cokelat-tua">
            {daftarTiket.length === 0
              ? "Belum ada laporan kerusakan"
              : tabStatus === "aktif" && jumlahAktif === 0
                ? "Tidak ada laporan aktif"
                : tabStatus === "riwayat" && jumlahRiwayat === 0
                  ? "Riwayat masih kosong"
                  : "Tidak ada laporan yang cocok"}
          </h3>
          <p className="text-xs text-cokelat-tua/65 max-w-sm mx-auto leading-relaxed">
            {daftarTiket.length === 0
              ? "Jika ada fasilitas kamar atau area bersama yang bermasalah, silakan buat laporan baru."
              : "Coba ubah kata kunci pencarian atau sesuaikan filter status dan kategori."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2.5 scroll-mt-6">
            {tiketHalamanIni.map((tiket) => (
              <BarisTiketKerusakan
                key={tiket.id}
                tiket={tiket}
                onKlik={bukaDetail}
                tampilkanTinjau={peranPengguna !== "tenant"}
              />
            ))}
          </div>
          <Paginasi {...propsPaginasi} />
        </div>
      )}

      {/* Modal Detail Laporan (muncul saat baris diklik) */}
      {tiketDetail &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detail laporan ${tiketDetail.judul_masalah}`}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md animate-fadeIn overflow-y-auto"
            onClick={() => setTiketDetail(null)}
          >
            {/* min-h-full + centering di wadah dalam: isi pendek tetap di tengah,
              isi panjang bisa di-scroll sampai ke tombol Tutup di atas */}
            <div className="min-h-full flex items-start sm:items-center justify-center p-4">
              <div
                className="relative max-w-3xl w-full my-4 rounded-3xl bg-permukaan border border-garis shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between px-6 py-4 border-b border-garis bg-latar/70">
                  <h3 className="text-sm font-black text-marun uppercase tracking-wider">
                    Detail Laporan #{tiketDetail.id}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTiketDetail(null)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-permukaan border border-garis text-xs font-semibold text-cokelat-tua hover:text-marun hover:border-marun transition-colors cursor-pointer"
                    aria-label="Tutup detail laporan"
                  >
                    <X className="w-4 h-4" />
                    <span>Tutup</span>
                  </button>
                </div>
                <div className="p-5 sm:p-6 space-y-6">
                  <KartuTiketKerusakan
                    tiket={tiketDetail}
                    peranPengguna={peranPengguna}
                    onAksiPerbarui={
                      peranPengguna === "staff"
                        ? bukaPembaruanDariDetail
                        : undefined
                    }
                    onAksiTugaskan={
                      peranPengguna === "owner" ? bukaModalTugaskan : undefined
                    }
                    onAksiKoreksi={
                      peranPengguna === "owner" || peranPengguna === "staff"
                        ? bukaKoreksi
                        : undefined
                    }
                    onAksiKonfirmasi={
                      peranPengguna === "owner" || peranPengguna === "staff"
                        ? konfirmasiKategori
                        : undefined
                    }
                    onAksiPeriksaHasil={
                      peranPengguna === "owner" ? periksaHasil : undefined
                    }
                    onAksiEdit={
                      peranPengguna === "tenant" ? bukaEdit : undefined
                    }
                    onAksiBatal={
                      peranPengguna === "tenant" ? setTiketBatal : undefined
                    }
                  />
                  <section className="pt-6 border-t border-garis space-y-4">
                    <h4 className="text-sm font-bold text-marun flex items-center gap-2">
                      <History className="w-4 h-4" /> Riwayat Laporan
                    </h4>
                    <TimelineLaporan riwayat={tiketDetail.riwayat} />
                  </section>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Modal Tugaskan ke Penjaga (khusus Pemilik) */}
      {tiketDitugaskan &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm animate-fadeIn"
            onClick={tutupModalTugaskan}
          >
            <form
              onSubmit={simpanPenugasan}
              className="relative max-w-md w-full bg-permukaan rounded-2xl p-6 space-y-5 shadow-2xl border border-garis"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-marun">
                  {tiketDitugaskan.nama_penjaga
                    ? "Ganti Penjaga"
                    : "Tugaskan ke Penjaga"}
                </h3>
                <p className="text-xs text-cokelat-tua/75">
                  #{tiketDitugaskan.id} · {tiketDitugaskan.judul_masalah} (
                  {tiketDitugaskan.nomor_kamar})
                </p>
              </div>

              <div className="space-y-2">
                {daftarPenjaga.length === 0 ? (
                  <p className="text-xs text-cokelat-tua/60">
                    Memuat daftar penjaga...
                  </p>
                ) : (
                  daftarPenjaga.map((pj) => (
                    <label
                      key={pj.akun_id}
                      className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                        penjagaTerpilih === String(pj.akun_id)
                          ? "border-marun bg-marun/5"
                          : "border-garis hover:border-marun/40"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="penjaga"
                          value={pj.akun_id}
                          checked={penjagaTerpilih === String(pj.akun_id)}
                          onChange={(e) => setPenjagaTerpilih(e.target.value)}
                          className="accent-marun"
                        />
                        <span className="text-sm font-semibold text-cokelat-tua">
                          {pj.nama}
                        </span>
                      </span>
                      <span className="text-[11px] text-cokelat-tua/60">
                        {pj.tugas_aktif} tugas aktif
                      </span>
                    </label>
                  ))
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={tutupModalTugaskan}
                  className="px-4 py-2 rounded-xl border border-garis text-xs font-semibold text-cokelat-tua hover:bg-latar cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={sedangMenugaskan || !penjagaTerpilih}
                  className="px-4 py-2 rounded-xl bg-marun text-permukaan text-xs font-bold hover:bg-marun/90 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {sedangMenugaskan ? "Menyimpan..." : "Tugaskan"}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Modal Koreksi Kategori (pemilik & penjaga) */}
      {tiketKoreksi &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="judul-koreksi"
            className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm animate-fadeIn"
            onClick={() => setTiketKoreksi(null)}
          >
            <form
              onSubmit={simpanKoreksi}
              className="relative max-w-md w-full bg-permukaan rounded-2xl p-6 space-y-4 shadow-2xl border border-garis"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-1">
                <h3
                  id="judul-koreksi"
                  className="text-lg font-bold text-marun flex items-center gap-2"
                >
                  <Tags className="w-5 h-5" /> Koreksi Kategori
                </h3>
                <p className="text-xs text-cokelat-tua/75">
                  #{tiketKoreksi.id} · {tiketKoreksi.judul_masalah}
                </p>
                {tiketKoreksi.kategori_prediksi_ai && (
                  <p className="text-[11px] text-cokelat-tua/60">
                    Tebakan AI: {tiketKoreksi.kategori_prediksi_ai}, urgensi{" "}
                    {tiketKoreksi.prioritas_prediksi_ai || "-"}. Tebakan asli
                    tetap disimpan untuk evaluasi model.
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="koreksi-kategori" className={kelasLabel}>
                  Kategori yang benar
                </label>
                <select
                  id="koreksi-kategori"
                  value={formKoreksi.kategori}
                  onChange={(e) =>
                    setFormKoreksi((f) => ({ ...f, kategori: e.target.value }))
                  }
                  className={kelasInput}
                  required
                >
                  <option value="">Pilih kategori</option>
                  {PILIHAN_KATEGORI.map((k) => (
                    <option key={k.nilai} value={k.nilai}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="koreksi-urgensi" className={kelasLabel}>
                  Tingkat urgensi
                </label>
                <select
                  id="koreksi-urgensi"
                  value={formKoreksi.prioritas}
                  onChange={(e) =>
                    setFormKoreksi((f) => ({ ...f, prioritas: e.target.value }))
                  }
                  className={kelasInput}
                >
                  {PILIHAN_URGENSI.map((u) => (
                    <option key={u} value={u}>
                      {u.charAt(0).toUpperCase() + u.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="koreksi-catatan" className={kelasLabel}>
                  Catatan (opsional)
                </label>
                <input
                  id="koreksi-catatan"
                  maxLength={300}
                  placeholder="Contoh: kabel terbuka, berbahaya"
                  value={formKoreksi.catatan}
                  onChange={(e) =>
                    setFormKoreksi((f) => ({ ...f, catatan: e.target.value }))
                  }
                  className={kelasInput}
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setTiketKoreksi(null)}
                  className="px-4 py-2 rounded-xl border border-garis text-xs font-semibold text-cokelat-tua hover:bg-latar cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={sedangAksi || !formKoreksi.kategori}
                  className="px-4 py-2 rounded-xl bg-marun text-permukaan text-xs font-bold hover:bg-marun/90 disabled:opacity-60 cursor-pointer"
                >
                  {sedangAksi ? "Menyimpan..." : "Simpan Koreksi"}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Modal Ubah Laporan (penghuni, selama masih menunggu) */}
      {tiketEdit &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="judul-edit"
            className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm animate-fadeIn"
            onClick={() => setTiketEdit(null)}
          >
            <form
              onSubmit={simpanEdit}
              className="relative max-w-lg w-full bg-permukaan rounded-2xl p-6 space-y-4 shadow-2xl border border-garis"
              onClick={(e) => e.stopPropagation()}
            >
              <h3
                id="judul-edit"
                className="text-lg font-bold text-marun flex items-center gap-2"
              >
                <Pencil className="w-5 h-5" /> Ubah Laporan #{tiketEdit.id}
              </h3>
              <div>
                <label htmlFor="edit-judul" className={kelasLabel}>
                  Judul masalah
                </label>
                <input
                  id="edit-judul"
                  maxLength={100}
                  value={formEdit.judul_masalah}
                  onChange={(e) =>
                    setFormEdit((f) => ({
                      ...f,
                      judul_masalah: e.target.value,
                    }))
                  }
                  className={kelasInput}
                  required
                />
              </div>
              <div>
                <label htmlFor="edit-lokasi" className={kelasLabel}>
                  Lokasi
                </label>
                <input
                  id="edit-lokasi"
                  maxLength={100}
                  value={formEdit.lokasi_fasilitas}
                  onChange={(e) =>
                    setFormEdit((f) => ({
                      ...f,
                      lokasi_fasilitas: e.target.value,
                    }))
                  }
                  className={kelasInput}
                />
              </div>
              <div>
                <label htmlFor="edit-deskripsi" className={kelasLabel}>
                  Deskripsi
                </label>
                <textarea
                  id="edit-deskripsi"
                  rows={4}
                  value={formEdit.deskripsi}
                  onChange={(e) =>
                    setFormEdit((f) => ({ ...f, deskripsi: e.target.value }))
                  }
                  className={kelasInput}
                />
                <p className="mt-1 text-[11px] text-cokelat-tua/60">
                  Kalau judul atau deskripsi berubah, AI akan mengklasifikasi
                  ulang kategori dan urgensinya.
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setTiketEdit(null)}
                  className="px-4 py-2 rounded-xl border border-garis text-xs font-semibold text-cokelat-tua hover:bg-latar cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={sedangAksi}
                  className="px-4 py-2 rounded-xl bg-marun text-permukaan text-xs font-bold hover:bg-marun/90 disabled:opacity-60 cursor-pointer"
                >
                  {sedangAksi ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Modal Batalkan Laporan (penghuni, selama masih menunggu) */}
      {tiketBatal &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="judul-batal"
            className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm animate-fadeIn"
            onClick={() => setTiketBatal(null)}
          >
            <div
              className="relative max-w-md w-full bg-permukaan rounded-2xl p-6 space-y-4 shadow-2xl border border-garis"
              onClick={(e) => e.stopPropagation()}
            >
              <h3
                id="judul-batal"
                className="text-lg font-bold text-rose-800 flex items-center gap-2"
              >
                <Ban className="w-5 h-5" /> Batalkan Laporan?
              </h3>
              <p className="text-sm text-cokelat-tua/80">
                Laporan{" "}
                <span className="font-semibold">
                  #{tiketBatal.id} {tiketBatal.judul_masalah}
                </span>{" "}
                akan dibatalkan dan pindah ke riwayat. Pemilik dan penjaga akan
                diberi tahu. Ini tidak bisa diurungkan.
              </p>
              <div>
                <label htmlFor="alasan-batal" className={kelasLabel}>
                  Alasan (opsional)
                </label>
                <input
                  id="alasan-batal"
                  maxLength={500}
                  placeholder="Contoh: Sudah bisa dipakai lagi / salah lapor"
                  value={alasanBatal}
                  onChange={(e) => setAlasanBatal(e.target.value)}
                  className={kelasInput}
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setTiketBatal(null)}
                  className="px-4 py-2 rounded-xl border border-garis text-xs font-semibold text-cokelat-tua hover:bg-latar cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  onClick={simpanBatal}
                  disabled={sedangAksi}
                  className="px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 disabled:opacity-60 cursor-pointer"
                >
                  {sedangAksi ? "Membatalkan..." : "Ya, Batalkan Laporan"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Modal Minta Perbaikan Ulang (pemilik) */}
      {tiketUlang &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="judul-ulang"
            className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm animate-fadeIn"
            onClick={() => setTiketUlang(null)}
          >
            <div
              className="relative max-w-md w-full bg-permukaan rounded-2xl p-6 space-y-4 shadow-2xl border border-garis"
              onClick={(e) => e.stopPropagation()}
            >
              <h3
                id="judul-ulang"
                className="text-lg font-bold text-amber-900 flex items-center gap-2"
              >
                <Wrench className="w-5 h-5" /> Minta Perbaikan Ulang?
              </h3>
              <p className="text-sm text-cokelat-tua/80">
                Laporan{" "}
                <span className="font-semibold">
                  #{tiketUlang.id} {tiketUlang.judul_masalah}
                </span>{" "}
                akan kembali ke status <strong>Diproses</strong> dan penjaga
                {tiketUlang.nama_penjaga
                  ? ` (${tiketUlang.nama_penjaga})`
                  : ""}{" "}
                diberi tahu catatanmu.
              </p>
              <div>
                <label htmlFor="catatan-ulang" className={kelasLabel}>
                  Apa yang belum sesuai? (wajib)
                </label>
                <textarea
                  id="catatan-ulang"
                  rows={3}
                  maxLength={500}
                  placeholder="Contoh: Keran masih menetes sedikit saat ditutup"
                  value={catatanUlang}
                  onChange={(e) => setCatatanUlang(e.target.value)}
                  className={kelasInput}
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setTiketUlang(null)}
                  className="px-4 py-2 rounded-xl border border-garis text-xs font-semibold text-cokelat-tua hover:bg-latar cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  onClick={simpanUlang}
                  disabled={sedangAksi}
                  className="px-4 py-2 rounded-xl bg-amber-700 text-white text-xs font-bold hover:bg-amber-800 disabled:opacity-60 cursor-pointer"
                >
                  {sedangAksi ? "Mengirim..." : "Kembalikan ke Penjaga"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Modal Pembaruan Penanganan (Khusus Staff & Owner) */}
      {tiketDipilih &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm animate-fadeIn"
            onClick={tutupModal}
          >
            <div
              className="relative max-w-xl w-full bg-permukaan rounded-2xl p-6 sm:p-7 space-y-5 shadow-2xl border border-garis overflow-y-auto max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header Modal */}
              <div className="flex items-center justify-between pb-3 border-b border-garis">
                <div className="flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-marun" />
                  <div>
                    <h3 className="font-bold text-base text-marun">
                      Perbarui Status Penanganan Tiket
                    </h3>
                    <span className="font-mono text-xs text-terakota font-semibold">
                      {tiketDipilih.id} — {tiketDipilih.judul_masalah}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={tutupModal}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-latar"
                  aria-label="Tutup modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Form Modal */}
              <form onSubmit={simpanPembaruan} className="space-y-4 text-xs">
                {/* Pilihan Status Baru */}
                <div>
                  <label className="block font-bold uppercase tracking-wider text-cokelat-tua mb-1.5">
                    Status Penanganan
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      {
                        nilai: "diproses",
                        label: "DIPROSES",
                        aktif:
                          "bg-blue-100 text-blue-900 border-blue-400 ring-2 ring-blue-300",
                      },
                      {
                        nilai: "selesai",
                        label: "SELESAI",
                        aktif:
                          "bg-emerald-100 text-emerald-900 border-emerald-400 ring-2 ring-emerald-300",
                      },
                      {
                        nilai: "ditolak",
                        label: "TOLAK",
                        aktif:
                          "bg-rose-100 text-rose-900 border-rose-400 ring-2 ring-rose-300",
                      },
                    ].map((pilihan) => (
                      <button
                        key={pilihan.nilai}
                        type="button"
                        onClick={() => setStatusBaru(pilihan.nilai)}
                        aria-pressed={statusBaru === pilihan.nilai}
                        className={`py-2 px-3 rounded-xl font-bold border transition-all cursor-pointer ${
                          statusBaru === pilihan.nilai
                            ? pilihan.aktif
                            : "bg-latar border-garis text-cokelat-tua hover:bg-permukaan"
                        }`}
                      >
                        {pilihan.label}
                      </button>
                    ))}
                  </div>
                  {tiketDipilih.status === "diproses" &&
                    statusBaru === "diproses" && (
                      <p className="mt-1.5 text-[11px] text-cokelat-tua/60">
                        Tetap "diproses" = hanya memperbarui catatan penanganan.
                      </p>
                    )}
                </div>

                {/* Alasan penolakan (wajib) */}
                {statusBaru === "ditolak" && (
                  <div>
                    <label
                      htmlFor="alasan-tolak"
                      className="block font-bold uppercase tracking-wider text-rose-800 mb-1.5"
                    >
                      Alasan Penolakan (wajib)
                    </label>
                    <textarea
                      id="alasan-tolak"
                      rows={3}
                      maxLength={500}
                      placeholder="Contoh: Kerusakan karena barang pribadi penghuni, bukan fasilitas kos."
                      value={alasanTolak}
                      onChange={(e) => setAlasanTolak(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-rose-200 bg-rose-50/40 text-xs text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-rose-400"
                    />
                    <p className="mt-1 text-[11px] text-cokelat-tua/60">
                      Alasan ini dikirim ke penghuni sebagai notifikasi dan
                      tersimpan di riwayat.
                    </p>
                  </div>
                )}

                {statusBaru !== "ditolak" && (
                  <>
                    {/* Unggah foto: diproses -> foto saat dikerjakan, selesai -> foto hasil (After) */}
                    <div>
                      <label className="block font-bold uppercase tracking-wider text-cokelat-tua mb-1.5">
                        {statusBaru === "selesai"
                          ? "Foto Hasil Perbaikan (After)"
                          : "Foto Saat Dikerjakan (Opsional)"}
                      </label>
                      <input
                        type="file"
                        ref={fileAfterRef}
                        accept="image/png, image/jpeg, image/jpg, image/webp"
                        onChange={tanganiUnggahFotoAfter}
                        className="hidden"
                        id="unggah-foto-after"
                      />

                      {fotoSesudahUrl ? (
                        <div className="relative rounded-xl overflow-hidden border border-garis bg-latar p-2.5 flex items-center gap-3">
                          <img
                            src={fotoSesudahUrl}
                            alt={
                              statusBaru === "selesai"
                                ? "Hasil perbaikan"
                                : "Saat dikerjakan"
                            }
                            className="w-20 h-16 object-cover rounded-lg border border-garis"
                          />
                          <div className="flex-1">
                            <p className="font-bold text-emerald-700 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Foto siap
                              disimpan
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setFotoSesudahUrl(null)}
                            className="p-1 rounded-lg text-rose-700 hover:bg-rose-50"
                            aria-label="Hapus foto hasil"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <label
                          htmlFor="unggah-foto-after"
                          className="border-2 border-dashed border-garis hover:border-marun/50 rounded-xl p-4 text-center bg-latar flex flex-col items-center justify-center cursor-pointer transition-colors"
                        >
                          <UploadCloud className="w-6 h-6 text-terakota mb-1" />
                          <span className="font-semibold text-cokelat-tua">
                            {statusBaru === "selesai"
                              ? "Klik untuk unggah foto hasil perbaikan (After)"
                              : "Klik untuk unggah foto saat mulai dikerjakan"}
                          </span>
                          <span className="text-[10px] text-cokelat-tua/60">
                            JPG/PNG maksimal 15 MB, dikompres otomatis
                          </span>
                        </label>
                      )}
                    </div>

                    {/* Catatan Teknisi */}
                    <div>
                      <label className="block font-bold uppercase tracking-wider text-cokelat-tua mb-1.5">
                        Catatan Teknisi / Tindakan Perbaikan
                      </label>
                      <textarea
                        rows={3}
                        placeholder="Jelaskan tindakan yang diambil (misal: penggantian kran wastafel 1/2 inch baru, pengetesan kebocoran pipa)..."
                        value={catatanTeknisi}
                        onChange={(e) => setCatatanTeknisi(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-garis bg-latar text-xs text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-marun"
                      />
                    </div>

                    {/* Biaya Realisasi */}
                    <div>
                      <label className="block font-bold uppercase tracking-wider text-cokelat-tua mb-1.5">
                        Biaya Realisasi Servis / Material (Opsional)
                      </label>
                      <input
                        type="number"
                        placeholder="Contoh: 85000"
                        value={biayaRealisasi}
                        onChange={(e) => setBiayaRealisasi(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-garis bg-latar text-xs text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-marun"
                      />
                    </div>
                  </>
                )}

                {/* Tombol Simpan */}
                <div className="pt-2 flex justify-end gap-2.5 border-t border-garis">
                  <button
                    type="button"
                    onClick={tutupModal}
                    className="tombol-garis py-2.5 px-4 text-xs"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={sedangMenyimpan}
                    className="tombol-marun py-2.5 px-5 text-xs gap-1.5 shadow-sm"
                  >
                    <Save className="w-3.5 h-3.5 text-kuning-mas" />
                    <span>
                      {sedangMenyimpan
                        ? "Menyimpan..."
                        : statusBaru === "ditolak"
                          ? "Tolak Laporan"
                          : "Simpan Pembaruan"}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

export default DaftarTiketKerusakan;
