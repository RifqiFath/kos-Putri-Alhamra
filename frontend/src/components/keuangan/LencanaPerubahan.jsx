import React from 'react';
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';

// Lencana naik/turun. `bagusKalauNaik` = true untuk pemasukan (naik itu baik),
// false untuk pengeluaran (naik itu buruk), supaya warna tidak menyesatkan.
// persen === null berarti bulan pembanding bernilai 0, jadi persentase tidak bisa dihitung.
export const LencanaPerubahan = ({ persen, bagusKalauNaik = true, keterangan = '' }) => {
  if (persen === null || persen === undefined) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-cokelat-tua/60">
        <Minus className="w-3 h-3" aria-hidden="true" /> Belum ada pembanding {keterangan}
      </span>
    );
  }
  const naik = persen > 0;
  const datar = persen === 0;
  const baik = datar ? null : naik === bagusKalauNaik;
  const warna = datar ? 'text-cokelat-tua/70 bg-latar' : baik ? 'text-emerald-800 bg-emerald-100' : 'text-rose-800 bg-rose-100';
  const Ikon = datar ? Minus : naik ? ArrowUpRight : ArrowDownRight;
  const kata = datar ? 'sama' : naik ? 'naik' : 'turun';
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cokelat-tua/70">
      <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md font-bold ${warna}`}>
        <Ikon className="w-3 h-3" aria-hidden="true" />
        <span className="sr-only">{kata} </span>
        {Math.abs(persen).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%
      </span>
      <span>{keterangan}</span>
    </span>
  );
};

export default LencanaPerubahan;
