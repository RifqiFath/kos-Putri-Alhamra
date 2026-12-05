import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from 'recharts';
import { BarChart3, AlertTriangle, Clock } from 'lucide-react';
import { ambilRingkasanLaporan } from '../../services/kerusakanService';

// Grafik batang bertumpuk: jumlah laporan kerusakan per kategori, dipecah menurut status.
// Warna status: hijau = selesai, oranye = masih berjalan, abu tua = ditolak/dibatalkan.
// Identitas tidak hanya lewat warna: ada legenda, tooltip, dan tabel ringkas di bawah grafik.
const NAMA_KATEGORI = {
  plumbing: 'Plumbing',
  listrik: 'Listrik',
  furnitur: 'Furnitur',
  kebersihan: 'Kebersihan',
  lainnya: 'Lain-lain',
  belum: 'Belum dikategorikan',
};
const SERI = [
  { kunci: 'selesai', nama: 'Selesai', warna: '#047857' },
  { kunci: 'berjalan', nama: 'Menunggu / diproses', warna: '#d97706' },
  { kunci: 'ditutup', nama: 'Ditolak / dibatalkan', warna: '#64748b' },
];
const PERIODE = [
  { nilai: 3, label: '3 bulan' },
  { nilai: 12, label: '12 bulan' },
  { nilai: null, label: 'Semua' },
];

const hari = (n) => `${Number(n).toLocaleString('id-ID', { maximumFractionDigits: 1 })} hari`;
const tebalLegenda = (nilai) => <span style={{ color: '#4a3b39' }}>{nilai}</span>;

const KotakTooltip = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-xl border border-garis bg-permukaan px-3 py-2 shadow-md text-xs space-y-0.5">
      <p className="font-bold text-marun">{d.nama} · {d.total} laporan</p>
      {SERI.map((s) => (
        <p key={s.kunci} className="flex items-center gap-2 text-cokelat-tua">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ background: s.warna }} aria-hidden="true" />
          <span>{s.nama}: <strong>{d[s.kunci]}</strong></span>
        </p>
      ))}
      {d.rata_hari_selesai !== null && (
        <p className="text-cokelat-tua/70 pt-0.5">Rata-rata selesai {hari(d.rata_hari_selesai)}</p>
      )}
      {d.perlu_ditinjau > 0 && <p className="text-orange-700 font-semibold">{d.perlu_ditinjau} perlu ditinjau</p>}
    </div>
  );
};

