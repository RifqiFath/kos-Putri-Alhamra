import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import {
  ambilNotifikasi, tandaiNotifikasiDibaca, tandaiSemuaNotifikasiDibaca,
} from '../services/notifikasiService';

const INTERVAL_CEK_MS = 60 * 1000; // cek notifikasi baru tiap 1 menit

// "5 menit lalu", "2 jam lalu", "3 hari lalu"
const waktuRelatif = (iso) => {
  const detik = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (detik < 60) return 'baru saja';
  if (detik < 3600) return `${Math.floor(detik / 60)} menit lalu`;
  if (detik < 86400) return `${Math.floor(detik / 3600)} jam lalu`;
  if (detik < 86400 * 7) return `${Math.floor(detik / 86400)} hari lalu`;
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
};

/**
 * Lonceng notifikasi. varian 'sidebar' = baris di sidebar desktop (panel muncul di kanan),
 * varian 'ikon' = tombol ikon di header mobile (panel muncul di bawah).
 * varian 'header' = tombol ikon di pojok kanan atas dasbor desktop (panel turun di bawah ikon).
 */
export const LoncengNotifikasi = ({ varian = 'sidebar' }) => {
  const navigate = useNavigate();
  const [buka, setBuka] = useState(false);
  const [data, setData] = useState({ notifikasi: [], jumlah_belum_dibaca: 0 });
  const [sedangMemuat, setSedangMemuat] = useState(false);
  const wadah = useRef(null);
  // Posisi panel varian sidebar (fixed, dihitung dari letak tombol) supaya tidak
  // terpotong oleh sidebar yang punya overflow-y-auto
  const [posisiPanel, setPosisiPanel] = useState(null);

  const muat = useCallback(async () => {
    setSedangMemuat(true);
    try {
      setData(await ambilNotifikasi());
    } catch {
      // diam saja: lonceng bukan fitur utama, jangan ganggu dengan toast tiap menit
    } finally {
      setSedangMemuat(false);
    }
  }, []);

  useEffect(() => {
    muat();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') muat();
    }, INTERVAL_CEK_MS);
    return () => clearInterval(timer);
  }, [muat]);

  // Tutup panel saat klik di luar atau tekan Escape
  useEffect(() => {
    if (!buka) return undefined;
    const klikLuar = (e) => { if (wadah.current && !wadah.current.contains(e.target)) setBuka(false); };
    const tombol = (e) => { if (e.key === 'Escape') setBuka(false); };
    document.addEventListener('mousedown', klikLuar);
    window.addEventListener('keydown', tombol);
    return () => {
      document.removeEventListener('mousedown', klikLuar);
      window.removeEventListener('keydown', tombol);
    };
  }, [buka]);

  const klikNotifikasi = async (n) => {
    setBuka(false);
    if (!n.is_read) {
      setData((d) => ({
        notifikasi: d.notifikasi.map((x) => (x.notifikasi_id === n.notifikasi_id ? { ...x, is_read: true } : x)),
        jumlah_belum_dibaca: Math.max(0, d.jumlah_belum_dibaca - 1),
      }));
      tandaiNotifikasiDibaca(n.notifikasi_id).catch(() => {});
    }
    if (n.tautan) navigate(n.tautan);
  };

  const bacaSemua = async () => {
    try {
      await tandaiSemuaNotifikasiDibaca();
      setData((d) => ({ notifikasi: d.notifikasi.map((x) => ({ ...x, is_read: true })), jumlah_belum_dibaca: 0 }));
    } catch {
      /* abaikan */
    }
  };

  const jumlah = data.jumlah_belum_dibaca;
  const lencana = jumlah > 0 && (
    <span className="min-w-[1.25rem] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[11px] font-bold leading-5 text-center tabular-nums">
      {jumlah > 99 ? '99+' : jumlah}
    </span>
  );

  return (
    <div ref={wadah} className="relative">
      {varian === 'sidebar' ? (
        <button
          type="button"
          onClick={() => {
            if (!buka && wadah.current) {
              const r = wadah.current.getBoundingClientRect();
              setPosisiPanel({ top: Math.max(8, r.top), left: r.right + 12 });
            }
            setBuka(!buka);
            if (!buka) muat();
          }}
          aria-expanded={buka}
          aria-label={`Notifikasi${jumlah ? `, ${jumlah} belum dibaca` : ''}`}
          className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold text-cokelat-tua/75 hover:bg-latar hover:text-marun transition-all cursor-pointer"
        >
          <Bell className="w-5 h-5 text-terakota" />
          <span className="flex-1 text-left">Notifikasi</span>
          {lencana}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => { setBuka(!buka); if (!buka) muat(); }}
          aria-expanded={buka}
          aria-label={`Notifikasi${jumlah ? `, ${jumlah} belum dibaca` : ''}`}
          className="relative p-2 rounded-lg text-cokelat-tua hover:bg-latar cursor-pointer"
        >
          <Bell className="w-6 h-6" />
          {jumlah > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold leading-[1.1rem] text-center">
              {jumlah > 9 ? '9+' : jumlah}
            </span>
          )}
        </button>
      )}

      {buka && (
        <div
          className={`z-50 bg-permukaan border border-garis rounded-2xl shadow-2xl overflow-hidden ${
            {
              sidebar: 'fixed w-96',
              header: 'absolute right-0 top-full mt-2 w-96',
            }[varian] || 'fixed left-2 right-2 top-16 sm:left-auto sm:w-96'
          }`}
          style={varian === 'sidebar' && posisiPanel ? posisiPanel : undefined}
          role="dialog"
          aria-label="Daftar notifikasi"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-garis">
            <h3 className="text-sm font-bold text-marun">Notifikasi</h3>
            {jumlah > 0 && (
              <button
                type="button"
                onClick={bacaSemua}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-terakota hover:text-marun cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Tandai semua dibaca
              </button>
            )}
          </div>
          <ul className="max-h-[60vh] overflow-y-auto divide-y divide-garis">
            {data.notifikasi.length === 0 ? (
              <li className="px-4 py-8 text-center text-xs text-cokelat-tua/60">
                {sedangMemuat ? 'Memuat...' : 'Belum ada notifikasi.'}
              </li>
            ) : (
              data.notifikasi.map((n) => (
                <li key={n.notifikasi_id}>
                  <button
                    type="button"
                    onClick={() => klikNotifikasi(n)}
                    className={`w-full text-left px-4 py-3 flex gap-3 hover:bg-latar transition-colors cursor-pointer ${
                      n.is_read ? '' : 'bg-kuning-mas/10'
                    }`}
                  >
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.is_read ? 'bg-transparent' : 'bg-rose-600'}`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 space-y-0.5">
                      <span className={`block text-xs ${n.is_read ? 'font-medium text-cokelat-tua/80' : 'font-bold text-cokelat-tua'}`}>
                        {n.judul}
                      </span>
                      {n.pesan && (
                        <span className="block text-xs text-cokelat-tua/70 leading-relaxed line-clamp-2">{n.pesan}</span>
                      )}
                      <span className="block text-[11px] text-cokelat-tua/50">{waktuRelatif(n.created_at)}</span>
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
};

export default LoncengNotifikasi;
