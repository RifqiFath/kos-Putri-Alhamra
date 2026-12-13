import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, X, MessageCircle, RotateCcw } from 'lucide-react';
import api from '../../../shared/services/api';

const NOMOR_WHATSAPP = '6281371958826';
const PESAN_WHATSAPP =
  'Halo Pak Yusuf, saya tertarik dengan informasi kamar di Kos Putri Alhamra. Apakah masih ada kamar yang tersedia untuk disurvei?';
const TAUTAN_WHATSAPP = `https://wa.me/${NOMOR_WHATSAPP}?text=${encodeURIComponent(PESAN_WHATSAPP)}`;

const SAPAAN =
  'Halo, aku asisten virtual Kos Putri Alhamra. Kamu bisa tanya soal harga, fasilitas, lokasi, atau peraturan kos.';

const JAWABAN_CADANGAN =
  'Maaf, aku belum punya jawaban untuk itu. Kamu bisa tanya langsung ke Pak Yusuf lewat tombol WhatsApp di bawah.';

const SARAN_PERTANYAAN = [
  'Berapa harga sewa?',
  'Fasilitas apa saja?',
  'Di mana lokasinya?',
  'Apa saja peraturannya?',
];

// Jawaban utama datang dari asisten AI (POST /api/v1/chat -> chatbot RAG tim AI).
// Basis pengetahuan di bawah hanya CADANGAN kalau layanan AI sedang tidak bisa dihubungi.
const BASIS_PENGETAHUAN = [
  {
    kunci: ['harga', 'sewa', 'tarif', 'biaya', 'bayar', 'pembayaran', 'transfer', 'diskon', 'ac'],
    jawab:
      'Tarif sewa kamar Kos Putri Alhamra: Non-AC Sendiri Rp800.000/bln, Non-AC Berdua Rp1.100.000/bln, AC Sendiri Rp1.300.000/bln (request tambah AC, syarat bayar per 2 bulan), dan AC Berdua Rp1.500.000/bln. Sudah termasuk air bersih; listrik memakai token PLN sendiri. Pembayaran via transfer dengan jatuh tempo tanggal masuk dikurangi 1 hari, serta tersedia diskon untuk pembayaran 2, 3, atau 6 bulan sekaligus.',
  },
  {
    kunci: ['fasilitas', 'wifi', 'kamar mandi', 'kasur', 'lemari', 'dapur', 'parkir', 'cctv', 'lantai'],
    jawab:
      'Setiap kamar punya kamar mandi dalam, kasur, bantal, dan lemari. Ada juga lantai granit, WiFi gratis, CCTV 24 jam dengan penjaga siaga, dapur bersama, ruang TV, dan parkiran motor beratap untuk sekitar 10 motor.',
  },
  {
    kunci: ['lokasi', 'alamat', 'dimana', 'di mana', 'jarak', 'unri', 'maps', 'letak'],
    jawab: 'Kos ada di Jl. Buraq, Binawidya, Pekanbaru, sekitar 5 menit berkendara ke UNRI.',
  },
  {
    kunci: ['peraturan', 'aturan', 'ketentuan', 'larangan'],
    jawab:
      'Gerbang dikunci pukul 22.00 WIB (22.30 WIB pada malam Minggu). Tamu boleh berkunjung di ruang tamu, dan tamu menginap dibatasi 2 kali dalam sebulan. Barang elektronik tambahan boleh dibawa tanpa biaya tambahan.',
  },
  {
    kunci: ['jam malam', 'gerbang', 'dikunci'],
    jawab:
      'Pintu gerbang dikunci pukul 22.00 WIB pada hari biasa dan 22.30 WIB pada malam Minggu. Setiap penghuni memegang kunci kamarnya masing-masing.',
  },
  {
    kunci: ['tamu', 'menginap', 'berkunjung'],
    jawab:
      'Tamu boleh berkunjung di ruang tamu bersama. Tamu menginap dibatasi 2 kali dalam sebulan: keluarga maksimal 1 minggu dan teman sesama mahasiswi maksimal 2 hari.',
  },
  {
    kunci: ['elektronik', 'kulkas', 'dispenser', 'rice cooker', 'penanak', 'setrika'],
    jawab:
      'Boleh. Kamu bebas membawa kulkas mini, dispenser, penanak nasi, atau setrika tanpa biaya tambahan.',
  },
  {
    kunci: ['listrik', 'token', 'pln'],
    jawab:
      'Listrik memakai meteran token mandiri per kamar, jadi kamu beli sendiri sesuai pemakaian. Air bersih sudah termasuk dalam sewa.',
  },
  {
    kunci: ['tersedia', 'kosong', 'ketersediaan', 'sisa', 'masih ada', 'total kamar', 'jumlah kamar'],
    jawab:
      'Total ada 20 kamar (16 Tipe Sendiri dan 4 Tipe Berdua). Untuk informasi ketersediaan kamar kosong terkini, silakan hubungi Pak Yusuf lewat WhatsApp ya.',
  },
  {
    kunci: ['tipe', 'sendiri', 'berdua', 'sharing', 'dua orang'],
    jawab:
      'Tipe Sendiri untuk 1 orang dan Tipe Berdua untuk 2 orang. Keduanya punya kamar mandi dalam dan perabot lengkap. Untuk harga, tanyakan "berapa harga sewa".',
  },
  {
    kunci: ['survei', 'survey', 'janji', 'lihat kamar'],
    jawab:
      'Kamu bisa menghubungi Pak Yusuf lewat WhatsApp untuk membuat janji temu, atau datang langsung ke Jl. Buraq dan menemui penjaga kos pada jam kerja.',
  },
  {
    kunci: ['putri', 'khusus', 'laki', 'pria', 'cowok', 'putra'],
    jawab:
      'Ya, Kos Putri Alhamra khusus untuk mahasiswi putri demi kenyamanan, privasi, dan ketenangan bersama.',
  },
  {
    kunci: ['pemilik', 'pak yusuf', 'kontak', 'hubungi', 'whatsapp'],
    jawab: 'Kamu bisa menghubungi Pak Yusuf, pemilik kos, lewat tombol WhatsApp di bawah.',
  },
];

