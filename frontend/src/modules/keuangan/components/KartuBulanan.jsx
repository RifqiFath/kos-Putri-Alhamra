import React from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import formatMataUang from '../../../shared/utils/formatMataUang';
import LencanaPerubahan from './LencanaPerubahan';

// Empat kartu: pemasukan/pengeluaran BULAN INI (dengan pembanding bulan lalu) dan KESELURUHAN sejak data pertama.
// Bulan ini belum penuh, jadi pembandingnya bulan lalu sampai tanggal yang sama (lihat backend: perubahan_sebanding).
const namaBulan = (label) => label || '';
const tglSingkat = (iso) => (iso ? `${Number(String(iso).slice(8, 10))}` : '');

export const KartuBulanan = ({ ringkasan }) => {
  const ini = ringkasan.bulan_ini;
  const lalu = ringkasan.bulan_lalu;
  const seb = ringkasan.bulan_lalu_sebanding;
  if (!ini || !lalu || !seb) return null; // backend lama tanpa data bulanan
  const ket = `vs 1–${tglSingkat(seb.sampai_tanggal)} ${namaBulan(lalu.label)}`;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
      <div className="kartu-bento p-5 space-y-2 border-emerald-200">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">Pemasukan Bulan Ini</span>
          <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center"><ArrowUpRight className="w-4 h-4" /></div>
        </div>
        <p className="text-2xl font-extrabold text-emerald-800">{formatMataUang(ini.pemasukan)}</p>
        <LencanaPerubahan persen={ringkasan.perubahan_sebanding.pemasukan_persen} bagusKalauNaik keterangan={ket} />
        <p className="text-[11px] text-cokelat-tua/60">{ini.label} (s.d. tgl {ringkasan.hari_ke}) · {namaBulan(lalu.label)} penuh: {formatMataUang(lalu.pemasukan)}</p>
      </div>

      <div className="kartu-bento p-5 space-y-2 border-emerald-200 bg-emerald-50/40">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">Pemasukan Keseluruhan</span>
          <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center"><ArrowUpRight className="w-4 h-4" /></div>
        </div>
        <p className="text-2xl font-extrabold text-emerald-800">{formatMataUang(ringkasan.total_pemasukan)}</p>
        <p className="text-[11px] text-cokelat-tua/60">Seluruh pembayaran diterima sejak data pertama</p>
      </div>

      <div className="kartu-bento p-5 space-y-2 border-rose-200">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-rose-800">Pengeluaran Bulan Ini</span>
          <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center"><ArrowDownRight className="w-4 h-4" /></div>
        </div>
        <p className="text-2xl font-extrabold text-rose-800">{formatMataUang(ini.pengeluaran)}</p>
        <LencanaPerubahan persen={ringkasan.perubahan_sebanding.pengeluaran_persen} bagusKalauNaik={false} keterangan={ket} />
        <p className="text-[11px] text-cokelat-tua/60">{ini.label} (s.d. tgl {ringkasan.hari_ke}) · {namaBulan(lalu.label)} penuh: {formatMataUang(lalu.pengeluaran)}</p>
      </div>

      <div className="kartu-bento p-5 space-y-2 border-rose-200 bg-rose-50/40">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-rose-800">Pengeluaran Keseluruhan</span>
          <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center"><ArrowDownRight className="w-4 h-4" /></div>
        </div>
        <p className="text-2xl font-extrabold text-rose-800">{formatMataUang(ringkasan.total_pengeluaran)}</p>
        <p className="text-[11px] text-cokelat-tua/60">Tidak termasuk pengeluaran yang dibatalkan</p>
      </div>
    </div>
  );
};

export default KartuBulanan;
