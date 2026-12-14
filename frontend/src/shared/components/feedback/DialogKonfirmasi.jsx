import React, { useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';

/**
 * Dialog konfirmasi seragam (pengganti window.confirm) dengan gaya yang sama
 * seperti dialog "Keluar dari akun". nada 'sukses' untuk aksi positif (hijau),
 * 'bahaya' untuk aksi yang merusak atau mengulang data (merah).
 */
export const DialogKonfirmasi = ({
  buka,
  judul,
  pesan,
  labelYa = 'Ya, Lanjutkan',
  labelBatal = 'Batal',
  nada = 'sukses',
  sedangProses = false,
  onYa,
  onBatal,
}) => {
  const tombolBatalRef = useRef(null);

  useEffect(() => {
    if (!buka) return undefined;
    tombolBatalRef.current?.focus();
    const tombol = (e) => { if (e.key === 'Escape' && !sedangProses) onBatal(); };
    window.addEventListener('keydown', tombol);
    return () => window.removeEventListener('keydown', tombol);
  }, [buka, sedangProses, onBatal]);

  if (!buka) return null;

  const hijau = nada === 'sukses';
  const Ikon = hijau ? CheckCircle2 : AlertTriangle;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => { if (!sedangProses) onBatal(); }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="judul-dialog-konfirmasi"
        aria-describedby="isi-dialog-konfirmasi"
        className="w-full max-w-sm bg-permukaan rounded-2xl border border-garis shadow-2xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
              hijau ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'
            }`}
          >
            <Ikon className={`w-5 h-5 ${hijau ? 'text-emerald-700' : 'text-rose-700'}`} />
          </div>
          <div className="space-y-1">
            <h3 id="judul-dialog-konfirmasi" className="text-base font-bold text-marun">
              {judul}
            </h3>
            <p id="isi-dialog-konfirmasi" className="text-sm text-cokelat-tua/75">
              {pesan}
            </p>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            ref={tombolBatalRef}
            disabled={sedangProses}
            onClick={onBatal}
            className="px-4 py-2 rounded-xl border border-garis text-sm font-semibold text-cokelat-tua hover:bg-latar focus:outline-none focus:ring-2 focus:ring-marun/30 disabled:opacity-50 cursor-pointer"
          >
            {labelBatal}
          </button>
          <button
            type="button"
            disabled={sedangProses}
            onClick={onYa}
            className={`px-4 py-2 rounded-xl text-sm font-semibold text-white focus:outline-none focus:ring-2 disabled:opacity-60 cursor-pointer ${
              hijau
                ? 'bg-emerald-700 hover:bg-emerald-800 focus:ring-emerald-400'
                : 'bg-rose-700 hover:bg-rose-800 focus:ring-rose-400'
            }`}
          >
            {sedangProses ? 'Memproses...' : labelYa}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DialogKonfirmasi;