// Mencari jawaban dengan mencocokkan kata kunci; intent dengan kecocokan terbanyak menang.
const cariJawaban = (pertanyaan) => {
  const teks = ` ${pertanyaan.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ')} `;
  let terbaik = null;
  let skorTerbaik = 0;

  BASIS_PENGETAHUAN.forEach((butir) => {
    const skor = butir.kunci.filter((kunci) => teks.includes(` ${kunci}`)).length;
    if (skor > skorTerbaik) {
      skorTerbaik = skor;
      terbaik = butir;
    }
  });

  return terbaik ? terbaik.jawab : JAWABAN_CADANGAN;
};

// Satu browser = satu sesi chat, supaya riwayat tetap ada setelah halaman dimuat ulang.
const KUNCI_SESI = 'sesi_chat_alhamra';
const buatIdSesi = () => (
  window.crypto?.randomUUID
    ? window.crypto.randomUUID().replace(/-/g, '')
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`
);
const ambilIdSesi = (baru = false) => {
  try {
    let id = baru ? null : localStorage.getItem(KUNCI_SESI);
    if (!id || !/^[A-Za-z0-9_-]{16,64}$/.test(id)) {
      id = buatIdSesi();
      localStorage.setItem(KUNCI_SESI, id);
    }
    return id;
  } catch {
    return buatIdSesi(); // penyimpanan diblokir browser: sesi hanya berlaku selama jendela terbuka
  }
};

const PESAN_SAPAAN = { id: 1, dari: 'bot', teks: SAPAAN };

const REGEX_URL = /(https?:\/\/[^\s<>"']+)/gi;

// Pisahkan tanda baca penutup di akhir URL agar tidak ikut masuk ke atribut href.
const pisahkanTandaBacaAkhir = (urlMentah) => {
  let url = urlMentah;
  let akhiran = '';
  while (url.length > 0 && /[.,);!?]$/.test(url)) {
    akhiran = url.slice(-1) + akhiran;
    url = url.slice(0, -1);
  }
  return { url, akhiran };
};

const adalahTautanWaPakYusuf = (url) =>
  /^https:\/\/wa\.me\/6281371958826(?:[/?#].*)?$/i.test(url);

// Render teks pesan secara aman (tanpa dangerouslySetInnerHTML) dengan tautan https:// yang bisa diklik.
const renderTeksPesan = (teks, dariPengguna) => {
  if (typeof teks !== 'string' || !teks) return teks;
  const potongan = teks.split(REGEX_URL);
  if (potongan.length === 1) return teks;

  return potongan.map((bagian, indeks) => {
    if (!/^https?:\/\//i.test(bagian)) {
      return <React.Fragment key={indeks}>{bagian}</React.Fragment>;
    }
    const { url, akhiran } = pisahkanTandaBacaAkhir(bagian);
    if (!/^https?:\/\/\S+$/i.test(url)) {
      return <React.Fragment key={indeks}>{bagian}</React.Fragment>;
    }

    const tautanWa = adalahTautanWaPakYusuf(url);
    const href = tautanWa ? `https://wa.me/${NOMOR_WHATSAPP}` : url;
    const label = tautanWa ? 'Chat WhatsApp Pak Yusuf (+62 813-7195-8826)' : url;
    const kelasTautan = dariPengguna
      ? 'underline font-semibold text-kuning-mas hover:text-permukaan break-all'
      : tautanWa
        ? 'underline font-semibold text-marun hover:text-terakota break-words'
        : 'underline font-semibold text-marun hover:text-terakota break-all';

    return (
      <React.Fragment key={indeks}>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={kelasTautan}
        >
          {label}
        </a>
        {akhiran}
      </React.Fragment>
    );
  });
};

