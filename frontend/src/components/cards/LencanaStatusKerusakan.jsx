import React from 'react';
import {
  Clock,
  Wrench,
  CheckCircle2,
  AlertOctagon,
  AlertTriangle,
  Info,
  Droplets,
  Zap,
  Armchair,
  Sparkles,
  XCircle,
  Ban,
} from 'lucide-react';

/**
 * Lencana Status Tiket (MENUNGGU, DIPROSES, SELESAI, DITOLAK, DIBATALKAN)
 */
export const LencanaStatus = ({ status }) => {
  const s = (status || '').toLowerCase();

  if (s === 'selesai') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
        <span>SELESAI</span>
      </span>
    );
  }

  if (s === 'ditolak') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
        <XCircle className="w-3.5 h-3.5 text-rose-600" />
        <span>DITOLAK</span>
      </span>
    );
  }

  if (s === 'dibatalkan') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-gray-100 text-gray-700 border border-gray-300">
        <Ban className="w-3.5 h-3.5 text-gray-500" />
        <span>DIBATALKAN</span>
      </span>
    );
  }

  if (s === 'diproses') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-300">
        <Wrench className="w-3.5 h-3.5 text-blue-600 animate-spin" />
        <span>DIPROSES</span>
      </span>
    );
  }

  // Default: Menunggu
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
      <Clock className="w-3.5 h-3.5 text-amber-600" />
      <span>MENUNGGU</span>
    </span>
  );
};

/**
 * Lencana Tingkat Urgensi AI (TINGGI, SEDANG, RENDAH)
 */
export const LencanaUrgensi = ({ urgensi, skor: skorMentah }) => {
  const u = (urgensi || '').toLowerCase();
  // confidence model 0-1 ditampilkan sebagai persen
  const skor = skorMentah === undefined || skorMentah === null || Number.isNaN(Number(skorMentah))
    ? undefined
    : `${Math.round(Number(skorMentah) * 100)}%`;

  if (u === 'darurat') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-extrabold bg-red-600 text-white border border-red-700">
        <AlertOctagon className="w-3.5 h-3.5" />
        <span>DARURAT</span>
        {skor !== undefined && <span className="opacity-80">({skor})</span>}
      </span>
    );
  }

  if (u === 'tinggi') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-extrabold bg-rose-100 text-rose-800 border border-rose-300">
        <AlertOctagon className="w-3.5 h-3.5 text-rose-600" />
        <span>URGENSI TINGGI</span>
        {skor !== undefined && <span className="opacity-75">({skor})</span>}
      </span>
    );
  }

  if (u === 'sedang') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
        <span>URGENSI SEDANG</span>
        {skor !== undefined && <span className="opacity-75">({skor})</span>}
      </span>
    );
  }

  // Default: Rendah
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-300">
      <Info className="w-3.5 h-3.5 text-emerald-600" />
      <span>URGENSI RENDAH</span>
      {skor !== undefined && <span className="opacity-75">({skor})</span>}
    </span>
  );
};

/**
 * Lencana Kategori AI
 */
export const LencanaKategori = ({ kategori }) => {
  const k = (kategori || '').toLowerCase();

  // AI tidak yakin (kategori 'lainnya') -> belum ada kategori, pemilik yang memilih
  if (!k) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-700 bg-gray-50 px-2 py-0.5 rounded border border-gray-200">
        <Info className="w-3.5 h-3.5 text-gray-500" />
        <span>Belum Dikategorikan</span>
      </span>
    );
  }

  if (k === 'plumbing') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-800 bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
        <Droplets className="w-3.5 h-3.5 text-sky-600" />
        <span>Plumbing / Pipa Air</span>
      </span>
    );
  }

  if (k === 'listrik') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
        <Zap className="w-3.5 h-3.5 text-amber-600" />
        <span>Kelistrikan</span>
      </span>
    );
  }

  if (k === 'kebersihan') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
        <Sparkles className="w-3.5 h-3.5 text-teal-600" />
        <span>Kebersihan Area</span>
      </span>
    );
  }

  if (k === 'lainnya') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
        <Info className="w-3.5 h-3.5 text-slate-500" />
        <span>Lain-lain</span>
      </span>
    );
  }

  // Kategori lain dari model AI (contoh: 'ac', 'atap') ditampilkan apa adanya
  if (k && k !== 'furnitur') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-cokelat-tua bg-latar px-2 py-0.5 rounded border border-garis">
        <Armchair className="w-3.5 h-3.5 text-terakota" />
        <span className="capitalize">{k.replace(/_/g, ' ')}</span>
      </span>
    );
  }

  // Default: Furnitur
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-marun bg-latar px-2 py-0.5 rounded border border-garis">
      <Armchair className="w-3.5 h-3.5 text-terakota" />
      <span>Furnitur & Fasilitas</span>
    </span>
  );
};

/**
 * Lencana "Perlu Ditinjau": tebakan AI kurang yakin atau berasal dari simulasi.
 * Hilang setelah pemilik/penjaga mengonfirmasi atau mengoreksi kategori.
 */
export const LencanaPerluDitinjau = () => (
  <span
    className="inline-flex items-center gap-1 text-xs font-bold text-orange-900 bg-orange-50 px-2 py-0.5 rounded border border-orange-300"
    title="Tebakan AI kurang yakin. Konfirmasi atau koreksi kategorinya."
  >
    <AlertTriangle className="w-3.5 h-3.5 text-orange-600" />
    <span>Perlu Ditinjau</span>
  </span>
);

export default {
  LencanaStatus,
  LencanaUrgensi,
  LencanaKategori,
  LencanaPerluDitinjau,
};
