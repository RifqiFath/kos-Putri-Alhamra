import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import ConfirmDialog from '../components/feedback/ConfirmDialog';

const ConfirmContext = createContext(null);

/**
 * Pengganti window.confirm. Pemakaian di komponen:
 *
 *   const konfirmasi = useKonfirmasi();
 *   const yakin = await konfirmasi({
 *     judul: 'Setujui pembayaran?',
 *     pesan: 'Tagihan akan menjadi lunas.',
 *     ringkasan: [{ label: 'Kamar', nilai: '01' }],
 *     tombolYa: 'Ya, setujui',
 *     nada: 'biasa', // 'biasa' | 'sukses' | 'bahaya'
 *   });
 *   if (!yakin) return;
 */
export const ConfirmProvider = ({ children }) => {
  const [opsi, setOpsi] = useState(null);
  const penyelesaiRef = useRef(null);

  const selesaikan = useCallback((hasil) => {
    const penyelesai = penyelesaiRef.current;
    penyelesaiRef.current = null;
    setOpsi(null);
    if (penyelesai) penyelesai(hasil);
  }, []);

  const konfirmasi = useCallback((pengaturan) => {
    return new Promise((resolve) => {
      // Kalau masih ada pop-up lain yang terbuka, anggap dibatalkan
      if (penyelesaiRef.current) penyelesaiRef.current(false);
      penyelesaiRef.current = resolve;
      setOpsi(pengaturan || {});
    });
  }, []);

  // Provider ikut dilepas (misalnya pindah halaman): jangan biarkan promise menggantung
  useEffect(() => {
    return () => {
      if (penyelesaiRef.current) penyelesaiRef.current(false);
    };
  }, []);

  const onYa = useCallback(() => selesaikan(true), [selesaikan]);
  const onBatal = useCallback(() => selesaikan(false), [selesaikan]);

  return (
    <ConfirmContext.Provider value={konfirmasi}>
      {children}
      {opsi && <ConfirmDialog {...opsi} onYa={onYa} onBatal={onBatal} />}
    </ConfirmContext.Provider>
  );
};

export const useKonfirmasi = () => {
  const konteks = useContext(ConfirmContext);
  if (!konteks) {
    throw new Error('useKonfirmasi harus digunakan di dalam ConfirmProvider');
  }
  return konteks;
};

export default ConfirmContext;
