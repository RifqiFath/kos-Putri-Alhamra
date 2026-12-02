import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, X, MessageCircle } from 'lucide-react';
import api from '../../services/api';

const NOMOR_WHATSAPP = '6281371958826';
const PESAN_WHATSAPP =
  'Halo Pak Yusuf, saya tertarik dengan informasi kamar di Kos Putri Alhamra. Apakah masih ada kamar yang tersedia untuk disurvei?';
const TAUTAN_WHATSAPP = `https://wa.me/${NOMOR_WHATSAPP}?text=${encodeURIComponent(PESAN_WHATSAPP)}`;

const SAPAAN =
  'Halo, aku asisten virtual Kos Putri Alhamra. Kamu bisa tanya soal harga, fasilitas, lokasi, atau peraturan kos.';

const SARAN_PERTANYAAN = [
  'Berapa harga sewa?',
  'Fasilitas apa saja?',
  'Di mana lokasinya?',
  'Apa saja peraturannya?',
];

export const JendelaChatbot = ({ onTutup }) => {
  const [daftarPesan, setDaftarPesan] = useState([{ id: 1, dari: 'bot', teks: SAPAAN }]);
  const [isian, setIsian] = useState('');
  const [sedangMengetik, setSedangMengetik] = useState(false);
  const akhirPesanRef = useRef(null);
  const isianRef = useRef(null);
  const penghitungIdRef = useRef(2);

  // Fokus ke kolom ketik saat dibuka, tutup dengan tombol Escape.
  useEffect(() => {
    isianRef.current?.focus();
    const tanganiTombol = (kejadian) => {
      if (kejadian.key === 'Escape') onTutup();
    };
    window.addEventListener('keydown', tanganiTombol);
    return () => window.removeEventListener('keydown', tanganiTombol);
  }, [onTutup]);

  useEffect(() => {
    akhirPesanRef.current?.scrollIntoView({ block: 'end' });
  }, [daftarPesan, sedangMengetik]);

  const kirimPertanyaan = async (teks) => {
    const bersih = teks.trim();
    if (!bersih || sedangMengetik) return;

    setDaftarPesan((lama) => [...lama, { id: penghitungIdRef.current++, dari: 'pengguna', teks: bersih }]);
    setIsian('');
    setSedangMengetik(true);

    try {
      const riwayat = daftarPesan
        .filter((p) => p.id !== 1)
        .map((p) => ({ peran: p.dari === 'pengguna' ? 'pengguna' : 'asisten', teks: p.teks }));

      const hasil = await api.post('/chat', { pesan: bersih, riwayat });

      const teksBalasan = hasil.ditolak
        ? 'Maaf, aku hanya bisa menjawab seputar kos. Tanya info kos ya!'
        : hasil.jawaban || 'Maaf, aku belum punya jawaban untuk itu.';

      setDaftarPesan((lama) => [
        ...lama,
        { id: penghitungIdRef.current++, dari: 'bot', teks: teksBalasan },
      ]);
    } catch (err) {
      console.error('Gagal memanggil layanan AI:', err);
      setDaftarPesan((lama) => [
        ...lama,
        {
          id: penghitungIdRef.current++,
          dari: 'bot',
          teks: 'Maaf, layanan AI sedang bermasalah. Coba tanya Pak Yusuf via WhatsApp di bawah.',
        },
      ]);
    } finally {
      setSedangMengetik(false);
    }
  };

  const tanganiKirim = (kejadian) => {
    kejadian.preventDefault();
    kirimPertanyaan(isian);
  };

  return (
    <section
      role="dialog"
      aria-label="Chatbot Asisten Kos Putri Alhamra"
      className="fixed bottom-24 right-4 sm:right-6 z-40 w-[calc(100vw-2rem)] sm:w-96 max-h-[70vh] flex flex-col bg-permukaan border border-garis rounded-3xl shadow-2xl overflow-hidden"
    >
      <header className="flex items-center justify-between gap-3 px-5 py-4 bg-marun text-permukaan">
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center w-10 h-10 rounded-full bg-permukaan/10">
            <Bot className="w-5 h-5 text-kuning-mas" />
          </span>
          <div>
            <p className="text-sm font-bold leading-tight">Asisten Alhamra</p>
            <p className="text-xs text-permukaan/80">Tanya info kos, aku bantu jawab</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onTutup}
          aria-label="Tutup chatbot"
          className="p-2.5 rounded-xl hover:bg-permukaan/10 focus:outline-none focus:ring-2 focus:ring-kuning-mas transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      <div
        role="log"
        aria-live="polite"
        className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-latar"
      >
        {daftarPesan.map((pesan) => (
          <div key={pesan.id} className={`flex ${pesan.dari === 'pengguna' ? 'justify-end' : 'justify-start'}`}>
            <p
              className={`max-w-[85%] px-4 py-2.5 text-sm leading-relaxed ${
                pesan.dari === 'pengguna'
                  ? 'bg-marun text-permukaan rounded-2xl rounded-br-md'
                  : 'bg-permukaan text-cokelat-tua border border-garis rounded-2xl rounded-bl-md'
              }`}
            >
              {pesan.teks}
            </p>
          </div>
        ))}

        {sedangMengetik && (
          <div className="flex justify-start" aria-label="Asisten sedang mengetik">
            <span className="flex items-center gap-1.5 px-4 py-3 bg-permukaan border border-garis rounded-2xl rounded-bl-md">
              <span className="w-1.5 h-1.5 rounded-full bg-terakota animate-pulse" />
              <span className="w-1.5 h-1.5 rounded-full bg-terakota animate-pulse" />
              <span className="w-1.5 h-1.5 rounded-full bg-terakota animate-pulse" />
            </span>
          </div>
        )}
        <div ref={akhirPesanRef} />
      </div>

      <div className="flex flex-wrap gap-2 px-4 pt-3 bg-permukaan border-t border-garis">
        {SARAN_PERTANYAAN.map((saran) => (
          <button
            key={saran}
            type="button"
            onClick={() => kirimPertanyaan(saran)}
            disabled={sedangMengetik}
            className="min-h-[44px] px-3.5 rounded-full border border-garis bg-latar text-xs font-semibold text-marun hover:border-marun/30 hover:bg-permukaan disabled:opacity-50 disabled:pointer-events-none focus:outline-none focus:ring-2 focus:ring-kuning-mas transition-colors"
          >
            {saran}
          </button>
        ))}
      </div>

      <div className="px-4 pt-3 pb-4 space-y-3 bg-permukaan">
        <form onSubmit={tanganiKirim} className="flex items-center gap-2">
          <input
            ref={isianRef}
            type="text"
            value={isian}
            onChange={(kejadian) => setIsian(kejadian.target.value)}
            maxLength={200}
            placeholder="Tulis pertanyaanmu..."
            aria-label="Tulis pertanyaan untuk asisten"
            className="flex-1 min-h-[48px] px-4 rounded-xl border border-garis bg-latar text-sm text-cokelat-tua placeholder:text-cokelat-tua/50 focus:outline-none focus:ring-2 focus:ring-kuning-mas"
          />
          <button
            type="submit"
            disabled={!isian.trim() || sedangMengetik}
            aria-label="Kirim pertanyaan"
            className="flex items-center justify-center w-12 h-12 rounded-xl bg-marun hover:bg-marun/90 disabled:opacity-50 disabled:pointer-events-none focus:outline-none focus:ring-2 focus:ring-kuning-mas transition-colors"
          >
            <Send className="w-5 h-5 text-kuning-mas" />
          </button>
        </form>

        <a
          href={TAUTAN_WHATSAPP}
          target="_blank"
          rel="noopener noreferrer"
          className="tombol-garis w-full gap-2 text-sm font-semibold min-h-[48px]"
        >
          <MessageCircle className="w-4 h-4 text-terakota" />
          <span>Hubungi Pemilik via WhatsApp</span>
        </a>

        <p className="text-xs text-cokelat-tua/60 leading-snug">
          Jawaban otomatis dari informasi di website ini. Untuk kepastian, hubungi pemilik.
        </p>
      </div>
    </section>
  );
};

export default JendelaChatbot;