export const GrafikLaporanKategori = () => {
  const [bulan, setBulan] = useState(12);
  const [data, setData] = useState(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState('');

  useEffect(() => {
    let batal = false;
    setMemuat(true);
    setGalat('');
    ambilRingkasanLaporan(bulan)
      .then((hasil) => { if (!batal) setData(hasil); })
      .catch((err) => { if (!batal) setGalat(err.message || 'Grafik gagal dimuat'); })
      .finally(() => { if (!batal) setMemuat(false); });
    return () => { batal = true; };
  }, [bulan]);

  const baris = (data?.per_kategori || []).map((k) => ({ ...k, nama: NAMA_KATEGORI[k.kategori] || k.kategori }));
  const terbanyak = baris.reduce((a, b) => (b.total > (a?.total || 0) ? b : a), null);
  const persenSelesai = data?.total ? Math.round((data.selesai / data.total) * 100) : 0;
  const labelPeriode = PERIODE.find((p) => p.nilai === bulan)?.label;

  return (
    <section className="kartu-bento p-5 space-y-4" aria-labelledby="judul-grafik-laporan">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 id="judul-grafik-laporan" className="flex items-center gap-2 text-base font-bold text-marun">
            <BarChart3 className="w-5 h-5" /> Laporan Kerusakan per Kategori
          </h2>
          <p className="text-xs text-cokelat-tua/70 mt-0.5">
            {bulan ? `${labelPeriode} terakhir` : 'Seluruh data'}, dihitung dari tanggal laporan dibuat.
          </p>
        </div>
        <div className="flex gap-1.5" role="group" aria-label="Pilih periode grafik">
          {PERIODE.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setBulan(p.nilai)}
              aria-pressed={bulan === p.nilai}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                bulan === p.nilai
                  ? 'bg-marun text-kuning-mas border-marun'
                  : 'bg-permukaan text-cokelat-tua border-garis hover:border-marun/40'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {memuat ? (
        <div className="h-72 rounded-xl bg-latar animate-pulse" />
      ) : galat ? (
        <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">{galat}</p>
      ) : !data?.total ? (
        <div className="h-48 flex items-center justify-center text-xs text-cokelat-tua/60">
          Belum ada laporan pada periode ini.
        </div>
      ) : (
        <>
          {/* Angka ringkas */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl bg-latar px-3 py-2">
              <p className="text-cokelat-tua/70">Total laporan</p>
              <p className="text-lg font-extrabold text-marun">{data.total}</p>
            </div>
            <div className="rounded-xl bg-latar px-3 py-2">
              <p className="text-cokelat-tua/70">Selesai</p>
              <p className="text-lg font-extrabold text-emerald-800">{persenSelesai}%</p>
            </div>
            <div className="rounded-xl bg-latar px-3 py-2">
              <p className="text-cokelat-tua/70">Paling sering</p>
              <p className="text-sm font-extrabold text-marun truncate pt-1">{terbanyak?.nama || '-'}</p>
            </div>
            <div className="rounded-xl bg-latar px-3 py-2">
              <p className="text-cokelat-tua/70 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> Perlu ditinjau
              </p>
              <p className="text-lg font-extrabold text-orange-700">{data.perlu_ditinjau}</p>
            </div>
          </div>

          <div
            role="img"
            aria-label={`Grafik batang laporan per kategori: ${baris.map((b) => `${b.nama} ${b.total}`).join(', ')}.`}
            style={{ width: '100%', height: 280 }}
          >
            <ResponsiveContainer>
              <BarChart data={baris} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} barCategoryGap="28%">
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E6" vertical={false} />
                <XAxis dataKey="nama" tick={{ fontSize: 11 }} interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={36} />
                <Tooltip content={<KotakTooltip />} cursor={{ fill: 'rgba(104,45,43,0.06)' }} />
                <Legend wrapperStyle={{ fontSize: 12 }} formatter={tebalLegenda} />
                {SERI.map((s, i) => (
                  <Bar
                    key={s.kunci}
                    dataKey={s.kunci}
                    name={s.nama}
                    stackId="status"
                    fill={s.warna}
                    stroke="#ffffff"
                    strokeWidth={1}
                    radius={i === SERI.length - 1 ? [4, 4, 0, 0] : 0}
                    maxBarSize={56}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Tabel ringkas: angka yang sama dalam bentuk teks */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-cokelat-tua/70 border-b border-garis">
                  <th className="py-1.5 pr-3 font-semibold">Kategori</th>
                  <th className="py-1.5 px-2 font-semibold text-right">Total</th>
                  <th className="py-1.5 px-2 font-semibold text-right">Selesai</th>
                  <th className="py-1.5 px-2 font-semibold text-right">Berjalan</th>
                  <th className="py-1.5 px-2 font-semibold text-right">
                    <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> Rata-rata selesai</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {baris.map((b) => (
                  <tr key={b.kategori} className="border-b border-garis/60 last:border-0 text-cokelat-tua">
                    <td className="py-1.5 pr-3 font-semibold">{b.nama}</td>
                    <td className="py-1.5 px-2 text-right">{b.total}</td>
                    <td className="py-1.5 px-2 text-right">{b.selesai}</td>
                    <td className="py-1.5 px-2 text-right">{b.berjalan}</td>
                    <td className="py-1.5 px-2 text-right">
                      {b.rata_hari_selesai === null ? '-' : hari(b.rata_hari_selesai)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};

export default GrafikLaporanKategori;
