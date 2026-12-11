import React from 'react';
import { ChevronRight, MapPin, Calendar, User, UserCheck } from 'lucide-react';
import {
  LencanaStatus, LencanaUrgensi, LencanaKategori, LencanaPerluDitinjau,
} from './LencanaStatusKerusakan';
import formatTanggal from '../../../shared/utils/formatTanggal';

/**
 * Tampilan ringkas satu laporan dalam bentuk baris daftar.
 * Diklik untuk membuka detail lengkap (KartuTiketKerusakan).
 */
export const BarisTiketKerusakan = ({ tiket, onKlik, tampilkanTinjau = true }) => {
  if (!tiket) return null;

  return (
    <button
      type="button"
      onClick={() => onKlik(tiket)}
      className="w-full text-left bg-permukaan border border-garis rounded-2xl px-4 sm:px-5 py-4 flex items-center gap-4 hover:border-marun/50 hover:shadow-sm transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-marun/30"
    >
      <div className="flex-1 min-w-0 space-y-2">
        {/* Baris atas: ID + judul */}
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-mono text-[11px] font-bold text-marun bg-latar px-2 py-0.5 rounded-md border border-garis shrink-0">
            #{tiket.id}
          </span>
          <h3 className="text-sm sm:text-base font-bold text-marun truncate">
            {tiket.judul_masalah}
          </h3>
        </div>

        {/* Baris bawah: pelapor, lokasi, tanggal, lencana */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-cokelat-tua/70">
          <span className="flex items-center gap-1">
            <User className="w-3.5 h-3.5 text-terakota" />
            {tiket.nama_pelapor} ({tiket.nomor_kamar})
          </span>
          <span className="hidden sm:flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-terakota" />
            {tiket.lokasi_fasilitas}
          </span>
          <span className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-terakota" />
            {formatTanggal(tiket.created_at)}
          </span>
          {tiket.nama_penjaga && (
            <span className="flex items-center gap-1 text-emerald-800">
              <UserCheck className="w-3.5 h-3.5" />
              {tiket.nama_penjaga}
            </span>
          )}
          <LencanaKategori kategori={tiket.kategori_ai} />
          {tiket.tingkat_urgensi && <LencanaUrgensi urgensi={tiket.tingkat_urgensi} />}
          {tampilkanTinjau && tiket.perlu_ditinjau && tiket.status !== 'dibatalkan' && <LencanaPerluDitinjau />}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <LencanaStatus status={tiket.status} />
        <ChevronRight className="w-4 h-4 text-cokelat-tua/40" />
      </div>
    </button>
  );
};

export default BarisTiketKerusakan;
