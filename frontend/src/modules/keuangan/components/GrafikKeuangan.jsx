import React from 'react';
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from 'recharts';
import formatMataUang from '../../../shared/utils/formatMataUang';

// Warna dipilih agar terbedakan juga oleh penderita buta warna: hijau tua vs merah marun, dan
// kategori memakai warna berbeda terang-gelapnya. Semua grafik punya legenda dan tooltip.
const WARNA = { pemasukan: '#047857', pengeluaran: '#be123c' };
export const KATEGORI = [
  { kunci: 'gaji_staff', nama: 'Gaji staf', warna: '#682D2B' },
  { kunci: 'listrik_air', nama: 'Listrik & air', warna: '#E3BD67' },
  { kunci: 'kebersihan', nama: 'Kebersihan', warna: '#0f766e' },
  { kunci: 'perbaikan', nama: 'Perbaikan', warna: '#A85A52' },
  { kunci: 'lain_lain', nama: 'Lain-lain', warna: '#94a3b8' },
];

// 1.250.000 -> "1,3jt" supaya sumbu tidak sesak
const ringkasJuta = (n) => {
  const a = Math.abs(Number(n) || 0);
  if (a >= 1e6) return `${(n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })}jt`;
  if (a >= 1e3) return `${Math.round(n / 1e3)}rb`;
  return String(n);
};

// Teks legenda memakai warna gelap (bukan warna seri) agar kuning/abu tetap terbaca
const tebalLegenda = (nilai) => <span style={{ color: '#4a3b39' }}>{nilai}</span>;

const KotakTooltip = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-garis bg-permukaan px-3 py-2 shadow-md text-xs">
      <p className="font-bold text-marun mb-1">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-cokelat-tua">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ background: p.color }} aria-hidden="true" />
          <span>{p.name}: <strong>{formatMataUang(p.value)}</strong></span>
        </p>
      ))}
    </div>
  );
};

const Kosong = () => (
  <div className="h-64 flex items-center justify-center text-xs text-cokelat-tua/60">Belum ada data untuk ditampilkan.</div>
);

// Garis: pemasukan vs pengeluaran per bulan, untuk melihat tren naik/turun
export const GrafikTren = ({ bulan = [], tinggi = 280 }) => {
  if (!bulan.length || bulan.every((b) => b.pemasukan === 0 && b.pengeluaran === 0)) return <Kosong />;
  const ringkasan = `Grafik garis pemasukan dan pengeluaran ${bulan.length} bulan terakhir, dari ${bulan[0].label} sampai ${bulan[bulan.length - 1].label}.`;
  return (
    <div role="img" aria-label={ringkasan} style={{ width: '100%', height: tinggi }}>
      <ResponsiveContainer>
        <LineChart data={bulan} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E6" />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
          <YAxis tickFormatter={ringkasJuta} tick={{ fontSize: 11 }} width={48} />
          <Tooltip content={<KotakTooltip />} />
          <Legend wrapperStyle={{ fontSize: 12 }} formatter={tebalLegenda} />
          <Line type="monotone" dataKey="pemasukan" name="Pemasukan" stroke={WARNA.pemasukan} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
          <Line type="monotone" dataKey="pengeluaran" name="Pengeluaran" stroke={WARNA.pengeluaran} strokeWidth={2.5} strokeDasharray="6 3" dot={{ r: 3 }} activeDot={{ r: 5 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

// Batang bertumpuk: komposisi pengeluaran per kategori tiap bulan
export const GrafikKategori = ({ bulan = [], tinggi = 280 }) => {
  if (!bulan.length || bulan.every((b) => b.pengeluaran === 0)) return <Kosong />;
  const data = bulan.map((b) => ({ label: b.label, ...b.per_kategori }));
  return (
    <div role="img" aria-label={`Grafik batang pengeluaran per kategori ${bulan.length} bulan terakhir.`} style={{ width: '100%', height: tinggi }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E6" />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
          <YAxis tickFormatter={ringkasJuta} tick={{ fontSize: 11 }} width={48} />
          <Tooltip content={<KotakTooltip />} />
          <Legend wrapperStyle={{ fontSize: 12 }} formatter={tebalLegenda} />
          {KATEGORI.map((k) => (
            <Bar key={k.kunci} dataKey={k.kunci} name={k.nama} stackId="pengeluaran" fill={k.warna} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
