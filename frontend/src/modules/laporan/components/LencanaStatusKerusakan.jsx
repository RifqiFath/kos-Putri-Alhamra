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
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
        <span className="w-2 h-2 rounded-full bg-emerald-600" />
        <span>Selesai</span>
      </span>
    );
  }

  if (s === 'ditolak') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700">
        <span className="w-2 h-2 rounded-full bg-rose-600" />
        <span>Ditolak</span>
      </span>
    );
  }

  if (s === 'dibatalkan') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-cokelat-tua/60">
        <span className="w-2 h-2 rounded-full bg-cokelat-tua/40" />
        <span>Dibatalkan</span>
      </span>
    );
  }

  if (s === 'diproses') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-marun">
        <span className="w-2 h-2 rounded-full bg-marun" />
        <span>Diproses</span>
      </span>
    );
  }

  // Default: Menunggu
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700">
      <span className="w-2 h-2 rounded-full bg-amber-500" />
      <span>Menunggu</span>
    </span>
  );
};

/**
 * Lencana Tingkat Urgensi AI (TINGGI, SEDANG, RENDAH)
 */
export const LencanaUrgensi = ({ urgensi, skor: skorMentah }) => {
  const u = (urgensi || '').toLowerCase();
  const skor =
    skorMentah === undefined || skorMentah === null || Number.isNaN(Number(skorMentah))
      ? undefined
      : `${Math.round(Number(skorMentah) * 100)}%`;

  if (u === 'darurat') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700">
        <AlertOctagon className="w-3.5 h-3.5" />
        <span>Darurat</span>
        {skor !== undefined && <span className="opacity-70">({skor})</span>}
      </span>
    );
  }

  if (u === 'tinggi') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-terakota">
        <span>Urgensi Tinggi</span>
        {skor !== undefined && <span className="opacity-70">({skor})</span>}
      </span>
    );
  }

  if (u === 'sedang') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
        <span>Urgensi Sedang</span>
        {skor !== undefined && <span className="opacity-70">({skor})</span>}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-cokelat-tua/70">
      <span>Urgensi Rendah</span>
      {skor !== undefined && <span className="opacity-70">({skor})</span>}
    </span>
  );
};

/**
 * Lencana Kategori AI
 */
export const LencanaKategori = ({ kategori }) => {
  const k = (kategori || '').toLowerCase();
  const labelMap = {
    plumbing: 'Plumbing / Pipa Air',
    listrik: 'Kelistrikan',
    kebersihan: 'Kebersihan Area',
    lainnya: 'Lain-lain',
    furnitur: 'Furnitur & Fasilitas',
  };
  const label = !k
    ? 'Belum Dikategorikan'
    : labelMap[k] || k.replace(/_/g, ' ');

  return (
    <span className="inline-flex items-center text-xs font-semibold text-cokelat-tua/80 bg-latar px-2.5 py-0.5 rounded-full border border-garis capitalize">
      {label}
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
