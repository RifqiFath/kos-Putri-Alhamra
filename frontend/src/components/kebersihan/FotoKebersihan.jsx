import React, { useEffect } from 'react';
import { X } from 'lucide-react';

const jam = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) : '';

export const tanggalPanjang = (yyyyMmDd) =>
  new Date(`${yyyyMmDd}T12:00:00+07:00`).toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta',
  });

export const jamWib = (iso) => (iso ? `${jam(iso)} WIB` : '');

/** Modal foto bukti kebersihan berukuran besar + keterangan */
export const ModalFotoKebersihan = ({ data, onTutup }) => {
  useEffect(() => {
    if (!data) return undefined;
    const tombol = (e) => { if (e.key === 'Escape') onTutup(); };
    window.addEventListener('keydown', tombol);
    return () => window.removeEventListener('keydown', tombol);
  }, [data, onTutup]);

  if (!data) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Foto ${data.nama}`}
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm"
      onClick={onTutup}
    >
      <div className="relative max-w-3xl w-full bg-permukaan rounded-2xl overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={onTutup}
          className="absolute top-3 right-3 z-10 p-2 rounded-full bg-black/60 text-white hover:bg-black cursor-pointer"
          aria-label="Tutup foto"
        >
          <X className="w-5 h-5" />
        </button>
        <img src={data.foto} alt={`Bukti kebersihan ${data.nama}`} className="w-full max-h-[70vh] object-contain bg-black" />
        <div className="p-4 space-y-1 text-sm">
          <p className="font-bold text-marun">{data.nama}</p>
          <p className="text-xs text-cokelat-tua/70">
            {data.tanggal ? `${tanggalPanjang(data.tanggal)} · ` : ''}
            {jamWib(data.dicek_pada)}
            {data.nama_petugas ? ` · ${data.nama_petugas}` : ''}
          </p>
          {data.catatan && <p className="text-xs text-cokelat-tua/85">Catatan: {data.catatan}</p>}
        </div>
      </div>
    </div>
  );
};

export default ModalFotoKebersihan;
