import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, RefreshCw, CheckCircle2, Clock, ArrowRight } from 'lucide-react';
import { ambilChecklistHariIni } from '../../services/kebersihanService';
import { ModalFotoKebersihan, jamWib } from './FotoKebersihan';

/**
 * Ringkasan kebersihan hari ini (hanya lihat) untuk pemilik & penjaga.
 * Petugas kebersihan yang mengisi lewat halaman Checklist Hari Ini.
 */
export const RingkasanKebersihanHariIni = ({ tautanRiwayat = null, judul = 'Kebersihan Hari Ini' }) => {
  const [data, setData] = useState(null);
  const [galat, setGalat] = useState('');
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [fotoDibuka, setFotoDibuka] = useState(null);

  const muat = useCallback(async () => {
    setSedangMemuat(true);
    setGalat('');
    try {
      setData(await ambilChecklistHariIni());
    } catch (e) {
      setGalat(e.message || 'Gagal memuat data kebersihan.');
    } finally {
      setSedangMemuat(false);
    }
  }, []);

  useEffect(() => { muat(); }, [muat]);

  const persen = data ? Math.round((data.jumlah_selesai / data.total_area) * 100) : 0;

  return (
    <section aria-labelledby="judul-kebersihan-hari-ini" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-marun" />
          <h2 id="judul-kebersihan-hari-ini" className="text-lg font-bold text-marun">{judul}</h2>
        </div>
        <div className="flex items-center gap-3 text-xs">
          {data && (
            <span className="font-semibold text-cokelat-tua/75">
              {data.jumlah_selesai} dari {data.total_area} area sudah dibersihkan
            </span>
          )}
          <button
            type="button"
            onClick={muat}
            className="p-1.5 rounded-lg text-cokelat-tua/60 hover:text-marun cursor-pointer"
            aria-label="Muat ulang data kebersihan"
          >
            <RefreshCw className={`w-4 h-4 ${sedangMemuat ? 'animate-spin' : ''}`} />
          </button>
          {tautanRiwayat && (
            <Link to={tautanRiwayat} className="inline-flex items-center gap-1 font-bold text-marun hover:underline">
              Riwayat <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      {data && (
        <div className="h-2 rounded-full bg-latar border border-garis overflow-hidden" aria-hidden="true">
          <div className="h-full bg-emerald-600 transition-all" style={{ width: `${persen}%` }} />
        </div>
      )}

      {galat ? (
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{galat}</p>
      ) : !data ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-40 rounded-2xl bg-latar animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {data.area.map((a) => (
            <div
              key={a.kode}
              className={`rounded-2xl border overflow-hidden ${a.selesai ? 'border-emerald-200 bg-emerald-50/40' : 'border-garis bg-permukaan'}`}
            >
              {a.foto ? (
                <button
                  type="button"
                  onClick={() => setFotoDibuka({ ...a, tanggal: data.tanggal })}
                  className="block w-full aspect-video bg-gray-100 cursor-zoom-in"
                  aria-label={`Lihat foto ${a.nama}`}
                >
                  <img src={a.foto} alt={`Bukti kebersihan ${a.nama}`} className="w-full h-full object-cover" loading="lazy" />
                </button>
              ) : (
                <div className="aspect-video bg-latar flex items-center justify-center text-[11px] text-cokelat-tua/45">
                  Belum ada foto
                </div>
              )}
              <div className="p-3 space-y-1">
                <p className="text-xs font-bold text-cokelat-tua leading-snug">{a.nama}</p>
                {a.selesai ? (
                  <p className="flex items-center gap-1 text-[11px] text-emerald-800">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    {jamWib(a.dicek_pada)}{a.nama_petugas ? ` · ${a.nama_petugas}` : ''}
                  </p>
                ) : (
                  <p className="flex items-center gap-1 text-[11px] text-amber-800">
                    <Clock className="w-3.5 h-3.5 shrink-0" /> Belum dibersihkan
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ModalFotoKebersihan data={fotoDibuka} onTutup={() => setFotoDibuka(null)} />
    </section>
  );
};

export default RingkasanKebersihanHariIni;