export const JendelaChatbot = ({ onTutup }) => {
  const [daftarPesan, setDaftarPesan] = useState([PESAN_SAPAAN]);
  const [isian, setIsian] = useState('');
  const [sedangMengetik, setSedangMengetik] = useState(false);
  const akhirPesanRef = useRef(null);
  const isianRef = useRef(null);
  const penghitungIdRef = useRef(2);
  const pewaktuRef = useRef(null);
  const sesiRef = useRef(null);
  if (sesiRef.current === null) sesiRef.current = ambilIdSesi();

  // Muat riwayat sesi ini dari backend (kalau ada)
  useEffect(() => {
    let batal = false;
    api.get(`/chat/${sesiRef.current}`)
      .then((hasil) => {
        if (batal || !hasil.data?.length) return;
        setDaftarPesan([
          PESAN_SAPAAN,
          ...hasil.data.map((r) => ({
            id: penghitungIdRef.current++,
            dari: r.sender === 'user' ? 'pengguna' : 'bot',
            teks: r.pesan,
          })),
        ]);
      })
      .catch(() => {}); // riwayat gagal dimuat: mulai dari sapaan saja
    return () => { batal = true; };
  }, []);

  // Fokus ke kolom ketik saat dibuka, tutup dengan tombol Escape, dan bersihkan pewaktu saat ditutup.
  useEffect(() => {
    isianRef.current?.focus();
    const tanganiTombol = (kejadian) => {
      if (kejadian.key === 'Escape') onTutup();
    };
    window.addEventListener('keydown', tanganiTombol);
    return () => {
      window.removeEventListener('keydown', tanganiTombol);
      clearTimeout(pewaktuRef.current);
    };
  }, [onTutup]);

  useEffect(() => {
    akhirPesanRef.current?.scrollIntoView({ block: 'end' });
  }, [daftarPesan, sedangMengetik]);

  const tambahPesanBot = (teks, cadangan = false) => {
    setDaftarPesan((lama) => [...lama, { id: penghitungIdRef.current++, dari: 'bot', teks, cadangan }]);
  };

  const kirimPertanyaan = async (teks) => {
    const bersih = teks.trim();
    if (!bersih || sedangMengetik) return;

    setDaftarPesan((lama) => [...lama, { id: penghitungIdRef.current++, dari: 'pengguna', teks: bersih }]);
    setIsian('');
    setSedangMengetik(true);

    try {
      const hasil = await api.post(
        '/chat',
        { pesan: bersih, session_id: sesiRef.current },
        { timeout: 35000 }, // chatbot RAG bisa butuh beberapa detik
      );
      tambahPesanBot(hasil.data.jawaban);
    } catch (galat) {
      const pesan = galat.message || '';
      if (/terlalu banyak|batas pertanyaan/i.test(pesan)) {
        tambahPesanBot(pesan); // kena pembatasan: jangan jawab pakai cadangan supaya tidak membingungkan
      } else {
        // Layanan AI / server tidak bisa dihubungi: pakai jawaban dari informasi website
        tambahPesanBot(cariJawaban(bersih), true);
      }
    } finally {
      setSedangMengetik(false);
    }
  };

  const mulaiChatBaru = () => {
    if (sedangMengetik) return;
    sesiRef.current = ambilIdSesi(true);
    setDaftarPesan([PESAN_SAPAAN]);
    isianRef.current?.focus();
  };

  const tanganiKirim = (kejadian) => {
    kejadian.preventDefault();
    kirimPertanyaan(isian);
  };

  return (
    <section
      role="dialog"
      aria-label="Chatbot Asisten Kos Putri Alhamra"
      className="fixed bottom-28 right-4 sm:right-6 z-40 w-[calc(100vw-2rem)] sm:w-[28rem] sm:h-[min(38rem,80dvh)] max-h-[80dvh] flex flex-col bg-permukaan border border-garis rounded-3xl shadow-2xl overflow-hidden"
    >
      {/* Kepala Jendela */}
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
        <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={mulaiChatBaru}
          disabled={sedangMengetik}
          aria-label="Mulai percakapan baru"
          title="Mulai percakapan baru"
          className="p-2.5 rounded-xl hover:bg-permukaan/10 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-kuning-mas transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onTutup}
          aria-label="Tutup chatbot"
          className="p-2.5 rounded-xl hover:bg-permukaan/10 focus:outline-none focus:ring-2 focus:ring-kuning-mas transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
        </div>
      </header>

      {/* Daftar Pesan */}
      <div
        role="log"
        aria-live="polite"
        className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-latar"
      >
        {daftarPesan.map((pesan) => (
          <div key={pesan.id} className={`flex ${pesan.dari === 'pengguna' ? 'justify-end' : 'justify-start'}`}>
            <p
              className={`max-w-[85%] whitespace-pre-line break-words overflow-hidden px-4 py-2.5 text-sm leading-relaxed ${
                pesan.dari === 'pengguna'
                  ? 'bg-marun text-permukaan rounded-2xl rounded-br-md'
                  : 'bg-permukaan text-cokelat-tua border border-garis rounded-2xl rounded-bl-md'
              }`}
            >
              {renderTeksPesan(pesan.teks, pesan.dari === 'pengguna')}
              {pesan.cadangan && (
                <span className="block mt-1.5 text-[11px] text-cokelat-tua/55">
                  Asisten AI sedang tidak tersedia, jawaban diambil dari informasi website.
                </span>
              )}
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

      {/* Saran Pertanyaan */}
      <div className="flex flex-nowrap gap-2 overflow-x-auto pl-4 pr-8 sm:pr-4 pt-3 bg-permukaan border-t border-garis [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible">
        {SARAN_PERTANYAAN.map((saran) => (
          <button
            key={saran}
            type="button"
            onClick={() => kirimPertanyaan(saran)}
            disabled={sedangMengetik}
            className="shrink-0 whitespace-nowrap min-h-[44px] px-3.5 rounded-full border border-garis bg-latar text-xs font-semibold text-marun hover:border-marun/30 hover:bg-permukaan disabled:opacity-50 disabled:pointer-events-none focus:outline-none focus:ring-2 focus:ring-kuning-mas transition-colors"
          >
            {saran}
          </button>
        ))}
      </div>

      {/* Kolom Ketik dan Tombol WhatsApp */}
      <div className="px-4 pt-3 pb-4 space-y-3 bg-permukaan">
        <form onSubmit={tanganiKirim} className="flex items-center gap-2">
          <input
            ref={isianRef}
            type="text"
            value={isian}
            onChange={(kejadian) => setIsian(kejadian.target.value)}
            maxLength={500}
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
          Jawaban dibuat AI dari informasi kos dan bisa keliru. Untuk kepastian, hubungi pemilik.
        </p>
      </div>
    </section>
  );
};

export default JendelaChatbot;
