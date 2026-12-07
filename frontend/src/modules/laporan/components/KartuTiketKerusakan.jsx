import React, { useState } from 'react';
import {
  Calendar,
  MapPin,
  User,
  Camera,
  CheckCircle2,
  ChevronRight,
  Sparkles,
  FileText,
  DollarSign,
  Maximize2,
  X,
  UserCheck,
  UserPlus,
  Lock,
  Tags,
  Pencil,
  Ban,
  XCircle,
  Wrench,
} from 'lucide-react';
import {
  LencanaStatus, LencanaUrgensi, LencanaKategori, LencanaPerluDitinjau,
} from './LencanaStatusKerusakan';
import formatTanggal from '../../../shared/utils/formatTanggal';
import formatMataUang from '../../../shared/utils/formatMataUang';

export const KartuTiketKerusakan = ({
  tiket,
  peranPengguna = 'tenant',
  onAksiPerbarui, // penjaga: ubah status & catatan
  onAksiTugaskan, // pemilik: tugaskan ke penjaga
  onAksiKoreksi, // pemilik & penjaga: koreksi kategori tebakan AI
  onAksiKonfirmasi, // pemilik & penjaga: tebakan AI sudah benar (hapus tanda perlu ditinjau)
  onAksiPeriksaHasil, // pemilik: (tiket, 'terima' | 'ulang') setelah penjaga menandai selesai
  onAksiEdit, // penghuni: ubah laporan (masih menunggu)
  onAksiBatal, // penghuni: batalkan laporan (masih menunggu)
}) => {
  const [modalFoto, setModalFoto] = useState(null); // URL foto yang diperbesar
  // Laporan selesai / ditolak / dibatalkan = riwayat, tidak bisa diubah lagi
  const sudahTerkunci = ['selesai', 'ditolak', 'dibatalkan'].includes(tiket?.status);
  const bisaDiubahPelapor = tiket?.status === 'menunggu';
  const NAMA_KATEGORI = {
    plumbing: 'Plumbing', listrik: 'Kelistrikan', furnitur: 'Furnitur', kebersihan: 'Kebersihan', lainnya: 'Lain-lain',
  };

  if (!tiket) return null;

  return (
    <>
      <div className="kartu-bento p-5 sm:p-6 space-y-4 relative overflow-hidden bg-permukaan border-garis hover:border-marun/40 transition-all">
        {/* Header Baris 1: ID, Lencana Kategori, Urgensi & Status */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-garis">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-xs font-bold text-marun bg-latar px-2.5 py-1 rounded-md border border-garis">
              {tiket.id}
            </span>
            <LencanaKategori kategori={tiket.kategori_ai} />
            <LencanaUrgensi urgensi={tiket.tingkat_urgensi} skor={tiket.skor_urgensi} />
            {peranPengguna !== 'tenant' && tiket.perlu_ditinjau && tiket.status !== 'dibatalkan' && <LencanaPerluDitinjau />}
          </div>
          <LencanaStatus status={tiket.status} />
        </div>

        {/* Konten Masalah */}
        <div className="space-y-1.5">
          <h3 className="text-base sm:text-lg font-bold text-marun leading-snug">
            {tiket.judul_masalah}
          </h3>
          <p className="text-xs sm:text-sm text-cokelat-tua/80 leading-relaxed line-clamp-3">
            {tiket.deskripsi}
          </p>
        </div>

        {/* Alasan laporan ditolak / dibatalkan */}
        {tiket.alasan_penutupan && ['ditolak', 'dibatalkan'].includes(tiket.status) && (
          <div
            className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
              tiket.status === 'ditolak'
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-gray-50 border-gray-200 text-gray-700'
            }`}
          >
            {tiket.status === 'ditolak' ? (
              <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            ) : (
              <Ban className="w-4 h-4 shrink-0 mt-0.5 text-gray-500" />
            )}
            <div>
              <span className="font-bold">
                {tiket.status === 'ditolak' ? 'Alasan ditolak: ' : 'Alasan dibatalkan: '}
              </span>
              <span>{tiket.alasan_penutupan}</span>
            </div>
          </div>
        )}

        {/* Tebakan AI asli kalau sudah dikoreksi manusia */}
        {tiket.kategori_dikoreksi && tiket.kategori_prediksi_ai && (
          <p className="flex items-center gap-1.5 text-[11px] text-purple-800">
            <Tags className="w-3.5 h-3.5" />
            Tebakan AI: {NAMA_KATEGORI[tiket.kategori_prediksi_ai] || tiket.kategori_prediksi_ai}
            {tiket.prioritas_prediksi_ai ? `, urgensi ${tiket.prioritas_prediksi_ai}` : ''} · sudah dikoreksi
          </p>
        )}
        {!tiket.kategori_dikoreksi && tiket.versi_model === 'simulasi-frontend' && (
          <p className="text-[11px] text-cokelat-tua/55">
            Kategori dari perkiraan otomatis (model AI sedang tidak tersedia saat laporan dibuat).
          </p>
        )}

        {/* Hasil Analisis AI Box */}
        {tiket.alasan_ai && (
          <div className="p-3 rounded-xl bg-latar/80 border border-garis flex items-start gap-2.5 text-xs text-cokelat-tua/80">
            <Sparkles className="w-4 h-4 text-terakota shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-marun">Rekomendasi AI: </span>
              <span>{tiket.alasan_ai}</span>
            </div>
          </div>
        )}

        {/* Galeri foto: kondisi awal -> saat dikerjakan (opsional) -> hasil perbaikan */}
        <div className={`grid gap-3 pt-1 ${tiket.foto_proses_url ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {[
            { kunci: 'awal', url: tiket.foto_sebelum_url, judul: 'Kondisi Awal', Ikon: Camera,
              warnaJudul: 'text-terakota', bingkai: 'border-garis bg-gray-100', kosong: 'Tidak ada foto' },
            tiket.foto_proses_url && { kunci: 'proses', url: tiket.foto_proses_url, judul: 'Saat Dikerjakan', Ikon: Wrench,
              warnaJudul: 'text-blue-700', bingkai: 'border-blue-200 bg-blue-50' },
            { kunci: 'hasil', url: tiket.foto_sesudah_url, judul: 'Hasil Perbaikan', Ikon: CheckCircle2,
              warnaJudul: 'text-emerald-700', bingkai: 'border-emerald-200 bg-emerald-50',
              kosong: {
                selesai: 'Tanpa foto sesudah',
                ditolak: 'Tidak dikerjakan (ditolak)',
                dibatalkan: 'Tidak dikerjakan (dibatalkan)',
              }[tiket.status] || 'Menunggu pengerjaan' },
          ].filter(Boolean).map(({ kunci, url, judul, Ikon, warnaJudul, bingkai, kosong }) => (
            <div key={kunci} className="space-y-1 min-w-0">
              <span className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1 ${warnaJudul}`}>
                <Ikon className="w-3 h-3 shrink-0" /> <span className="truncate">{judul}</span>
              </span>
              {url ? (
                <div
                  onClick={() => setModalFoto(url)}
                  className={`relative aspect-video rounded-xl overflow-hidden border group cursor-pointer ${bingkai}`}
                >
                  <img
                    src={url}
                    alt={`${judul} ${tiket.judul_masalah}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-semibold gap-1">
                    <Maximize2 className="w-3.5 h-3.5" /> Perbesar
                  </div>
                </div>
              ) : (
                <div className="aspect-video rounded-xl bg-latar border border-dashed border-garis flex items-center justify-center text-[11px] text-cokelat-tua/50 p-2 text-center">
                  {kosong}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Catatan Teknisi (Jika sudah ada) */}
        {/* Info penugasan */}
        {tiket.nama_penjaga ? (
          <div className="flex items-center gap-2 text-xs text-cokelat-tua/80">
            <UserCheck className="w-4 h-4 text-emerald-700" />
            <span>
              Ditugaskan ke <span className="font-bold text-cokelat-tua">{tiket.nama_penjaga}</span>
              {tiket.status_pekerjaan === 'dijadwalkan' && ' (belum mulai dikerjakan)'}
            </span>
          </div>
        ) : (
          tiket.status === 'menunggu' && (
            <div className="flex items-center gap-2 text-xs text-cokelat-tua/60">
              <UserPlus className="w-4 h-4" />
              <span>Belum ditugaskan ke penjaga</span>
            </div>
          )
        )}

        {tiket.catatan_teknisi && (
          <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200 space-y-1">
            <span className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-blue-700" /> Catatan Pengerjaan Teknisi:
            </span>
            <p className="text-xs text-blue-950/80 leading-relaxed">
              {tiket.catatan_teknisi}
            </p>
            {tiket.biaya_realisasi > 0 && (
              <p className="text-xs font-semibold text-blue-900 pt-1 flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5" />
                Biaya Realisasi: {formatMataUang(tiket.biaya_realisasi)}
              </p>
            )}
          </div>
        )}

        {/* Baris Bawah: Meta info pelapor, lokasi, & tanggal */}
        <div className="pt-3 border-t border-garis flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-cokelat-tua/70">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1 font-medium text-cokelat-tua">
              <User className="w-3.5 h-3.5 text-terakota" /> {tiket.nama_pelapor} ({tiket.nomor_kamar})
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-terakota" /> {tiket.lokasi_fasilitas}
            </span>
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-terakota" /> {formatTanggal(tiket.created_at)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {/* Penghuni: ubah / batalkan selama masih menunggu */}
          {peranPengguna === 'tenant' && bisaDiubahPelapor && onAksiEdit && (
            <button
              type="button"
              onClick={() => onAksiEdit(tiket)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-garis text-cokelat-tua font-semibold text-xs hover:border-marun hover:text-marun transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" /> Ubah Laporan
            </button>
          )}
          {peranPengguna === 'tenant' && bisaDiubahPelapor && onAksiBatal && (
            <button
              type="button"
              onClick={() => onAksiBatal(tiket)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 font-semibold text-xs hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <Ban className="w-3.5 h-3.5" /> Batalkan
            </button>
          )}

          {/* Pemilik: periksa hasil perbaikan yang sudah selesai */}
          {tiket.status === 'selesai' && tiket.hasil_diterima_pada && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-[11px] font-bold text-emerald-800 shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" /> Hasil diterima pemilik
            </span>
          )}
          {peranPengguna === 'owner' && onAksiPeriksaHasil && tiket.status === 'selesai' && !tiket.hasil_diterima_pada && (
            <>
              <button
                type="button"
                onClick={() => onAksiPeriksaHasil(tiket, 'ulang')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 font-semibold text-xs hover:bg-amber-100 transition-colors cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" /> Minta Perbaikan Ulang
              </button>
              <button
                type="button"
                onClick={() => onAksiPeriksaHasil(tiket, 'terima')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs shadow-sm transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Terima Hasil
              </button>
            </>
          )}

          {/* Pemilik & penjaga: tebakan AI sudah benar */}
          {(peranPengguna === 'owner' || peranPengguna === 'staff') && onAksiKonfirmasi
            && tiket.perlu_ditinjau && tiket.kategori_ai && tiket.status === 'menunggu' && (
            <button
              type="button"
              onClick={() => onAksiKonfirmasi(tiket)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-orange-300 bg-orange-50 text-orange-900 font-semibold text-xs hover:bg-orange-100 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Kategori Sudah Benar
            </button>
          )}

          {/* Pemilik & penjaga: betulkan tebakan AI (hanya sebelum laporan mulai ditangani) */}
          {(peranPengguna === 'owner' || peranPengguna === 'staff') && onAksiKoreksi && tiket.status === 'menunggu' && (
            <button
              type="button"
              onClick={() => onAksiKoreksi(tiket)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-garis text-cokelat-tua font-semibold text-xs hover:border-marun hover:text-marun transition-colors cursor-pointer"
            >
              <Tags className="w-3.5 h-3.5" /> Koreksi Kategori
            </button>
          )}

          {/* Tombol Aksi Pemilik (Owner): hanya menugaskan, tidak mengubah status */}
          {peranPengguna === 'owner' && onAksiTugaskan && !sudahTerkunci && (
            <button
              type="button"
              onClick={() => onAksiTugaskan(tiket)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-marun hover:bg-marun/90 text-permukaan font-semibold text-xs shadow-sm transition-all shrink-0 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-kuning-mas" />
              <span>{tiket.nama_penjaga ? 'Ganti Penjaga' : 'Tugaskan ke Penjaga'}</span>
            </button>
          )}

          {/* Tombol Aksi Penjaga (Staff): mengerjakan & memperbarui status */}
          {sudahTerkunci && (peranPengguna === 'staff' || peranPengguna === 'owner')
            && !(tiket.status === 'selesai' && !tiket.hasil_diterima_pada) && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-latar border border-garis text-[11px] font-semibold text-cokelat-tua/70 shrink-0">
              <Lock className="w-3.5 h-3.5" />
              Tersimpan di riwayat
            </span>
          )}

          {peranPengguna === 'staff' && onAksiPerbarui && !sudahTerkunci && (
            <button
              type="button"
              onClick={() => onAksiPerbarui(tiket)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-marun hover:bg-marun/90 text-permukaan font-semibold text-xs shadow-sm transition-all shrink-0"
            >
              <span>Perbarui Penanganan</span>
              <ChevronRight className="w-3.5 h-3.5 text-kuning-mas" />
            </button>
          )}
          </div>
        </div>
      </div>

      {/* Modal Zoom Foto */}
      {modalFoto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm animate-fadeIn"
          onClick={() => setModalFoto(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-permukaan rounded-2xl p-2 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setModalFoto(null)}
              className="absolute top-4 right-4 z-10 p-2 rounded-full bg-black/60 text-white hover:bg-black transition-colors"
              aria-label="Tutup foto"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={modalFoto}
              alt="Dokumentasi Fasilitas"
              className="w-full max-h-[80vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </>
  );
};

export default KartuTiketKerusakan;
