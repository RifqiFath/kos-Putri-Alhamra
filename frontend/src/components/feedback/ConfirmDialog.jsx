import React, { useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import '../../styles/komponenBaru.css';

/**
 * Pop-up konfirmasi bertema Alhamra (pengganti window.confirm).
 * Dipakai lewat useKonfirmasi() dari ConfirmContext, bukan dipanggil langsung.
 *
 * Props:
 * - judul, pesan: teks utama
 * - ringkasan: [{ label, nilai }] daftar rincian singkat (opsional)
 * - nada: 'biasa' | 'sukses' | 'bahaya'
 * - tombolYa, tombolBatal: label tombol
 */
export const ConfirmDialog = ({
  judul,
  pesan,
  ringkasan = [],
  nada = 'biasa',
  tombolYa = 'Ya, lanjutkan',
  tombolBatal = 'Batal',
  onYa,
  onBatal,
}) => {
  const tombolYaRef = useRef(null);
  const tombolBatalRef = useRef(null);
  const kartuRef = useRef(null);

  // Fokus awal: pada tindakan berbahaya fokus ke "Batal" agar tidak terkonfirmasi tanpa sengaja
  useEffect(() => {
    const sebelumnya = document.activeElement;
    (nada === 'bahaya' ? tombolBatalRef : tombolYaRef).current?.focus();
    const overflowAwal = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflowAwal;
      if (sebelumnya && typeof sebelumnya.focus === 'function') sebelumnya.focus();
    };
  }, [nada]);

  // Esc = batal, Tab berputar di dalam pop-up
  useEffect(() => {
    const tanganiKunci = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onBatal();
        return;
      }
      if (e.key !== 'Tab') return;
      const bisaFokus = kartuRef.current?.querySelectorAll('button:not([disabled])');
      if (!bisaFokus || bisaFokus.length === 0) return;
      const pertama = bisaFokus[0];
      const terakhir = bisaFokus[bisaFokus.length - 1];
      if (e.shiftKey && document.activeElement === pertama) {
        e.preventDefault();
        terakhir.focus();
      } else if (!e.shiftKey && document.activeElement === terakhir) {
        e.preventDefault();
        pertama.focus();
      }
    };
    document.addEventListener('keydown', tanganiKunci, true);
    return () => document.removeEventListener('keydown', tanganiKunci, true);
  }, [onBatal]);

  const bahaya = nada === 'bahaya';
  const Ikon = bahaya ? AlertTriangle : nada === 'sukses' ? CheckCircle2 : Info;
  const warnaIkon = bahaya
    ? 'bg-terakota/15 text-terakota'
    : nada === 'sukses'
      ? 'bg-kuning-mas/25 text-marun'
      : 'bg-kuning-mas/20 text-marun';

  return (
    <div
      className="alhamra-pudar fixed inset-0 z-[60] bg-cokelat-tua/60 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onBatal();
      }}
    >
      <div
        ref={kartuRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="konfirmasi-judul"
        aria-describedby="konfirmasi-pesan"
        className="alhamra-muncul w-full max-w-md bg-permukaan rounded-2xl border border-garis shadow-2xl overflow-hidden"
      >
        <div className={`h-1.5 ${bahaya ? 'bg-terakota' : 'bg-kuning-mas'}`} />
        <div className="p-6 sm:p-7">
          <div className="flex items-start gap-4">
            <div className={`shrink-0 w-11 h-11 rounded-xl flex items-center justify-center ${warnaIkon}`}>
              <Ikon className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 id="konfirmasi-judul" className="text-base font-bold text-marun leading-snug">
                {judul}
              </h2>
              {pesan && (
                <p id="konfirmasi-pesan" className="mt-1.5 text-sm text-cokelat-tua/75 leading-relaxed">
                  {pesan}
                </p>
              )}
            </div>
          </div>

          {ringkasan.length > 0 && (
            <dl className="mt-5 rounded-xl bg-latar border border-garis divide-y divide-garis text-sm">
              {ringkasan.map((baris) => (
                <div key={baris.label} className="flex items-center justify-between gap-4 px-4 py-2.5">
                  <dt className="text-cokelat-tua/65">{baris.label}</dt>
                  <dd className="font-semibold text-cokelat-tua text-right break-words">{baris.nilai}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              ref={tombolBatalRef}
              type="button"
              onClick={onBatal}
              className="tombol-garis min-h-[44px] w-full sm:w-auto"
            >
              {tombolBatal}
            </button>
            <button
              ref={tombolYaRef}
              type="button"
              onClick={onYa}
              className={`${
                bahaya
                  ? 'inline-flex items-center justify-center font-medium rounded-xl px-5 py-3 bg-terakota text-permukaan hover:bg-terakota/90 active:scale-[0.98] transition-all duration-150 cursor-pointer'
                  : 'tombol-marun'
              } min-h-[44px] w-full sm:w-auto`}
            >
              {tombolYa}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;
