# Checklist Audit Mandiri - Alhamra AI
**Tujuan:** Memastikan semua fitur AI berjalan dengan benar sebelum diserahkan ke tim lain.

---

## 1. Persiapan (Lakukan Sekali)
- [ ] Buka terminal, masuk ke folder proyek.
- [ ] Jalankan server: `uvicorn src.main:app --reload`
- [ ] Buka browser: `http://localhost:8000/docs`
- [ ] Siapkan API Key (isi di `.env` bila perlu).

---

## 2. Tes Fitur Laporan (Kategori & Urgensi)
**Apa yang dilakukan:** Cek apakah AI bisa menebak kategori kerusakan dan urgensi dari teks.

- [ ] **Tes 1 - Kran air bocor**
  - Input: `{"teks": "Kran air kamar saya bocor sejak tadi malam"}`
  - Lihat respon: `kategori` harus `air`, `urgensi` harus `tinggi` atau `sedang`.
  - ✅ Benar jika kategori sesuai dengan kata kunci (air/listrik/furnitur).

- [ ] **Tes 2 - Lampu mati**
  - Input: `{"teks": "Lampu kamar mandi mati gak bisa nyala"}`
  - Lihat respon: `kategori` harus `listrik`.

- [ ] **Tes 3 - Input kosong**
  - Input: `{"teks": "   "}`
  - Lihat respon: status code `400` dengan pesan error `INPUT_TIDAK_VALID`.
  - ✅ Benar jika tidak crash (server tetap jalan).

---

## 3. Tes Fitur Intent (5 Kategori)
**Apa yang dilakukan:** Cek apakah AI bisa membedakan jenis pesan (info kos, laporan, tagihan, dll).

- [ ] **Tes 1 - Harga kos**
  - Input: `{"teks": "Berapa harga kamar per bulan?"}`
  - Lihat respon: `intent` harus `info_kos`.

- [ ] **Tes 2 - Mau lapor**
  - Input: `{"teks": "Kran air di kamar saya bocor"}`
  - Lihat respon: `intent` harus `laporan`.

- [ ] **Tes 3 - Tagihan**
  - Input: `{"teks": "Sudah transfer tapi belum dikonfirmasi"}`
  - Lihat respon: `intent` harus `tagihan`.

- [ ] **Tes 4 - Hubungi pemilik**
  - Input: `{"teks": "Nomor WA pemilik berapa?"}`
  - Lihat respon: `intent` harus `hubungi_pemilik`.

- [ ] **Tes 5 - Luar konteks**
  - Input: `{"teks": "Resep masakan rendang apa?"}`
  - Lihat respon: `intent` harus `luar_konteks`.

---

## 4. Tes Fitur Chatbot (RAG)
**Apa yang dilakukan:** Cek apakah AI bisa menjawab pertanyaan seputar kos dengan benar.

- [ ] **Tes 1 - Harga kamar**
  - Input: `{"pesan": "Berapa harga kamar?", "riwayat": []}`
  - Lihat respon: `jawaban` harus menyebut harga sewa (misal: Rp 800.000).
  - ✅ Benar jika `sumber` berisi `faq_1` atau `faq_harga`.

- [ ] **Tes 2 - Jam malam**
  - Input: `{"pesan": "Jam malam kos jam berapa?", "riwayat": []}`
  - Lihat respon: `jawaban` harus menyebut jam 22.00 WIB.

- [ ] **Tes 3 - Luar konteks (ditolak)**
  - Input: `{"pesan": "Siapa presiden Amerika?", "riwayat": []}`
  - Lihat respon: `ditolak` harus `true`, `jawaban` harus menolak dengan sopan.

---

## 5. Tes Fitur Prediksi (Risiko Tidak Memperpanjang)
**Apa yang dilakukan:** Cek apakah AI bisa memprediksi risiko penghuni tidak memperpanjang.

- [ ] **Tes 1 - Penghuni risiko tinggi**
  - Input:
    ```json
    {
      "penghuni": [{
        "id": "P001",
        "durasi_hunian": 5,
        "telat_bayar": 6,
        "total_keluhan": 8,
        "sisa_hari_kontrak": 10,
        "tipe_kamar": "AC",
        "harga_sewa": 1200000,
        "jumlah_perpanjangan_sebelumnya": 0
      }]
    }
    ```
  - Lihat respon: `risiko` harus `tinggi` atau `sedang`.

- [ ] **Tes 2 - Penghuni risiko rendah**
  - Input: sama seperti Tes 1, tapi `telat_bayar: 0`, `total_keluhan: 0`, `sisa_hari_kontrak: 60`.
  - Lihat respon: `risiko` harus `rendah`.

---

## 6. Tes Keamanan
**Apa yang dilakukan:** Cek apakah sistem menolak akses tidak sah.

- [ ] **Tes 1 - Tanpa API Key**
  - Kirim request ke `/api/v1/laporan` tanpa header `X-API-Key`.
  - Lihat respon: status code `401` (UNAUTHORIZED).
  - ✅ Benar jika ditolak.

- [ ] **Tes 2 - API Key salah**
  - Kirim request dengan header `X-API-Key: salah`.
  - Lihat respon: status code `401`.

---

## 7. Tes Rate Limit
**Apa yang dilakukan:** Cek apakah sistem membatasi spam request.

- [ ] Kirim lebih dari 10 request cepat ke `/health` dari IP yang sama.
- [ ] Lihat respon: setelah 10 request, status code `429` (KUOTA_HABIS).
- ✅ Benar jika sistem tidak crash.

---

## 8. Cara Cepat Cek Semua Tes
Jalankan unit test otomatis:
```bash
py -m pytest tests/ -q
```
Hasil harus: `7 passed` (atau lebih jika Anda menambah test).

---

## 9. Checklist Akhir Sebelum Serahkan ke Tim
- [ ] Semua tes di atas lulus (centang hijau).
- [ ] Tidak ada error `500` di log server.
- [ ] Swagger UI (`/docs`) bisa dibuka dari browser lain (bukan localhost).
- [ ] File `.env` sudah diisi dengan key yang benar (jangan commit ke git!).

**Catatan:** Jika ada yang gagal, catat di kolom "Catatan" dan perbaiki sebelum lanjut.