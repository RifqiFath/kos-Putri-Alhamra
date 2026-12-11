import React from 'react';
import {
  FilePlus, Pencil, UserPlus, Wrench, CheckCircle2, XCircle, Ban, Tags,
} from 'lucide-react';
import formatTanggal from '../../../shared/utils/formatTanggal';

// Tampilan tiap jenis kejadian di timeline laporan
const AKSI = {
  dibuat: { label: 'Laporan dibuat', ikon: FilePlus, warna: 'bg-amber-100 text-amber-700 border-amber-300' },
  diedit: { label: 'Laporan diubah pelapor', ikon: Pencil, warna: 'bg-latar text-cokelat-tua/70 border-garis' },
  ditugaskan: { label: 'Ditugaskan', ikon: UserPlus, warna: 'bg-latar text-marun border-garis' },
  diproses: { label: 'Sedang diproses', ikon: Wrench, warna: 'bg-blue-100 text-blue-700 border-blue-300' },
  selesai: { label: 'Selesai diperbaiki', ikon: CheckCircle2, warna: 'bg-emerald-100 text-emerald-700 border-emerald-300' },
  ditolak: { label: 'Ditolak', ikon: XCircle, warna: 'bg-rose-100 text-rose-700 border-rose-300' },
  dibatalkan: { label: 'Dibatalkan pelapor', ikon: Ban, warna: 'bg-gray-100 text-gray-600 border-gray-300' },
  kategori_dikoreksi: { label: 'Kategori AI dikoreksi', ikon: Tags, warna: 'bg-purple-50 text-purple-700 border-purple-200' },
  ditinjau: { label: 'Tebakan AI dikonfirmasi', ikon: CheckCircle2, warna: 'bg-orange-50 text-orange-700 border-orange-200' },
  hasil_diterima: { label: 'Hasil diterima pemilik', ikon: CheckCircle2, warna: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  perbaikan_ulang: { label: 'Diminta perbaikan ulang', ikon: Wrench, warna: 'bg-amber-50 text-amber-800 border-amber-300' },
};

const NAMA_PERAN = { pemilik: 'Pemilik', penjaga: 'Penjaga', penghuni: 'Penghuni' };

/**
 * Timeline riwayat laporan: siapa melakukan apa dan kapan.
 * riwayat: [{ riwayat_id, aksi, catatan, created_at, oleh_nama, oleh_role }]
 */
export const TimelineLaporan = ({ riwayat }) => {
  if (!riwayat) {
    return <p className="text-xs text-cokelat-tua/55">Memuat riwayat...</p>;
  }
  if (!riwayat.length) {
    return <p className="text-xs text-cokelat-tua/55">Belum ada riwayat untuk laporan ini.</p>;
  }

  return (
    <ol className="relative space-y-4" aria-label="Riwayat laporan">
      {riwayat.map((r, i) => {
        const gaya = AKSI[r.aksi] || AKSI.diedit;
        const Ikon = gaya.ikon;
        const terakhir = i === riwayat.length - 1;
        return (
          <li key={r.riwayat_id} className="relative flex gap-3">
            {/* garis penghubung antar kejadian */}
            {!terakhir && (
              <span className="absolute left-[15px] top-8 bottom-[-16px] w-px bg-garis" aria-hidden="true" />
            )}
            <span
              className={`relative z-10 w-8 h-8 shrink-0 rounded-full border flex items-center justify-center ${gaya.warna}`}
              aria-hidden="true"
            >
              <Ikon className="w-4 h-4" />
            </span>
            <div className="min-w-0 pt-1 space-y-0.5">
              <p className="text-sm font-semibold text-cokelat-tua">{gaya.label}</p>
              {r.catatan && (
                <p className={`text-xs leading-relaxed ${r.aksi === 'ditolak' ? 'text-rose-800' : 'text-cokelat-tua/80'}`}>
                  {r.aksi === 'ditolak' ? 'Alasan: ' : ''}
                  {r.catatan}
                </p>
              )}
              <p className="text-[11px] text-cokelat-tua/55">
                {formatTanggal(r.created_at)}
                {r.oleh_nama ? ` · ${r.oleh_nama}${r.oleh_role ? ` (${NAMA_PERAN[r.oleh_role] || r.oleh_role})` : ''}` : ''}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
};

export default TimelineLaporan;
