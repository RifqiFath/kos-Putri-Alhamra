import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Wrench,
  UploadCloud,
  Sparkles,
  Camera,
  X,
  AlertCircle,
  CheckCircle2,
  Send,
  HelpCircle,
  FileText,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../auth/context/AuthContext';
import { ambilDaftarKamar } from '../../kamar/services/kamarService';
import { BATAS_FOTO_ASLI } from '../../../shared/utils/kompresFoto';
import { useToast } from '../../../shared/context/ToastContext';
import { buatTiketBaru, klasifikasiKerusakanAI } from '../services/kerusakanService';
import { LencanaKategori, LencanaUrgensi } from '../components/LencanaStatusKerusakan';
import Reveal from '../../../shared/components/common/Reveal';

export const FormLaporKerusakan = () => {
  const { pengguna } = useAuth();
  const { tampilkanToast } = useToast();
  const navigate = useNavigate();

  // State Form
  const [lokasiFasilitas, setLokasiFasilitas] = useState('Kamar Mandi Dalam');
  const [judulMasalah, setJudulMasalah] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [fotoSebelumUrl, setFotoSebelumUrl] = useState(null);
  const [namaBerkas, setNamaBerkas] = useState('');
  // Penjaga melapor atas nama kos: boleh memilih kamar (kosong = area bersama)
  const apakahPenjaga = pengguna?.role === 'staff';
  const [daftarKamar, setDaftarKamar] = useState([]);
  const [kamarId, setKamarId] = useState('');

  useEffect(() => {
    if (!apakahPenjaga) return;
    ambilDaftarKamar().then(setDaftarKamar).catch(() => setDaftarKamar([]));
  }, [apakahPenjaga]);

  // State Klasifikasi AI
  const [hasilAI, setHasilAI] = useState(null);
  const [sedangAnalisisAI, setSedangAnalisisAI] = useState(false);
  const [sedangKirim, setSedangKirim] = useState(false);

  const fileInputRef = useRef(null);

  // Pilihan Lokasi Fasilitas
  const daftarLokasi = [
    'Kamar Mandi Dalam',
    'Kamar Tidur Utama',
    'Dapur Bersama Lantai 1',
    'Ruang TV & Tamu Bersama',
    'Area Parkiran Motor',
    'Koridor / Lorong Lantai 2',
    'Fasilitas Lainnya',
  ];

  // Klasifikasi AI dijalankan setelah penghuni berhenti mengetik ~1,2 detik
  // (model AI dipanggil lewat backend, jadi jangan dipanggil setiap ketikan)
  useEffect(() => {
    if (!deskripsi || deskripsi.trim().length < 15) {
      setHasilAI(null);
      return undefined;
    }

    let dibatalkan = false; // abaikan jawaban lama kalau teks sudah berubah lagi
    const timer = setTimeout(async () => {
      setSedangAnalisisAI(true);
      try {
        const prediksi = await klasifikasiKerusakanAI(deskripsi, lokasiFasilitas, judulMasalah);
        if (!dibatalkan) setHasilAI(prediksi);
      } catch (err) {
        console.error('Gagal analisis AI:', err);
      } finally {
        if (!dibatalkan) setSedangAnalisisAI(false);
      }
    }, 1200);

    return () => {
      dibatalkan = true;
      clearTimeout(timer);
    };
  }, [deskripsi, lokasiFasilitas, judulMasalah]);

  // Penanganan Unggah Foto & Pratinjau
  const tanganiPilihBerkas = (e) => {
    const berkas = e.target.files?.[0];
    if (!berkas) return;

    // Validasi Tipe Berkas (Hanya Gambar)
    if (!berkas.type.startsWith('image/')) {
      tampilkanToast('Format berkas tidak valid. Harap pilih gambar (JPG/PNG/WEBP).', 'galat');
      return;
    }

    // Foto dikompres otomatis sebelum diunggah, jadi foto kamera HP sampai 15 MB masih bisa
    if (berkas.size > BATAS_FOTO_ASLI) {
      tampilkanToast('Ukuran gambar terlalu besar. Batas maksimal adalah 15 MB.', 'galat');
      return;
    }

    setNamaBerkas(berkas.name);

    // Konversi ke Base64 Data URL untuk pratinjau dan penyimpanan lokal
    const pembaca = new FileReader();
    pembaca.onload = (event) => {
      setFotoSebelumUrl(event.target.result);
      tampilkanToast('Foto kondisi awal berhasil diunggah.', 'sukses');
    };
    pembaca.readAsDataURL(berkas);
  };

  const hapusFoto = () => {
    setFotoSebelumUrl(null);
    setNamaBerkas('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Submit Form
  const tanganiKirimLaporan = async (e) => {
    e.preventDefault();

    if (!judulMasalah.trim()) {
      tampilkanToast('Mohon masukkan ringkasan judul masalah.', 'peringatan');
      return;
    }

    if (!deskripsi.trim() || deskripsi.trim().length < 10) {
      tampilkanToast(
        'Mohon berikan deskripsi kerusakan minimal 10 karakter agar teknisi mudah mengidentifikasi.',
        'peringatan'
      );
      return;
    }

    setSedangKirim(true);
    try {
      const dataLaporan = {
        lokasi_fasilitas: lokasiFasilitas,
        judul_masalah: judulMasalah,
        deskripsi: deskripsi,
        foto_sebelum_url: fotoSebelumUrl,
        kamar_id: apakahPenjaga && kamarId ? kamarId : undefined,
        kategori_ai: hasilAI?.kategori_ai,
        tingkat_urgensi: hasilAI?.tingkat_urgensi,
        skor_urgensi: hasilAI?.skor_urgensi,
      };

      const tiketBaru = await buatTiketBaru(dataLaporan, pengguna);
      tampilkanToast(
        `Laporan berhasil diajukan dengan ID ${tiketBaru.id}. Penjaga kos telah diberi notifikasi!`,
        'sukses',
        5000
      );

      if (pengguna?.role === 'staff') {
        navigate('/penjaga/perbaikan');
      } else {
        navigate('/penghuni');
      }
    } catch (error) {
      console.error('Galat mengajukan laporan:', error);
      tampilkanToast('Gagal mengajukan laporan: ' + error.message, 'galat');
    } finally {
      setSedangKirim(false);
    }
  };

  // Form Utama
  return (
    <div className="space-y-8">
      <header className="pb-6 border-b border-garis space-y-1">
        <h1 className="text-2xl sm:text-3xl font-black text-marun tracking-tight">
          Lapor Kerusakan Fasilitas
        </h1>
        <p className="text-sm text-cokelat-tua/75">
          Sampaikan kendala fasilitas kamar atau area bersama agar segera ditangani penjaga kos.
        </p>
      </header>

      {/* Form Utama */}
      <Reveal>
        <form onSubmit={tanganiKirimLaporan} className="space-y-6">
        <div className="kartu-bento p-6 sm:p-8 space-y-6 bg-permukaan">
          {/* 1. Lokasi Fasilitas */}
          <div>
            <label
              htmlFor="lokasiFasilitas"
              className="block text-xs font-bold uppercase tracking-wider text-cokelat-tua mb-2"
            >
              Lokasi / Area Fasilitas
            </label>
            <select
              id="lokasiFasilitas"
              value={lokasiFasilitas}
              onChange={(e) => setLokasiFasilitas(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-garis bg-latar text-sm text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-marun focus:bg-permukaan transition-all"
            >
              {daftarLokasi.map((lok) => (
                <option key={lok} value={lok}>
                  {lok}
                </option>
              ))}
            </select>
          </div>

          {/* 1b. Kamar (khusus penjaga) */}
          {apakahPenjaga && (
            <div>
              <label
                htmlFor="kamarLaporan"
                className="block text-xs font-bold uppercase tracking-wider text-cokelat-tua mb-2"
              >
                Kamar (opsional)
              </label>
              <select
                id="kamarLaporan"
                value={kamarId}
                onChange={(e) => setKamarId(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-garis bg-latar text-sm text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-marun focus:bg-permukaan transition-all"
              >
                <option value="">Area bersama / bukan kamar tertentu</option>
                {daftarKamar.map((k) => (
                  <option key={k.id} value={k.id}>
                    Kamar {String(k.nomor).replace(/^K/i, '')}
                    {k.penghuni.length ? ` · ${k.penghuni.map((p) => p.nama).join(' & ')}` : ' · kosong'}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 2. Judul Masalah */}
          <div>
            <label
              htmlFor="judulMasalah"
              className="block text-xs font-bold uppercase tracking-wider text-cokelat-tua mb-2"
            >
              Judul Kerusakan Ringkas
            </label>
            <input
              id="judulMasalah"
              type="text"
              required
              placeholder="Contoh: Kran wastafel bocor menetes terus"
              value={judulMasalah}
              onChange={(e) => setJudulMasalah(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-garis bg-latar text-sm text-cokelat-tua placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-marun focus:bg-permukaan transition-all"
            />
          </div>

          {/* 3. Deskripsi Masalah & Analisis AI Realtime */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="deskripsi"
                className="block text-xs font-bold uppercase tracking-wider text-cokelat-tua"
              >
                Deskripsi Lengkap Kendala
              </label>
              {sedangAnalisisAI && (
                <span className="text-[11px] font-semibold text-terakota flex items-center gap-1">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" /> AI sedang menganalisis...
                </span>
              )}
            </div>
            <textarea
              id="deskripsi"
              rows={4}
              required
              placeholder="Ceritakan detail kerusakan yang kamu alami, sejak kapan terjadi, dan dampaknya pada aktivitas harian..."
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-garis bg-latar text-sm text-cokelat-tua placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-marun focus:bg-permukaan transition-all"
            />
          </div>

          {/* Ringkasan Klasifikasi Otomatis */}
          {hasilAI && (
            <div className="p-4 sm:p-5 rounded-2xl bg-latar border border-garis border-l-4 border-l-marun space-y-2.5 animate-fadeIn">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold uppercase tracking-wider text-terakota">
                  {hasilAI.sumber === 'ai' ? 'Klasifikasi Otomatis' : 'Perkiraan Otomatis'}
                </span>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold text-marun">
                  <span>
                    Kategori:{' '}
                    <strong className="capitalize">
                      {hasilAI.kategori_ai || 'Lainnya'}
                    </strong>
                  </span>
                  <span className="text-cokelat-tua/30">·</span>
                  <span>
                    Prioritas:{' '}
                    <strong className="capitalize">
                      {hasilAI.tingkat_urgensi || 'Sedang'}
                    </strong>
                  </span>
                </div>
              </div>
              {hasilAI.alasan_ai && (
                <p className="text-xs sm:text-sm text-cokelat-tua/80 leading-relaxed">
                  {hasilAI.alasan_ai}
                </p>
              )}
              {hasilAI.sumber !== 'ai' && (
                <p className="text-[11px] text-cokelat-tua/60">
                  Layanan AI sedang tidak tersedia, perkiraan diambil dari kata kunci. Penjaga tetap akan memeriksa laporanmu.
                </p>
              )}
            </div>
          )}

          {/* 4. Unggah Foto Kondisi Awal (Before) dengan Pratinjau */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-cokelat-tua mb-2">
              Unggah Foto Kondisi Awal (Before)
            </label>
            <input
              type="file"
              ref={fileInputRef}
              accept="image/png, image/jpeg, image/jpg, image/webp"
              onChange={tanganiPilihBerkas}
              className="hidden"
              id="unggah-foto-sebelum"
            />

            {fotoSebelumUrl ? (
              <div className="relative rounded-2xl overflow-hidden border border-garis bg-latar p-3 flex flex-col sm:flex-row items-center gap-4">
                <img
                  src={fotoSebelumUrl}
                  alt="Pratinjau kondisi awal"
                  className="w-32 h-24 object-cover rounded-xl border border-garis"
                />
                <div className="flex-1 text-xs space-y-1">
                  <p className="font-bold text-cokelat-tua">{namaBerkas || 'foto_kondisi_awal.jpg'}</p>
                  <p className="text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Foto siap dikirim
                  </p>
                </div>
                <button
                  type="button"
                  onClick={hapusFoto}
                  className="p-2 rounded-xl text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors"
                  aria-label="Hapus foto"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label
                htmlFor="unggah-foto-sebelum"
                className="border-2 border-dashed border-garis hover:border-marun/50 rounded-2xl p-8 text-center bg-latar/50 hover:bg-latar flex flex-col items-center justify-center cursor-pointer transition-all group"
              >
                <div className="w-12 h-12 rounded-2xl bg-kuning-mas/30 text-marun flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                  <Camera className="w-6 h-6 text-marun" />
                </div>
                <p className="text-sm font-bold text-marun">Klik untuk memilih foto kondisi kerusakan</p>
                <p className="text-xs text-cokelat-tua/60 mt-1">
                  Mendukung format JPG, PNG, atau WEBP (maksimal 15 MB, dikompres otomatis)
                </p>
              </label>
            )}
          </div>
        </div>

        {/* Tombol Kirim Form */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="tombol-garis text-sm px-6 py-3"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={sedangKirim}
            className="tombol-marun text-sm px-8 py-3 gap-2 shadow-md"
          >
            <Send className="w-4 h-4 text-kuning-mas" />
            <span>{sedangKirim ? 'Mengirim Tiket...' : 'Kirim Laporan Kerusakan'}</span>
          </button>
        </div>
        </form>
      </Reveal>
    </div>
  );
};

export default FormLaporKerusakan;
