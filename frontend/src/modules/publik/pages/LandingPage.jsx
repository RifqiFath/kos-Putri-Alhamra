import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import {
  Bed,
  MapPin,
  CheckCircle2,
  MessageCircle,
  ChevronDown,
  ChevronUp,
  Camera,
  Coffee,
  Car,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ExternalLink,
  Copy,
  Check,
} from 'lucide-react';
import formatMataUang from '../../../shared/utils/formatMataUang';
import Reveal from '../../../shared/components/common/Reveal';
import { ambilDaftarFaq } from '../services/faqService';
import fotoDepanKos from '../../../shared/assets/images/depan-kos-alhamra.webp';
import fotoKamar from '../../../shared/assets/images/kamar.webp';
import fotoMejaKipas from '../../../shared/assets/images/meja-kipas.webp';
import fotoKamarMandi from '../../../shared/assets/images/kamar-mandi.webp';
import fotoLorong from '../../../shared/assets/images/lorong-kos.webp';
const PetaRuteKos = lazy(() => import('../components/PetaRuteKos'));

export const LandingPage = () => {
  const nomorWhatsApp = '6281371958826';
  const urlGoogleMaps = 'https://maps.app.goo.gl/PycGPbLDyoL2gSMo7';

  // State untuk galeri foto otomatis (2 detik), progres horizontal scroll, galeri bangunan, & FAQ accordion
  const [indeksFoto, setIndeksFoto] = useState(0);
  const [progresScrollKamar, setProgresScrollKamar] = useState(0);
  const [galeriAktif, setGaleriAktif] = useState(0);
  const [kampusAktif, setKampusAktif] = useState(0);
  const [alamatTersalin, setAlamatTersalin] = useState(false);
  const [petaTerlihat, setPetaTerlihat] = useState(false);
  const [faqTerbuka, setFaqTerbuka] = useState(null);
  // FAQ utama dari database (tabel faq, is_active = true). null = memuat; false = gagal/kosong -> faqCadangan.
  const [daftarFaq, setDaftarFaq] = useState(null);
  const kamarSectionRef = useRef(null);
  const lokasiSectionRef = useRef(null);

  const alamatLengkapKos =
    'Jl. Buraq, Simpang Baru, Kec. Binawidya, Kota Pekanbaru, Riau 28292';

  const salinAlamatKos = () => {
    navigator.clipboard?.writeText(alamatLengkapKos).catch(() => {});
    setAlamatTersalin(true);
    setTimeout(() => setAlamatTersalin(false), 2000);
  };

  const daftarKampus = [
    {
      singkat: 'UNRI',
      waktu: '± 5 mnt',
      nama: 'Universitas Riau (UNRI) Kampus Bina Widya',
      deskripsi: 'Akses cepat dan lancar tanpa hambatan macet.',
      rute: '± 1,8 km via Jl. Buraq → Gerbang Utama UNRI Panam',
      koordinat: [0.4787, 101.3806],
      urlRute:
        'https://www.google.com/maps/dir/?api=1&origin=Jl.+Buraq,+Simpang+Baru,+Binawidya,+Pekanbaru&destination=Universitas+Riau+Kampus+Bina+Widya+Pekanbaru',
    },
    {
      singkat: 'UIN Suska',
      waktu: '± 7 mnt',
      nama: 'UIN Sultan Syarif Kasim Riau (UIN Suska)',
      deskripsi: 'Dekat dengan rute transportasi dan pusat kuliner.',
      rute: '± 2,9 km via Jl. HR. Soebrantas → Kampus UIN Suska Panam',
      koordinat: [0.4673, 101.3563],
      urlRute:
        'https://www.google.com/maps/dir/?api=1&origin=Jl.+Buraq,+Simpang+Baru,+Binawidya,+Pekanbaru&destination=UIN+Sultan+Syarif+Kasim+Riau+Panam',
    },
    {
      singkat: 'STIFAR',
      waktu: '± 8 mnt',
      nama: 'Sekolah Tinggi Ilmu Farmasi Riau (STIFAR)',
      deskripsi: 'Jarak dekat untuk efisiensi jadwal perkuliahan.',
      rute: '± 3,2 km via Jl. HR. Soebrantas → Jl. Kamboja (STIFAR Riau)',
      koordinat: [0.4808, 101.3737],
      urlRute:
        'https://www.google.com/maps/dir/?api=1&origin=Jl.+Buraq,+Simpang+Baru,+Binawidya,+Pekanbaru&destination=STIFAR+Riau+Pekanbaru',
    },
  ];

  const daftarGaleriBangunan = [
    {
      nomor: '01',
      kategori: 'Fasad Bangunan',
      judul: 'Tampak Depan & Kanopi',
      deskripsi: 'Fasad bernuansa marun-emas dengan kanopi parkiran motor beratap dan pagar aman.',
      src: fotoDepanKos,
    },
    {
      nomor: '02',
      kategori: 'Kamar Tidur',
      judul: 'Interior Kamar',
      deskripsi: 'Ruang istirahat nyaman dengan lantai granit sejuk, kasur, bantal, dan lemari.',
      src: fotoKamar,
    },
    {
      nomor: '03',
      kategori: 'Perabot',
      judul: 'Meja & Kipas Angin',
      deskripsi: 'Meja belajar dan kipas angin tersedia di kamar untuk mendukung aktivitas kuliah.',
      src: fotoMejaKipas,
    },
    {
      nomor: '04',
      kategori: 'Sanitasi',
      judul: 'Kamar Mandi Dalam',
      deskripsi: 'Kamar mandi dalam pribadi yang bersih, terawat, dan terjaga privasinya.',
      src: fotoKamarMandi,
    },
    {
      nomor: '05',
      kategori: 'Akses',
      judul: 'Lorong Kos & CCTV',
      deskripsi: 'Lorong kamar bersih, terang, dan terpantau kamera pengawas 24 jam.',
      src: fotoLorong,
    },
  ];

  const galeriFotoKamar = [
    {
      src: fotoKamar,
      judul: 'KAMAR TIDUR',
      keterangan: 'Ruang istirahat nyaman dengan lantai granit sejuk',
    },
    {
      src: fotoMejaKipas,
      judul: 'MEJA & KIPAS',
      keterangan: 'Perabot lengkap siap pakai untuk belajar & istirahat',
    },
    {
      src: fotoKamarMandi,
      judul: 'KAMAR MANDI',
      keterangan: 'Kamar mandi dalam pribadi yang bersih & terawat',
    },
    {
      src: fotoLorong,
      judul: 'LORONG KOS',
      keterangan: 'Akses lorong rapi, terang, dan terpantau CCTV 24 jam',
    },
  ];

  // Auto-ganti foto galeri kamar setiap 2 detik
  useEffect(() => {
    const timer = setInterval(() => {
      setIndeksFoto((prev) => (prev + 1) % galeriFotoKamar.length);
    }, 2000);
    return () => clearInterval(timer);
  }, [galeriFotoKamar.length]);

  // Auto-ganti 5 pilihan galeri bangunan setiap 3 detik
  useEffect(() => {
    const timer = setInterval(() => {
      setGaleriAktif((prev) => (prev + 1) % daftarGaleriBangunan.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [daftarGaleriBangunan.length]);

  // Muat peta Leaflet hanya saat pengguna mendekati section #lokasi
  useEffect(() => {
    const el = lokasiSectionRef.current;
    if (!el || petaTerlihat) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setPetaTerlihat(true);
          observer.disconnect();
        }
      },
      { rootMargin: '300px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [petaTerlihat]);

  // Hitung progres scroll vertikal untuk menggerakkan track horizontal tipe kamar
  useEffect(() => {
    const tanganiScroll = () => {
      const el = kamarSectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const jarakScroll = el.offsetHeight - window.innerHeight;
      if (jarakScroll <= 0) {
        setProgresScrollKamar(0);
        return;
      }
      const p = Math.min(1, Math.max(0, -rect.top / jarakScroll));
      setProgresScrollKamar(p);
    };
    window.addEventListener('scroll', tanganiScroll, { passive: true });
    tanganiScroll();
    return () => window.removeEventListener('scroll', tanganiScroll);
  }, []);

  const fotoAktif = galeriFotoKamar[indeksFoto];
  const fotoBerikutnya =
    galeriFotoKamar[(indeksFoto + 1) % galeriFotoKamar.length];

  useEffect(() => {
    let batal = false;
    ambilDaftarFaq()
      .then((hasil) => {
        if (!batal) setDaftarFaq(hasil.length > 0 ? hasil : false);
      })
      .catch(() => {
        if (!batal) setDaftarFaq(false);
      });
    return () => {
      batal = true;
    };
  }, []);

  const toggleFaq = (indeks) => {
    setFaqTerbuka(faqTerbuka === indeks ? null : indeks);
  };

  const pesanWhatsApp = (pesan) =>
    `https://wa.me/${nomorWhatsApp}?text=${encodeURIComponent(pesan)}`;

  // Data tipe kamar dengan struktur seragam dan data sesuai masing-masing tipe
  const daftarTipeKamar = [
    {
      id: 'sendiri',
      nama: 'Kamar Tipe Sendiri',
      jumlahUnit: '16 Kamar',
      deskripsi:
        'Kamar privat yang tenang dan nyaman, dirancang bagi mahasiswi yang membutuhkan ruang istirahat dan fokus belajar mandiri.',
      harga: 700000,
      hargaBaru: 800000,
      fasilitas: [
        'Kamar mandi dalam privat',
        'Kasur empuk, bantal, dan lemari pakaian (Full Furnished)',
        'Lantai granit sejuk dan mudah dirawat',
        'Biaya air bersih sudah termasuk dalam sewa',
        'Meteran token listrik mandiri per unit kamar',
        'Akses WiFi bersama tanpa biaya tambahan',
      ],
      labelTombol: 'Pesan Kamar Tipe Sendiri',
      pesanWa:
        'Halo Pak Yusuf, saya berminat memesan Kamar Tipe Sendiri di Kos Putri Alhamra.',
    },
    {
      id: 'berdua',
      nama: 'Kamar Tipe Berdua',
      jumlahUnit: '4 Kamar',
      deskripsi:
        'Dirancang untuk dihuni 2 orang mahasiswi (teman kuliah atau saudara) agar biaya sewa bulanan terasa lebih hemat.',
      harga: 900000,
      hargaBaru: 1100000,
      fasilitas: [
        'Kamar mandi dalam privat',
        'Kapasitas 2 orang dengan kasur, bantal, dan lemari lengkap',
        'Lantai granit sejuk dan mudah dirawat',
        'Biaya air bersih sudah termasuk dalam sewa',
        'Meteran token listrik mandiri per unit kamar',
        'Akses WiFi bersama tanpa biaya tambahan',
      ],
      labelTombol: 'Tanya Kamar Tipe Berdua',
      pesanWa:
        'Halo Pak Yusuf, saya ingin menanyakan ketersediaan Kamar Tipe Berdua di Kos Putri Alhamra.',
    },
  ];

  // Data Fasilitas dengan Angka Editorial
  const daftarFasilitasEditorial = [
    {
      nomor: '01',
      judul: 'Kamar Mandi Dalam Privat',
      deskripsi:
        'Setiap kamar dilengkapi kamar mandi dalam pribadi yang higienis, menjamin privasi penuh bagi mahasiswi.',
      highlight: 'Sanitasi Bersih Terjaga',
    },
    {
      nomor: '02',
      judul: 'Full Furnished Siap Huni',
      deskripsi:
        'Dilengkapi kasur empuk, bantal, dan lemari pakaian kokoh. Langsung siap ditempati sejak hari pertama.',
      highlight: 'Kasur, Bantal, Lemari',
    },
    {
      nomor: '03',
      judul: 'Lantai Granit Sejuk',
      deskripsi:
        'Seluruh lantai kamar dan area bersama menggunakan granit modern yang bersih, sejuk, dan mudah dibersihkan.',
      highlight: 'Bangunan Modern',
    },
    {
      nomor: '04',
      judul: 'Koneksi WiFi Bersama',
      deskripsi:
        'Akses internet nirkabel gratis untuk kelancaran tugas kuliah dan riset daring tanpa khawatir kuota habis.',
      highlight: 'Free WiFi Mahasiswi',
    },
    {
      nomor: '05',
      judul: 'CCTV 24 Jam & Penjaga Siaga',
      deskripsi:
        'Kamera pengawas aktif di titik akses bersama serta kehadiran penjaga kos untuk rasa aman maksimal.',
      highlight: 'Keamanan Lingkungan',
    },
    {
      nomor: '06',
      judul: 'Dapur Bersama & Ruang TV',
      deskripsi:
        'Fasilitas memasak mandiri yang praktis dan ruang TV komunal untuk bersosialisasi santai sesama mahasiswi.',
      highlight: 'Area Komunal',
    },
    {
      nomor: '07',
      judul: 'Parkiran Motor Beratap',
      deskripsi:
        'Kapasitas sekitar 10 motor di dalam pagar berkanopi yang terkunci aman saat jam malam tiba.',
      highlight: 'Parkir Gratis Aman',
    },
    {
      nomor: '08',
      judul: 'Pengelolaan Sampah Rutin',
      deskripsi:
        'Penanganan kebersihan lorong dan pengangkutan sampah rutin dikelola langsung oleh pihak kos.',
      highlight: 'Lingkungan Terawat',
    },
  ];

  // FAQ cadangan: hanya tampil kalau FAQ dari database gagal dimuat atau kosong.
  const faqCadangan = [
    {
      tanya: 'Apakah Kos Putri Alhamra khusus putri?',
      jawab:
        'Ya, Kos Putri Alhamra adalah hunian yang dikhususkan bagi mahasiswi putri demi kenyamanan, privasi, dan ketenangan bersama.',
    },
    {
      tanya: 'Berapa biaya sewa per bulan dan sistem pembayarannya?',
      jawab:
        'Biaya sewa per bulan: Rp800.000 (Tipe Sendiri), Rp1.100.000 (Tipe Berdua), dan Rp1.500.000 (Kamar AC Berdua). Pembayaran di muka via transfer bank, jatuh tempo bulan berikutnya sehari sebelum tanggal masuk.',
    },
    {
      tanya: 'Apakah biaya sewa sudah termasuk listrik dan air?',
      jawab:
        'Biaya sewa sudah termasuk pemakaian air bersih. Untuk listrik menggunakan meteran token mandiri per kamar yang dibeli sendiri sesuai pemakaian.',
    },
    {
      tanya: 'Berapa total kamar dan ketersediaannya saat ini?',
      jawab:
        'Terdapat total 20 kamar (16 kamar Tipe Sendiri dan 4 kamar Tipe Berdua). Saat ini tersedia 1 kamar kosong yang siap disurvei dan dihuni.',
    },
    {
      tanya: 'Bagaimana ketentuan jam malam di kos ini?',
      jawab:
        'Pintu gerbang batas kos dikunci pukul 22.00 WIB pada hari biasa dan 22.30 WIB pada malam Minggu. Setiap penghuni memegang kunci kamarnya masing-masing.',
    },
    {
      tanya: 'Apakah tamu boleh berkunjung dan menginap?',
      jawab:
        'Tamu boleh berkunjung dengan sopan di ruang tamu bersama. Tamu menginap dibatasi jatah 2 kali dalam sebulan: keluarga maksimal 1 minggu dan teman sesama mahasiswi maksimal 2 hari.',
    },
    {
      tanya: 'Bolehkah membawa barang elektronik tambahan?',
      jawab:
        'Boleh. Kamu bebas membawa kulkas mini, dispenser, penanak nasi (rice cooker), atau setrika tanpa dikenakan biaya tambahan.',
    },
    {
      tanya: 'Bagaimana cara menjadwalkan survei kamar?',
      jawab:
        'Kamu bisa langsung menghubungi Pak Yusuf via WhatsApp untuk membuat janji temu, atau datang langsung ke Jl. Buraq dan menemui penjaga kos pada jam kerja.',
    },
  ];

  return (
    <div className="text-cokelat-tua antialiased selection:bg-kuning-mas/40 selection:text-marun">
      {/* ========================================================= */}
      {/* 1. HERO SECTION — Editorial Layered Architecture          */}
      {/* ========================================================= */}
      <section
        id="beranda"
        aria-label="Beranda Utama"
        className="relative bg-latar pb-16 sm:pb-20 lg:pb-24 overflow-hidden"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          {/* Grid Asimetris 12 Kolom */}
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Bagian Kiri (7 Kolom): Tipografi Display 3 Lapisan */}
            <div className="lg:col-span-7 pt-10 sm:pt-14 lg:pt-16 pb-2 lg:pr-8">
              <h1 className="font-black tracking-tight leading-[0.96] text-5xl sm:text-6xl lg:text-7xl">
                {/* Layer 3 (Depan): Baris pertama */}
                <span className="relative z-30 block text-marun">
                  Kos Putri
                </span>

                {/* Layer 1 (Belakang): Baris kedua pudar di belakang siluet bangunan */}
                <span className="relative z-10 block text-marun/20 select-none pl-1 sm:pl-2">
                  Alhamra
                </span>

                {/* Layer 3 (Depan): Baris ketiga overlap di depan foto bagian atas */}
                <span className="relative z-30 block text-cokelat-tua drop-shadow-[0_2px_12px_rgba(248,250,249,0.95)]">
                  Pekanbaru.
                </span>
              </h1>
            </div>

            {/* Bagian Kanan (5 Kolom): Garis vertikal tipis, info lokasi & deskripsi */}
            <div className="lg:col-span-5 lg:border-l lg:border-garis lg:pl-10 pt-6 lg:pt-16 pb-10 lg:pb-24 flex flex-col justify-start gap-6">
              {/* Info Lokasi Singkat */}
              <div className="flex items-center justify-between text-xs font-semibold text-cokelat-tua/70">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-terakota" />
                  Jl. Buraq, Binawidya, Pekanbaru
                </span>
                <a
                  href={urlGoogleMaps}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-marun hover:text-terakota transition-colors"
                >
                  <span>Maps</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </div>

              {/* Deskripsi Singkat */}
              <p className="text-xs sm:text-sm text-cokelat-tua/75 leading-relaxed max-w-md">
                Hunian khusus mahasiswi dengan kamar mandi dalam, perabot lengkap,
                air bersih termasuk sewa, serta pengawasan CCTV 24 jam dekat
                kampus UNRI, STIFAR, dan UIN Suska.
              </p>
            </div>
          </div>

          {/* Layer 2 (Tengah): Full-Width Bottom Showcase Foto Bangunan */}
          <div className="relative z-20 -mt-6 sm:-mt-12 lg:-mt-20">
            <div className="relative rounded-3xl overflow-hidden shadow-2xl shadow-marun/10 bg-permukaan">
              <img
                src={fotoDepanKos}
                alt="Tampak depan bangunan Kos Putri Alhamra Pekanbaru"
                width={1280}
                height={720}
                fetchPriority="high"
                decoding="async"
                className="w-full h-[280px] sm:h-[400px] lg:h-[520px] object-cover object-center"
              />
              {/* Gradasi halus di tepi atas agar teks Layer 3 tetap terbaca tajam tanpa kotak */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-latar/55 via-latar/15 to-transparent"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 2. TIPE KAMAR & HARGA (STICKY FULL-SCREEN HORIZONTAL)     */}
      {/* ========================================================= */}
      <section
        id="kamar"
        ref={kamarSectionRef}
        aria-label="Tipe Kamar dan Harga"
        className="relative h-[250vh] bg-cokelat-tua"
      >
        <div className="sticky top-0 h-screen w-full overflow-hidden">
          {/* Track Horizontal 2 Layar Penuh (200vw: Slide 1 -> Slide 2) */}
          <div
            className="flex w-[200vw] h-full transition-transform duration-75 ease-out will-change-transform"
            style={{ transform: `translateX(-${progresScrollKamar * 50}%)` }}
          >
            {daftarTipeKamar.map((kamar, idx) => {
              const isBerdua = kamar.id === 'berdua';
              return (
                <div
                  key={kamar.id}
                  className="w-screen h-screen shrink-0 flex flex-col lg:flex-row"
                >
                  {/* Panel Kiri Solid: Kontras Tinggi & Terbaca Jelas */}
                  <div
                    className={`w-full lg:w-[46%] h-auto lg:h-full flex flex-col justify-center px-6 sm:px-10 lg:px-14 pt-24 pb-8 lg:py-20 ${
                      isBerdua ? 'bg-marun' : 'bg-cokelat-tua'
                    } text-permukaan`}
                  >
                    <div className="max-w-xl space-y-5">
                      <div className="flex flex-wrap items-center gap-3 text-xs font-bold uppercase tracking-widest text-kuning-mas">
                        <span>0{idx + 1} / 02</span>
                        <span className="w-1 h-1 rounded-full bg-kuning-mas" />
                        <span>{kamar.jumlahUnit}</span>
                        {isBerdua && (
                          <span className="px-2.5 py-0.5 rounded-full bg-kuning-mas text-marun text-[10px]">
                            Hemat Rp450rb / org
                          </span>
                        )}
                      </div>

                      <h2 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.02] uppercase">
                        {kamar.nama}
                      </h2>

                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl sm:text-3xl font-black text-kuning-mas">
                          {formatMataUang(kamar.hargaBaru)}
                        </span>
                        <span className="text-xs sm:text-sm text-permukaan/75 font-medium">
                          / bulan (termasuk air)
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm text-permukaan/85 leading-relaxed">
                        {kamar.deskripsi}
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {kamar.fasilitas.map((item, fIdx) => (
                          <div
                            key={fIdx}
                            className="flex items-start gap-2 text-xs text-permukaan/90"
                          >
                            <CheckCircle2 className="w-4 h-4 text-kuning-mas shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-4 pt-3">
                        <a
                          href={pesanWhatsApp(kamar.pesanWa)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2.5 py-3.5 px-7 rounded-full bg-kuning-mas hover:bg-kuning-mas/90 text-marun font-black text-xs sm:text-sm shadow-lg transition-all cursor-pointer"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>{kamar.labelTombol}</span>
                        </a>

                        <span className="text-[11px] text-permukaan/65 font-medium">
                          {idx === 0
                            ? 'Scroll ke bawah → Tipe Berdua'
                            : '← Scroll ke atas untuk Tipe Sendiri'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Panel Kanan: Foto Kamar Tajam Penuh + Auto-Slide 2 Detik */}
                  <div className="relative w-full lg:w-[54%] flex-1 lg:h-full overflow-hidden bg-black">
                    <img
                      src={fotoAktif.src}
                      alt={fotoAktif.judul}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-opacity duration-500"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/80 via-black/35 to-transparent"
                    />
                    <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between gap-4 text-permukaan">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-widest text-kuning-mas">
                          {fotoAktif.judul} · {indeksFoto + 1}/{galeriFotoKamar.length}
                        </p>
                        <p className="text-xs sm:text-sm text-permukaan/85 mt-0.5">
                          {fotoAktif.keterangan}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {galeriFotoKamar.map((g, gIdx) => (
                          <span
                            key={g.judul}
                            className={`h-1.5 rounded-full transition-all duration-300 ${
                              gIdx === indeksFoto
                                ? 'w-5 bg-kuning-mas'
                                : 'w-1.5 bg-permukaan/40'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 3. FASILITAS (ASYMMETRIC STICKY DIRECTORY 01-08)          */}
      {/* ========================================================= */}
      <section
        id="fasilitas"
        aria-label="Fasilitas dan Keamanan"
        className="bg-latar py-24 lg:py-32"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-start">
            {/* Kolom Kiri (4 Kolom - Sticky Editorial Anchor, Tanpa Kartu Generik) */}
            <Reveal className="lg:col-span-4 lg:sticky lg:top-28 space-y-6">
              <div className="space-y-3">
                <span className="text-xs font-bold uppercase tracking-widest text-terakota">
                  Fasilitas &amp; Keamanan
                </span>
                <h2 className="text-3xl sm:text-4xl font-black text-marun tracking-tight leading-[1.08]">
                  Standar Hunian Kos Putri Alhamra
                </h2>
                <p className="text-sm sm:text-base text-cokelat-tua/75 leading-relaxed">
                  Setiap sudut dirancang fungsional untuk menciptakan suasana
                  tempat tinggal yang tenang, bersih, dan aman bagi mahasiswi.
                </p>
              </div>

              <div className="pt-5 border-t border-garis space-y-3 text-xs sm:text-sm text-cokelat-tua/80">
                <p className="font-semibold text-marun">
                  Penjaga siaga &amp; akses gerbang terkunci malam hari.
                </p>
                <a
                  href={pesanWhatsApp(
                    'Halo Pak Yusuf, saya ingin menanyakan detail fasilitas di Kos Putri Alhamra.'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-bold text-marun hover:text-terakota underline underline-offset-4 transition-colors"
                >
                  <span>Tanya detail fasilitas via WhatsApp</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>
              </div>
            </Reveal>

            {/* Kolom Kanan (8 Kolom - Daftar Vertikal Panjang 01-08) */}
            <div className="lg:col-span-8 flex flex-col gap-8">
              {daftarFasilitasEditorial.map((item, idx) => (
                <Reveal
                  key={item.nomor}
                  delay={Math.min(idx * 60, 240)}
                  className="group relative pt-7 pb-2 border-t-2 border-garis hover:border-marun transition-colors duration-200"
                >
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-marun/35 group-hover:text-terakota transition-colors duration-200">
                        {item.nomor}
                      </span>
                      <span className="h-5 w-px bg-garis group-hover:bg-terakota/50 transition-colors" />
                      <span className="text-[11px] font-bold text-terakota tracking-wide uppercase">
                        {item.highlight}
                      </span>
                    </div>

                    <ArrowUpRight className="w-4 h-4 text-terakota opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 shrink-0 mt-1" />
                  </div>

                  <div className="space-y-1.5 group-hover:translate-x-1 transition-transform duration-200 max-w-2xl">
                    <h3 className="text-lg sm:text-xl font-bold text-marun leading-snug">
                      {item.judul}
                    </h3>
                    <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                      {item.deskripsi}
                    </p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 4. GALERI BANGUNAN (INTERACTIVE PHOTO SWITCHER)           */}
      {/* ========================================================= */}
      <section
        id="galeri"
        aria-label="Galeri Foto dan Bangunan"
        className="bg-permukaan py-20 lg:py-28 border-y border-garis/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-12">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-marun tracking-tight">
              Galeri Bangunan &amp; Ruang
            </h2>
            <p className="text-sm sm:text-base text-cokelat-tua/75 max-w-md">
              Pilih sudut ruangan di sebelah kanan untuk melihat foto asli kos.
            </p>
          </Reveal>

          <Reveal delay={100} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Panggung Foto Utama (Kiri - 7 Kolom) */}
            <div className="lg:col-span-7 rounded-3xl overflow-hidden relative group min-h-[360px] sm:min-h-[460px] bg-cokelat-tua shadow-xl">
              <img
                src={daftarGaleriBangunan[galeriAktif].src}
                alt={daftarGaleriBangunan[galeriAktif].judul}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent"
              />

              <div className="relative z-10 h-full flex flex-col justify-end p-7 sm:p-9 text-white">
                <span className="text-[11px] font-mono tracking-widest uppercase text-kuning-mas block mb-1">
                  {daftarGaleriBangunan[galeriAktif].nomor} /{' '}
                  {daftarGaleriBangunan[galeriAktif].kategori}
                </span>
                <h3 className="text-2xl sm:text-3xl font-black tracking-tight">
                  {daftarGaleriBangunan[galeriAktif].judul}
                </h3>
                <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-lg mt-1.5">
                  {daftarGaleriBangunan[galeriAktif].deskripsi}
                </p>
              </div>
            </div>

            {/* Daftar Navigasi Ruang Interaktif (Kanan - 5 Kolom, Padat) */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-3">
              {daftarGaleriBangunan.map((item, idx) => {
                const aktif = idx === galeriAktif;
                return (
                  <button
                    key={item.nomor}
                    type="button"
                    onClick={() => setGaleriAktif(idx)}
                    className={`w-full text-left rounded-2xl px-5 py-4 border transition-all duration-200 flex items-center justify-between gap-4 cursor-pointer ${
                      aktif
                        ? 'bg-marun text-permukaan border-marun shadow-md'
                        : 'bg-latar text-cokelat-tua border-garis hover:border-marun/40'
                    }`}
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <span
                        className={`text-sm font-mono font-black tabular-nums shrink-0 ${
                          aktif ? 'text-kuning-mas' : 'text-terakota'
                        }`}
                      >
                        {item.nomor}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-sm sm:text-base font-bold truncate ${
                            aktif ? 'text-permukaan' : 'text-marun'
                          }`}
                        >
                          {item.judul}
                        </p>
                        <p
                          className={`text-xs truncate ${
                            aktif
                              ? 'text-permukaan/75'
                              : 'text-cokelat-tua/70'
                          }`}
                        >
                          {item.kategori}
                        </p>
                      </div>
                    </div>

                    <ArrowUpRight
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        aktif
                          ? 'text-kuning-mas translate-x-0.5'
                          : 'text-cokelat-tua/40'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 5. LOKASI & AKSES STRATEGIS                               */}
      {/* ========================================================= */}
      <section
        id="lokasi"
        ref={lokasiSectionRef}
        aria-label="Lokasi dan Akses"
        className="bg-latar py-24 lg:py-32"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Kiri (6 Kolom): Daftar Kampus Interaktif */}
            <Reveal className="lg:col-span-6 space-y-7">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-marun tracking-tight leading-tight">
                Lokasi Tenang, Dekat Kampus Utama Pekanbaru
              </h2>
              <p className="text-base text-cokelat-tua/80 leading-relaxed">
                Beralamat di{' '}
                <strong>
                  Jl. Buraq, Simpang Baru, Kec. Binawidya (Panam), Pekanbaru
                </strong>
                . Berada di lingkungan pemukiman yang tenang, namun dekat dengan
                tiga kampus utama serta fasilitas harian mahasiswi.
              </p>

              {/* Daftar Kampus Interaktif */}
              <div className="space-y-3 pt-1">
                {daftarKampus.map((k, idx) => {
                  const aktif = idx === kampusAktif;
                  return (
                    <button
                      key={k.singkat}
                      type="button"
                      onClick={() => setKampusAktif(idx)}
                      onMouseEnter={() => setKampusAktif(idx)}
                      className={`w-full text-left flex items-start gap-4 p-4 rounded-2xl border transition-all duration-200 cursor-pointer ${
                        aktif
                          ? 'bg-permukaan border-marun shadow-sm'
                          : 'bg-transparent border-garis/80 hover:border-marun/40'
                      }`}
                    >
                      <span
                        className={`text-sm font-mono font-bold w-14 shrink-0 pt-0.5 ${
                          aktif ? 'text-marun' : 'text-terakota'
                        }`}
                      >
                        {k.waktu}
                      </span>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-bold text-marun">
                          {k.nama}
                        </h3>
                        <p className="text-xs text-cokelat-tua/70 mt-0.5">
                          {k.deskripsi}
                        </p>
                      </div>
                      <ArrowUpRight
                        className={`w-4 h-4 shrink-0 mt-0.5 transition-opacity ${
                          aktif ? 'text-marun opacity-100' : 'opacity-0'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </Reveal>

            {/* Kanan (6 Kolom): Kartu Peta Google Maps + Salin Alamat + Rute Kampus */}
            <Reveal delay={120} className="lg:col-span-6">
              <div className="rounded-3xl p-6 sm:p-8 bg-permukaan shadow-xl shadow-marun/8 border border-garis space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-base text-marun">
                      Titik Peta Lokasi Kos
                    </h3>
                    <p className="text-xs text-cokelat-tua/70 mt-1">
                      {alamatLengkapKos}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={salinAlamatKos}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-latar hover:bg-marun hover:text-permukaan border border-garis text-xs font-semibold text-marun transition-colors cursor-pointer"
                  >
                    {alamatTersalin ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin Alamat</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Peta Interaktif Leaflet + Garis Rute Jalan Asli (OSRM) */}
                <div className="relative aspect-video w-full rounded-2xl overflow-hidden border border-garis bg-latar">
                  {petaTerlihat ? (
                    <Suspense
                      fallback={
                        <div className="w-full h-full flex items-center justify-center text-xs text-cokelat-tua/70">
                          Memuat peta rute...
                        </div>
                      }
                    >
                      <PetaRuteKos kampus={daftarKampus[kampusAktif]} />
                    </Suspense>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-cokelat-tua/70">
                      Menyiapkan peta rute...
                    </div>
                  )}
                </div>

                {/* Detail Rute Kampus Terpilih + Tombol Rute */}
                <div className="pt-3 border-t border-garis flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-terakota">
                      Rute ke {daftarKampus[kampusAktif].singkat}
                    </span>
                    <p className="text-xs sm:text-sm font-semibold text-marun">
                      {daftarKampus[kampusAktif].rute}
                    </p>
                  </div>

                  <a
                    href={daftarKampus[kampusAktif].urlRute}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-marun hover:bg-marun/90 text-permukaan text-xs font-bold shadow-sm transition-all cursor-pointer"
                  >
                    <span>Buka Rute ke {daftarKampus[kampusAktif].singkat}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-kuning-mas" />
                  </a>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 6. PERATURAN & KETENTUAN                                  */}
      {/* ========================================================= */}
      <section
        id="peraturan"
        aria-label="Peraturan dan Ketentuan Sewa"
        className="bg-permukaan py-24 lg:py-32 border-y border-garis/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center max-w-2xl mx-auto space-y-4 mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-marun tracking-tight">
              Peraturan & Ketentuan Sewa
            </h2>
            <p className="text-base text-cokelat-tua/75 leading-relaxed">
              Diterapkan demi ketenangan istirahat, keselamatan mahasiswi, dan keharmonisan bersama.
            </p>
          </Reveal>

          <Reveal delay={100} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-3 pb-6 border-b-2 border-garis hover:border-marun transition-colors">
              <span className="text-xs font-mono font-bold text-terakota uppercase">01 / Keamanan</span>
              <h3 className="text-lg font-bold text-marun">Jam Malam & Kunci</h3>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Pintu pagar dikunci pukul <strong>22.00 WIB</strong> (hari biasa) dan <strong>22.30 WIB</strong> (malam Minggu). Setiap penghuni memegang kunci kamar masing-masing.
              </p>
            </div>

            <div className="space-y-3 pb-6 border-b-2 border-garis hover:border-marun transition-colors">
              <span className="text-xs font-mono font-bold text-terakota uppercase">02 / Kunjungan</span>
              <h3 className="text-lg font-bold text-marun">Aturan Tamu & Menginap</h3>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Tamu berkunjung di ruang tamu. Jatah menginap <strong>2 kali sebulan</strong>: keluarga maksimal 1 minggu dan teman sesama mahasiswi maksimal 2 hari.
              </p>
            </div>

            <div className="space-y-3 pb-6 border-b-2 border-garis hover:border-marun transition-colors">
              <span className="text-xs font-mono font-bold text-terakota uppercase">03 / Ketertiban</span>
              <h3 className="text-lg font-bold text-marun">Larangan Merokok & Hewan</h3>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Dilarang membawa <strong>hewan peliharaan</strong> dan dilarang <strong>merokok/vape</strong> di seluruh area kos demi udara bersih dan kenyamanan.
              </p>
            </div>

            <div className="space-y-3 pb-6 border-b-2 border-garis hover:border-marun transition-colors">
              <span className="text-xs font-mono font-bold text-terakota uppercase">04 / Fleksibilitas</span>
              <h3 className="text-lg font-bold text-marun">Elektronik Tambahan</h3>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Bebas membawa kulkas mini, dispenser, kompor, atau setrika <strong>tanpa biaya tambahan</strong> (listrik memakai token mandiri kamar).
              </p>
            </div>
          </Reveal>

          <Reveal delay={160} className="mt-16 p-8 rounded-3xl bg-latar border border-garis grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
            <div>
              <h4 className="font-bold text-marun uppercase tracking-wider text-xs">Jatuh Tempo Sewa</h4>
              <p className="text-cokelat-tua/75 mt-1.5 leading-relaxed">
                Pembayaran sewa dilakukan di muka. Jatuh tempo bulan berikutnya adalah <strong>sehari sebelum tanggal masuk</strong>, via transfer bank.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-marun uppercase tracking-wider text-xs">Pemberitahuan Pindah</h4>
              <p className="text-cokelat-tua/75 mt-1.5 leading-relaxed">
                Mohon mengabari pengelola kos sekurang-kurangnya <strong>1 minggu sebelumnya</strong> saat masa sewa berakhir.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-marun uppercase tracking-wider text-xs">Durasi Sewa</h4>
              <p className="text-cokelat-tua/75 mt-1.5 leading-relaxed">
                Sistem sewa adalah <strong>bulanan</strong> (tidak melayani sewa harian).
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 7. ALUR PEMESANAN (4 LANGKAH BERSIH)                      */}
      {/* ========================================================= */}
      <section
        id="cara-pesan"
        aria-label="Cara Pemesanan Kamar"
        className="bg-latar py-24 lg:py-32"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center max-w-2xl mx-auto space-y-4 mb-20">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-marun tracking-tight">
              Cara Memesan Kamar
            </h2>
            <p className="text-base text-cokelat-tua/75 leading-relaxed">
              Empat langkah sederhana mulai dari menanyakan kamar hingga serah terima kunci.
            </p>
          </Reveal>

          <Reveal delay={100} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-3">
              <span className="text-3xl font-black text-marun font-mono">01</span>
              <h4 className="font-bold text-base text-marun">Hubungi Pengelola</h4>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Kirim pesan ke Pak Yusuf lewat tombol WhatsApp untuk menanyakan ketersediaan kamar.
              </p>
            </div>

            <div className="space-y-3">
              <span className="text-3xl font-black text-terakota font-mono">02</span>
              <h4 className="font-bold text-base text-marun">Survei Lokasi</h4>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Datang ke Jl. Buraq dan lihat unit kamar secara langsung didampingi penjaga kos.
              </p>
            </div>

            <div className="space-y-3">
              <span className="text-3xl font-black text-kuning-mas font-mono">03</span>
              <h4 className="font-bold text-base text-marun">Pilih & Konfirmasi</h4>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Tentukan tipe kamar (Sendiri atau Berdua) dan selesaikan pembayaran sewa bulan pertama.
              </p>
            </div>

            <div className="space-y-3">
              <span className="text-3xl font-black text-emerald-700 font-mono">04</span>
              <h4 className="font-bold text-base text-marun">Serah Terima Kunci</h4>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Dapatkan kunci kamar dari penjaga kos dan kamar siap ditempati dengan nyaman.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 8. TESTIMONI (QUOTE BLOCKS ELEGAN)                        */}
      {/* ========================================================= */}
      <section
        aria-label="Ulasan Penghuni"
        className="bg-permukaan py-24 lg:py-32 border-y border-garis/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center max-w-2xl mx-auto space-y-4 mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-marun tracking-tight">
              Ulasan Penghuni Kos
            </h2>
            <p className="text-base text-cokelat-tua/75">
              Dikutip dari ulasan publik Google Maps Kos Putri Alhamra Pekanbaru.
            </p>
          </Reveal>

          <Reveal delay={100} className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="relative rounded-3xl p-8 sm:p-9 bg-latar border border-garis flex flex-col justify-between overflow-hidden">
              <span className="absolute top-2 right-5 text-8xl font-serif text-kuning-mas/30 select-none pointer-events-none leading-none">
                “
              </span>
              <div className="relative z-10 space-y-4">
                <p className="text-base text-cokelat-tua/90 italic leading-relaxed">
                  "Tempat kost yang nyaman dan bersih."
                </p>
              </div>
              <div className="pt-6 mt-6 border-t border-garis relative z-10">
                <p className="text-sm font-bold text-marun">Yulia D*****</p>
                <p className="text-xs text-cokelat-tua/60">Ulasan Google Maps</p>
              </div>
            </div>

            <div className="relative rounded-3xl p-8 sm:p-9 bg-latar border border-garis flex flex-col justify-between overflow-hidden">
              <span className="absolute top-2 right-5 text-8xl font-serif text-kuning-mas/30 select-none pointer-events-none leading-none">
                “
              </span>
              <div className="relative z-10 space-y-4">
                <p className="text-base text-cokelat-tua/90 italic leading-relaxed">
                  "Tempatnya bagus dan bersih."
                </p>
              </div>
              <div className="pt-6 mt-6 border-t border-garis relative z-10">
                <p className="text-sm font-bold text-marun">Doni H*** G***</p>
                <p className="text-xs text-cokelat-tua/60">Ulasan Google Maps</p>
              </div>
            </div>

            <div className="relative rounded-3xl p-8 sm:p-9 bg-latar border border-garis flex flex-col justify-between overflow-hidden">
              <span className="absolute top-2 right-5 text-8xl font-serif text-kuning-mas/30 select-none pointer-events-none leading-none">
                “
              </span>
              <div className="relative z-10 space-y-4">
                <p className="text-base text-cokelat-tua/90 italic leading-relaxed">
                  "Kamarnya enak, fasilitas dan harga pas. Pemilik dan penjaganya ramah. Sayangnya parkir motor agak sesak kalau sedang ramai."
                </p>
              </div>
              <div className="pt-6 mt-6 border-t border-garis relative z-10">
                <p className="text-sm font-bold text-marun">Kim D****</p>
                <p className="text-xs text-cokelat-tua/60">Ulasan Google Maps</p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 9. FAQ INTERAKTIF (CLEAN UNDERLINE ACCORDION)             */}
      {/* ========================================================= */}
      <section
        id="faq"
        aria-label="Tanya Jawab"
        className="bg-latar py-24 lg:py-32"
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center space-y-4 mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-marun tracking-tight">
              Pertanyaan yang Sering Diajukan
            </h2>
            <p className="text-base text-cokelat-tua/75">
              Informasi lengkap seputar operasional, fasilitas, dan ketentuan hunian.
            </p>
          </Reveal>

          <Reveal delay={100} className="divide-y divide-garis border-y border-garis">
            {daftarFaq === null && (
              <p className="py-8 text-center text-sm text-cokelat-tua/60">Memuat pertanyaan...</p>
            )}
            {(daftarFaq === null ? [] : daftarFaq || faqCadangan).map((item, idx) => {
              const terbuka = faqTerbuka === idx;
              return (
                <div key={idx} className="py-1">
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    className="w-full flex items-center justify-between py-5 text-left text-base sm:text-lg font-bold text-marun hover:text-terakota transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-marun rounded-lg cursor-pointer"
                    aria-expanded={terbuka}
                  >
                    <span className="pr-6">{item.tanya}</span>
                    {terbuka ? (
                      <ChevronUp className="w-5 h-5 shrink-0 text-terakota" />
                    ) : (
                      <ChevronDown className="w-5 h-5 shrink-0 text-cokelat-tua/50" />
                    )}
                  </button>
                  {terbuka && (
                    <div className="pb-6 pt-1 text-sm text-cokelat-tua/80 leading-relaxed max-w-3xl">
                      {item.jawab}
                    </div>
                  )}
                </div>
              );
            })}
          </Reveal>
        </div>
      </section>
    </div>
  );
};

export default LandingPage;
