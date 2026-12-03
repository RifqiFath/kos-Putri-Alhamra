import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, RefreshCw } from 'lucide-react';
import { ambilRiwayatKebersihan } from '../../services/kebersihanService';
import { ModalFotoKebersihan, jamWib } from './FotoKebersihan';

const PILIHAN_HARI = [7, 14, 30];

const labelTanggal = (yyyyMmDd) =>
  new Date(`${yyyyMmDd}T12:00:00+07:00`).toLocaleDateString('id-ID', {
    weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta',
  });

/**
 * Riwayat kebersihan: baris = tanggal (terbaru di atas), kolom = area.
 * Tiap sel berisi foto bukti (klik untuk perbesar) atau tanda "belum".
 */
export const RiwayatKebersihan = ({ judul = 'Riwayat Kebersihan' }) => {
  const [jumlahHari, setJumlahHari] = useState(7);
  const [data, setData] = useState(null);
  const [galat, setGalat] = useState('');
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [fotoDibuka, setFotoDibuka] = useState(null);

  const muat = useCallback(async (n) => {
    setSedangMemuat(true);
    setGalat('');
    try {
      setData(await ambilRiwayatKebersihan(n));
    } catch (e) {
      setGalat(e.message || 'Gagal memuat riwayat kebersihan.');
    } finally {
      setSedangMemuat(false);
    }
  }, []);

  useEffect(() => { muat(jumlahHari); }, [jumlahHari, muat]);

  const hariLengkap = data ? data.hari.filter((h) => h.jumlah_selesai === h.total_area).length : 0;

  return (
    <section aria-labelledby="judul-riwayat-kebersihan" className="bg-permukaan border border-garis rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1">
          <h2 id="judul-riwayat-kebersihan" className="text-lg font-bold text-marun flex items-center gap-2">
            <CalendarCheck className="w-5 h-5" /> {judul}
          </h2>
          {data && (
            <p className="text-sm text-cokelat-tua/75">
              <span className="font-semibold text-cokelat-tua">{data.persen_selesai}%</span> area dibersihkan
              dalam {data.jumlah_hari} hari terakhir ·{' '}
              <span className="font-semibold text-cokelat-tua">{hariLengkap}</span> hari semua area beres
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {PILIHAN_HARI.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setJumlahHari(n)}
              aria-pressed={jumlahHari === n}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                jumlahHari === n ? 'bg-marun text-permukaan' : 'bg-latar border border-garis text-cokelat-tua/75 hover:bg-garis/40'
              }`}
            >
              {n} hari
            </button>
          ))}
          <button
            type="button"
            onClick={() => muat(jumlahHari)}
            className="p-1.5 rounded-lg text-cokelat-tua/60 hover:text-marun cursor-pointer"
            aria-label="Muat ulang riwayat"
          >
            <RefreshCw className={`w-4 h-4 ${sedangMemuat ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {galat ? (
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{galat}</p>
      ) : !data ? (
        <div className="h-48 rounded-xl bg-latar animate-pulse" />
      ) : (
        <div className={`overflow-x-auto transition-opacity ${sedangMemuat ? 'opacity-60' : ''}`}>
          <table className="w-full min-w-[640px] text-xs border-separate border-spacing-y-1.5">
            <thead>
              <tr className="text-left text-cokelat-tua/60">
                <th className="font-semibold pb-1 pr-3 w-32">Tanggal</th>
                {data.area.map((a) => (
                  <th key={a.kode} className="font-semibold pb-1 px-1.5">{a.nama}</th>
                ))}
                <th className="font-semibold pb-1 pl-2 text-right w-16">Selesai</th>
              </tr>
            </thead>
            <tbody>
              {data.hari.map((h, i) => (
                <tr key={h.tanggal}>
                  <td className="pr-3 font-semibold text-cokelat-tua whitespace-nowrap">
                    {labelTanggal(h.tanggal)}
                    {i === 0 && <span className="block text-[10px] font-normal text-cokelat-tua/55">hari ini</span>}
                  </td>
                  {h.area.map((a) => (
                    <td key={a.kode} className="px-1.5">
                      {a.selesai ? (
                        <button
                          type="button"
                          onClick={() => a.foto && setFotoDibuka({ ...a, tanggal: h.tanggal })}
                          className="w-full flex items-center gap-2 p-1 rounded-lg bg-emerald-50 border border-emerald-200 text-left cursor-zoom-in"
                          aria-label={`${a.nama} ${labelTanggal(h.tanggal)}: bersih ${jamWib(a.dicek_pada)}`}
                        >
                          {a.foto ? (
                            <img src={a.foto} alt="" className="w-10 h-8 rounded object-cover shrink-0 bg-gray-100" loading="lazy" />
                          ) : null}
                          <span className="text-[11px] text-emerald-900 leading-tight">
                            {jamWib(a.dicek_pada).replace(' WIB', '')}
                            <span className="block text-emerald-900/60 truncate max-w-[80px]">{a.nama_petugas}</span>
                          </span>
                        </button>
                      ) : (
                        <span
                          className={`block w-full p-2 rounded-lg border text-center text-[11px] ${
                            i === 0 ? 'bg-latar border-garis text-cokelat-tua/50' : 'bg-rose-50 border-rose-200 text-rose-800'
                          }`}
                        >
                          {i === 0 ? 'belum' : 'tidak ada'}
                        </span>
                      )}
                    </td>
                  ))}
                  <td className="pl-2 text-right tabular-nums font-bold text-cokelat-tua">
                    {h.jumlah_selesai}/{h.total_area}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ModalFotoKebersihan data={fotoDibuka} onTutup={() => setFotoDibuka(null)} />
    </section>
  );
};

export default RiwayatKebersihan;
