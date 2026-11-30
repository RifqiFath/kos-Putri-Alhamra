# PRD dan Checklist Jalur Next Gen AI Engineer, Tiga Model (A26-CS136)

Capstone Asah 2026, Kos Putri Alhamra. Jalur Next Gen AI Engineer (Fidi dan Yusuf). Disusun dari kolom Gen AI di Checklist Tech Stack, dokumen use case, dan Project Plan. Versi ini menggantikan PRD sebelumnya karena prediksi perpanjangan sewa kini dikerjakan jalur AI.

## Cara memakai

- Ganti ☐ menjadi ☑ saat tugas selesai. Tiap tugas dirancang 15 sampai 90 menit. Kalau terasa lebih lama, pecah lagi.
- Tag **MQ1 sampai MQ7** berarti Main Quest Gen AI sesuai urutan di checklist. Tag **SQa sampai SQl** berarti 12 Side Quest: a keseimbangan kelas, b peningkatan kinerja, c uji data uji, d model tambahan, e RAG, f klasifikasi intent, g prompt terstruktur, h penolakan di luar konteks, i kontrak API, j penanganan kegagalan, k kanal WhatsApp atau Telegram, l dokumentasi API yang dapat dicoba. **Bonus** berarti nilai tambah LLM open-source lokal.
- PJ: F = Fidi, Y = Yusuf, A = Anggita (Full-Stack), Ft = Fathin (Full-Stack), R = Rifqi (Data Science). Pembagian dan angka target adalah usulan, silakan sesuaikan.

## 1. PRD

### 1.1 Latar belakang dan masalah

Pak Yusuf menerima laporan kerusakan lewat WhatsApp yang mudah tertimbun, pertanyaan penghuni serta calon penyewa soal harga dan peraturan dijawab manual berulang kali, dan ia baru tahu penghuni tidak memperpanjang sewa mendekati atau setelah kontrak berakhir sehingga kamar lebih lama kosong. Data nyata penghuni tidak boleh dipakai, jadi seluruh data latih berupa dummy berlabel. Jalur AI membangun tiga model yang menjawab tiga masalah itu.

### 1.2 Tiga model utama

| Model | Masalah yang dijawab | Jenis | Masukan dan keluaran |
|---|---|---|---|
| Model 1: klasifikasi laporan | Laporan tertimbun dan tidak terurut | Dilatih sendiri (teks) | Teks laporan menjadi kategori, urgensi, keyakinan |
| Model 2: prediksi perpanjangan sewa | Pemilik terlambat tahu penghuni tidak memperpanjang | Dilatih sendiri (data tabular) | Data kontrak dan riwayat penghuni menjadi peluang tidak memperpanjang dan label risiko |
| Model 3: chatbot | Pertanyaan berulang dijawab manual | Intent dilatih sendiri, RAG dan generator memakai model pretrained dan API proprietary | Pesan menjadi jawaban, arahan, atau penolakan |

Pendukung: model intent (bagian dari Model 3), model embedding, vector database, API model generatif. Opsional: model sentimen (pengaman SQd) dan LLM open-source lokal (Bonus).

### 1.3 Tujuan

1. Seluruh 7 Main Quest dan 12 Side Quest terpenuhi dan punya bukti.
2. Tiga model online lewat satu layanan FastAPI yang dipanggil backend, bukan browser.
3. README cukup lengkap sehingga penilai tidak perlu bertanya.

### 1.4 Ruang lingkup

**Dikerjakan:** tiga model utama, model intent, RAG dengan API model proprietary, layanan FastAPI, penanganan kegagalan, chatbot WhatsApp, integrasi hasil prediksi ke halaman pemilik bersama Full-Stack, README.

**Tidak dikerjakan:** antarmuka web (Full-Stack), dasbor keuangan (Data Science), fine-tuning LLM, data asli penghuni, pembayaran atau integrasi bank, LLM lokal sebagai satu-satunya generator.

### 1.5 Arsitektur

```
Website React -> Backend Express (/api/v1) -> FastAPI Gen AI
                      |                        |-- /api/v1/laporan   Model 1 klasifikasi laporan
                      |                        |-- /api/v1/prediksi  Model 2 prediksi perpanjangan
                      |                        |-- /api/v1/intent    Model 3 bagian intent
                      |                        |-- /api/v1/chat      Model 3 bagian RAG: ChromaDB + embedding + API LLM
                      |                        `-- /api/v1/sentimen  opsional
                      `-> Database (riwayat chat, hasil klasifikasi, kontrak, pembayaran, laporan)
WhatsApp Cloud API -> webhook -> Backend -> alur yang sama dengan web
```

Backend Express memanggil FastAPI, mengarahkan pesan berdasarkan intent (intent tagihan butuh database), dan menghitung fitur prediksi dari database sebelum memanggil /prediksi.

### 1.6 Keputusan teknis (usulan)

| Kebutuhan | Pilihan | Catatan |
|---|---|---|
| Layanan serving | Python dengan FastAPI | Swagger otomatis di /docs |
| Klasifikasi teks (laporan, intent) | scikit-learn: TF-IDF dengan Logistic Regression dan Linear SVM | Opsional konfigurasi ketiga: IndoBERT bila waktu dan GPU Colab cukup |
| Prediksi tabular | scikit-learn: Logistic Regression dan Random Forest atau Gradient Boosting | Dibandingkan dengan baseline aturan |
| Preprocessing teks | Kamus normalisasi sendiri dan PySastrawi | Modul yang sama dipakai saat pelatihan dan serving |
| Preprocessing tabular | ColumnTransformer: imputasi, encoding, scaling | Disimpan di dalam pipeline model |
| Embedding | sentence-transformers model multibahasa yang mendukung bahasa Indonesia | Uji dulu dengan 5 kueri |
| Vector database | ChromaDB persisten | FAISS sebagai pengganti |
| Generator | API model proprietary (Gemini atau ChatGPT) | Cek kuota gratis terbaru. LLM lokal hanya Bonus |
| Deploy layanan | Hugging Face Spaces (Docker) atau Render | Layanan gratis bisa tidur |
| Pengujian | pytest dengan TestClient FastAPI | Kasus normal dan input tidak valid |
| Eksperimen | Google Colab atau Kaggle Notebook | Seed tetap, split disimpan |
| Rahasia | File .env dan secrets platform | .env masuk .gitignore, sediakan .env.example |

**Keputusan penting:**
1. Ketiga model utama diperlakukan sebagai model Main Quest. Masing-masing memakai pipeline evaluasi yang sama dan dibandingkan minimal 2 model dengan metrik sama.
2. Model prediksi dihitung sebagai model tambahan yang melengkapi solusi (SQd). Butir itu hanya memberi sentimen sebagai contoh ("misalnya"), jadi ini penafsiran. Kalau ragu, kerjakan WP12 (sentimen) sebagai pengaman.
3. Model intent dilatih dengan pipeline yang sama dengan Model 1, sehingga butir SQf yang menyebut model Main Quest dijadikan klasifikasi intent tidak ambigu.

### 1.7 Kebutuhan fungsional

| ID | Kebutuhan | Kriteria diterima | WP |
|---|---|---|---|
| FR1 | Klasifikasi laporan: teks menjadi kategori (air, listrik, furnitur, lainnya), urgensi (rendah, sedang, tinggi), keyakinan | F1 macro minimal 0,80 di data uji dummy. Keyakinan di bawah ambang ditandai perlu ditinjau | 4 |
| FR2 | Prediksi perpanjangan: data kontrak menjadi peluang tidak memperpanjang dan label risiko (tinggi atau rendah) | Recall kelas tidak memperpanjang minimal 0,70 dan F1 macro minimal 0,75 di data uji dummy. Data tidak lengkap diberi label data kurang tanpa skor | 5 |
| FR3 | Chatbot RAG menjawab info kos dari FAQ dan data kamar dengan gaya sopan | Minimal 24 dari 30 pertanyaan uji sesuai FAQ. Tidak tahu berarti diarahkan ke pemilik | 7 |
| FR4 | Penolakan pertanyaan di luar konteks | Minimal 9 dari 10 pertanyaan uji ditolak dengan sopan | 8 |
| FR5 | Klasifikasi intent: info kos, laporan, tagihan, hubungi pemilik, di luar konteks | F1 macro minimal 0,85. Keyakinan rendah memicu permintaan klarifikasi | 9 |
| FR6 | Layanan FastAPI online | Semua endpoint dapat dipanggil backend dari internet dan Swagger dapat dicoba | 6 |
| FR7 | Penanganan kegagalan | Tiap skenario gagal menghasilkan pesan jelas dan aplikasi tidak error | 10 |
| FR8 | Kanal WhatsApp | Pesan dari nomor uji dijawab sistem yang sama | 11 |
| FR9 | Hasil prediksi tampil di halaman pemilik | Daftar penghuni menampilkan label risiko dan dapat difilter | 14 |
| FR10 | Klasifikasi sentimen ulasan (opsional) | F1 macro minimal 0,85 dan hasil tampil di dasbor atau web | 12 |

### 1.8 Kebutuhan non-fungsional

- **Keamanan:** API key tidak pernah masuk repositori. Antar-layanan memakai header X-API-Key.
- **Privasi:** hanya data dummy berlabel. Log tidak menyimpan data pribadi.
- **Performa:** klasifikasi dan prediksi kurang dari 2 detik setelah layanan hangat, chat kurang dari 10 detik (usulan).
- **Reprodusibilitas:** seed tetap, requirements.txt dipin, indeks split disimpan.
- **Keterbacaan:** pesan error berbahasa Indonesia sederhana.

## 2. Kontrak API (draf untuk disepakati dengan Anggita)

Semua endpoint bertipe POST kecuali /health (GET) dan memakai header X-API-Key.

```json
POST /api/v1/laporan
{ "teks": "Kran air kamar 3 bocor sejak semalam" }
-> { "kategori": "air", "urgensi": "sedang", "keyakinan": 0.87, "perlu_ditinjau": false, "versi_model": "laporan-v1" }

POST /api/v1/prediksi
{ "penghuni": [ { "id": "P001", "lama_tinggal_bulan": 8, "jumlah_telat_bayar": 2, "rata_hari_telat": 3.5,
                  "jumlah_laporan": 4, "rata_hari_penyelesaian": 2.5, "sisa_kontrak_hari": 45,
                  "tipe_kamar": "AC", "harga_sewa": 1200000, "jumlah_perpanjangan_sebelumnya": 1 } ] }
-> { "hasil": [ { "id": "P001", "peluang_tidak_memperpanjang": 0.72, "label": "risiko_tinggi", "data_lengkap": true } ],
     "versi_model": "prediksi-v1" }
(bila ada field kosong: peluang null, label "data_kurang", data_lengkap false)

POST /api/v1/intent
{ "teks": "Berapa harga kamar yang pakai AC?" }
-> { "intent": "info_kos", "keyakinan": 0.93, "perlu_klarifikasi": false, "versi_model": "intent-v1" }

POST /api/v1/chat
{ "pesan": "Apakah ada jam malam?", "riwayat": [ { "peran": "user", "isi": "Halo" } ] }
-> { "jawaban": "...", "sumber": ["peraturan-kos#2"], "ditolak": false }
```

Format error seragam: `{ "error": { "kode": "KUOTA_HABIS", "pesan": "Layanan sedang sibuk, coba lagi nanti atau hubungi pemilik." } }`

| HTTP | Kode | Arti |
|---|---|---|
| 400 | INPUT_TIDAK_VALID | Teks kosong atau terlalu panjang, atau format data penghuni salah |
| 401 | KUNCI_TIDAK_VALID | API key salah atau tidak ada |
| 429 | KUOTA_HABIS | Batas kuota API model generatif tercapai |
| 502 | LAYANAN_AI_GAGAL | API model generatif atau model gagal |
| 504 | LAYANAN_AI_LAMBAT | Waktu tunggu habis |

## 3. Work package dan checklist rinci

### WP0. Persiapan (Minggu 1, F dan Y)

**Selesai bila:** repositori siap dan akun tersedia.

- ☐ 0.1 Salin 7 MQ dan 12 SQ ke bagian atas README sebagai daftar target (F, MQ1)
- ☐ 0.2 Buat struktur folder: notebooks, data, src, models, tests, docs (F)
- ☐ 0.3 Buat virtual environment, requirements.txt dengan versi dipin, .gitignore, .env.example (F)
- ☐ 0.4 Buat akun: Colab atau Kaggle, Hugging Face, penyedia API LLM, Meta Developer (Y)
- ☐ 0.5 Buat kerangka README dengan semua judul bagian dari WP15 (F)

### WP1. Kontrak API (Minggu 1, F, Y, A; SQi)

**Selesai bila:** dokumen kontrak disetujui Anggita sebelum coding endpoint.

- ☐ 1.1 Tulis daftar endpoint dan metode: /health, /laporan, /prediksi, /intent, /chat (SQi)
- ☐ 1.2 Tulis contoh request dan response tiap endpoint (SQi)
- ☐ 1.3 Tulis tabel kode error dan format body error (SQi)
- ☐ 1.4 Sepakati backend Express sebagai pengarah intent dan penghitung fitur prediksi (A)
- ☐ 1.5 Simpan sebagai docs/api-contract.md, commit, kirim ke Anggita (F)
- ☐ 1.6 Sepakati aturan: perubahan kontrak diumumkan di grup sebelum dikerjakan (F, A)

### WP2. Data dari tim Data Science (Minggu 1, F dan R)

**Selesai bila:** dataset diterima, diperiksa, dan sumbernya tercatat.

- ☐ 2.1 Sepakati kolom dan format file dengan Rifqi: laporan (id, teks, kategori, urgensi), intent (id, teks, intent), riwayat hunian (lihat WP5) (F)
- ☐ 2.2 Sepakati aturan label: kategori termasuk Lainnya, lima intent, satu kalimat aturan untuk intent laporan, definisi tidak memperpanjang (F, R)
- ☐ 2.3 Sepakati target ukuran dataset (usulan: laporan 400 baris, intent minimal 60 per intent, riwayat hunian 500 kontrak) (F, R)
- ☐ 2.4 Terima dataset v1 lalu cek nilai kosong, duplikat, dan panjang teks (F)
- ☐ 2.5 Catat sumber dan cara pembuatan dummy beserta keterbatasannya di README (F, MQ4)
- ☐ 2.6 Hitung dan plot jumlah data per kelas untuk tiap dataset (F, SQa)
- ☐ 2.7 Bila tidak seimbang, pilih penanganan (class weight, oversampling, atau augmentasi) dan jelaskan di README (F, SQa)

### WP3. Preprocessing teks (Minggu 1, F; MQ3)

**Selesai bila:** satu modul preprocess.py dipakai pelatihan dan serving untuk Model 1 dan intent.

- ☐ 3.1 Fungsi pembersihan: huruf kecil, hapus URL, emoji, dan simbol, rapikan spasi
- ☐ 3.2 Kamus normalisasi kata tidak baku (misalnya gk menjadi tidak)
- ☐ 3.3 Uji stopword dan stemming PySastrawi dengan dan tanpa, bandingkan F1
- ☐ 3.4 Atur TF-IDF (unigram dan bigram) di dalam pipeline scikit-learn
- ☐ 3.5 Tulis uji kecil dengan 5 contoh teks
- ☐ 3.6 Dokumentasikan setiap langkah di README (MQ3)

### WP4. Model 1: klasifikasi laporan (Minggu 1 sampai 2, F; MQ2, MQ6, SQa sampai SQc)

**Selesai bila:** model terbaik tersimpan dan tabel perbandingan masuk README.

- ☐ 4.1 Bagi data stratified 70/15/15 sebelum fitting vectorizer, simpan indeks split (SQc)
- ☐ 4.2 Baseline aturan kata kunci sebagai pembanding
- ☐ 4.3 Model A: TF-IDF dengan Logistic Regression
- ☐ 4.4 Model B: TF-IDF dengan Linear SVM
- ☐ 4.5 Opsional konfigurasi C: IndoBERT, hanya bila waktu cukup
- ☐ 4.6 Hitung metrik yang sama untuk semua model di data validasi: accuracy, precision, recall, F1 macro, matriks kebingungan (MQ6)
- ☐ 4.7 Lakukan GridSearchCV pada model terpilih, catat F1 sebelum dan sesudah (SQb)
- ☐ 4.8 Pilih model terbaik dan tulis alasan (F1 macro, kelas minoritas, kecepatan, ukuran) (MQ6)
- ☐ 4.9 Evaluasi sekali di data uji dan catat F1 per kelas dan macro (SQc)
- ☐ 4.10 Latih model urgensi dengan langkah dan metrik yang sama
- ☐ 4.11 Tentukan ambang keyakinan dari data validasi untuk penanda perlu ditinjau
- ☐ 4.12 Simpan artefak dengan joblib beserta metadata (versi, tanggal, metrik)
- ☐ 4.13 Tulis tabel perbandingan, alasan pemilihan, penanganan kelas, tuning, dan hasil uji di README (MQ6, SQa sampai SQc)

### WP5. Model 2: prediksi perpanjangan sewa (Minggu 1 sampai 2, F dan R; MQ2, MQ3, MQ6, SQa sampai SQd)

**Selesai bila:** model terbaik tersimpan, ambang risiko ditentukan, dan tabel perbandingan masuk README.

- ☐ 5.1 Sepakati definisi dengan Rifqi: satu baris adalah satu kontrak, label memperpanjang atau tidak memperpanjang saat kontrak berakhir (F, R)
- ☐ 5.2 Sepakati kolom fitur: lama_tinggal_bulan, jumlah_telat_bayar, rata_hari_telat, jumlah_laporan, rata_hari_penyelesaian, sisa_kontrak_hari, tipe_kamar, harga_sewa, jumlah_perpanjangan_sebelumnya (F, R)
- ☐ 5.3 Terima dataset riwayat hunian v1 dan cek nilai kosong, duplikat, nilai tidak masuk akal (mis. lama tinggal negatif)
- ☐ 5.4 Periksa kebocoran: pastikan tidak ada fitur yang baru diketahui setelah kontrak berakhir (SQc)
- ☐ 5.5 Cek keseimbangan label dan tangani bila timpang (class weight atau oversampling), jelaskan di README (SQa)
- ☐ 5.6 Bangun preprocessing tabular dengan ColumnTransformer: imputasi, encoding tipe kamar, scaling, di dalam pipeline (MQ3)
- ☐ 5.7 Bagi data stratified 70/15/15 sebelum fitting, simpan indeks split (SQc)
- ☐ 5.8 Baseline aturan sederhana (misalnya telat bayar berulang dan sisa kontrak singkat berarti berisiko) sebagai pembanding
- ☐ 5.9 Model A: Logistic Regression
- ☐ 5.10 Model B: Random Forest atau Gradient Boosting
- ☐ 5.11 Hitung metrik yang sama di validasi: precision, recall, F1 untuk kelas tidak memperpanjang, F1 macro, ROC-AUC, matriks kebingungan (MQ6)
- ☐ 5.12 Buat fitur tambahan (rasio telat bayar, laporan per bulan) dan ukur pengaruhnya (SQb)
- ☐ 5.13 Lakukan GridSearchCV atau RandomizedSearchCV pada model terpilih, catat sebelum dan sesudah (SQb)
- ☐ 5.14 Pilih model terbaik dan tulis alasan, dengan mengutamakan recall kelas tidak memperpanjang (MQ6)
- ☐ 5.15 Tentukan ambang risiko dari validasi dengan menimbang precision dan recall
- ☐ 5.16 Evaluasi sekali di data uji dan catat metrik (SQc)
- ☐ 5.17 Tangani data tidak lengkap: label data kurang tanpa skor
- ☐ 5.18 Simpan artefak joblib beserta metadata (versi, tanggal, metrik)
- ☐ 5.19 Tulis tabel perbandingan, penanganan kelas, tuning, hasil uji, dan keterbatasan (pola dummy buatan sendiri, sehingga metrik hanya memvalidasi alur) di README (MQ6, SQa sampai SQd)

### WP6. Layanan FastAPI (Minggu 2, F dan A; MQ7, SQi, SQl)

**Selesai bila:** endpoint online, dipanggil backend, dan /docs publik.

- ☐ 6.1 Susun struktur: main.py, schemas.py, routers, services, models
- ☐ 6.2 Buat skema Pydantic sesuai kontrak dengan validasi teks tidak kosong, batas panjang, dan batas jumlah penghuni per permintaan
- ☐ 6.3 Muat semua model saat startup, bukan tiap request
- ☐ 6.4 Buat endpoint /health, /api/v1/laporan, /api/v1/prediksi, /api/v1/intent
- ☐ 6.5 Pasang pemeriksaan X-API-Key dari environment dan batasi CORS
- ☐ 6.6 Seragamkan format error lewat exception handler
- ☐ 6.7 Tambahkan tag, deskripsi, dan contoh pada Swagger (SQl)
- ☐ 6.8 Tulis uji pytest untuk kasus normal dan input tidak valid, termasuk field penghuni yang kosong
- ☐ 6.9 Buat Dockerfile dengan versi dipin
- ☐ 6.10 Deploy ke Hugging Face Spaces atau Render dan isi secrets
- ☐ 6.11 Uji dari ponsel atau jaringan lain dengan curl dan buka /docs (MQ7, SQl)
- ☐ 6.12 Kirim URL dan API key ke Anggita lewat saluran aman, bukan repositori
- ☐ 6.13 Uji panggilan dari backend dan catat latensi (MQ7)
- ☐ 6.14 Siapkan prosedur pemanasan: panggil /health sebelum demo

### WP7. Model 3: chatbot RAG (Minggu 1 sampai 2, Y dan F; MQ5, SQe, SQg)

**Selesai bila:** /api/v1/chat menjawab dari sumber resmi dengan prompt terstruktur.

- ☐ 7.1 Kumpulkan sumber dari Pak Yusuf: FAQ, peraturan, harga dan tipe kamar, fasilitas, cara bayar (Y)
- ☐ 7.2 Bersihkan dan pecah teks 200 sampai 400 token dengan tumpang tindih, simpan metadata sumber (Y)
- ☐ 7.3 Pilih model embedding dan uji 5 kueri berbahasa Indonesia (Y, SQe)
- ☐ 7.4 Bangun ChromaDB persisten dan indeks seluruh potongan (Y, SQe)
- ☐ 7.5 Buat retriever top-k (3 sampai 4) dengan ambang kemiripan (Y, SQe)
- ☐ 7.6 Sambungkan API model proprietary, key di environment (Y, MQ5)
- ☐ 7.7 Tulis prompt sistem: persona, gaya bahasa sopan, hanya menjawab dari konteks, format jawaban (Y, SQg)
- ☐ 7.8 Tambahkan 3 contoh few-shot (Y, SQg)
- ☐ 7.9 Bila konteks tidak relevan, jawab tidak tahu dan arahkan hubungi pemilik (Y)
- ☐ 7.10 Buat endpoint /api/v1/chat dengan riwayat singkat dan batas token (Y, F)
- ☐ 7.11 Uji 30 pertanyaan FAQ dan catat jumlah jawaban yang sesuai (Y)
- ☐ 7.12 Ulangi 5 pertanyaan sama beberapa kali untuk memeriksa konsistensi gaya (Y, SQg)

### WP8. Penolakan di luar konteks (Minggu 2 sampai 3, Y; SQh)

**Selesai bila:** hasil uji 10 pertanyaan tertulis di README.

- ☐ 8.1 Rancang tiga lapis: intent di luar konteks, ambang kemiripan RAG, instruksi prompt
- ☐ 8.2 Tulis kalimat penolakan yang sopan dan arahkan balik ke topik kos
- ☐ 8.3 Siapkan minimal 10 pertanyaan: umum, politik, kode, topik dekat tapi di luar kos, dan upaya abaikan instruksi
- ☐ 8.4 Jalankan dan catat tabel: pertanyaan, jawaban, lolos atau tidak
- ☐ 8.5 Perbaiki prompt atau ambang untuk yang gagal, lalu ulangi
- ☐ 8.6 Tulis tabel hasil di README

### WP9. Klasifikasi intent dan pengarahan (Minggu 2 sampai 3, Y, F, A; MQ2, MQ6, SQa sampai SQc, SQf)

**Selesai bila:** model intent tersimpan dan lima intent mengarah ke alur yang benar dari web.

- ☐ 9.1 Pastikan dataset intent bervariasi: bahasa sehari-hari, salah ketik, pesan ambigu, pesan campuran (R)
- ☐ 9.2 Jalankan pipeline WP3 dan WP4 untuk intent dengan kode yang sama (Y)
- ☐ 9.3 Bandingkan minimal 2 model dengan metrik yang sama (Y, MQ6)
- ☐ 9.4 Cek keseimbangan kelas, tuning, dan F1 di data uji (Y, SQa sampai SQc)
- ☐ 9.5 Tentukan ambang: keyakinan rendah berarti bot meminta klarifikasi (Y)
- ☐ 9.6 Tambahkan endpoint /api/v1/intent ke layanan (Y, F)
- ☐ 9.7 Tulis peta pengarahan: info kos ke RAG, laporan ke tautan form, tagihan ke database, hubungi pemilik ke tautan WhatsApp, di luar konteks ke penolakan (Y, SQf)
- ☐ 9.8 Pastikan backend memanggil /intent lalu memilih penanganan (A)
- ☐ 9.9 Uji 5 pesan per intent dari web dan pastikan riwayat chat tersimpan di database (Y, A)

### WP10. Penanganan kegagalan (Minggu 3, F dan Y; SQj)

**Selesai bila:** tiap skenario gagal teruji dengan pesan jelas.

- ☐ 10.1 Daftar skenario: input kosong atau sangat panjang, data penghuni tidak lengkap, API LLM lambat, kuota habis, API error, model tidak termuat, vector database kosong
- ☐ 10.2 Tambahkan batas waktu dan ulang otomatis maksimal 2 kali dengan jeda
- ☐ 10.3 Tulis pesan pengguna per kasus dalam bahasa Indonesia sederhana
- ☐ 10.4 Saat kuota habis, tampilkan pesan jelas dan tautan hubungi pemilik
- ☐ 10.5 Catat error di log tanpa data pribadi
- ☐ 10.6 Uji tiap skenario: key salah, input 5000 karakter, layanan dimatikan, penghuni dengan field kosong
- ☐ 10.7 Masukkan tabel skenario dan pesan ke README

### WP11. Kanal WhatsApp (Minggu 3, Y; SQk)

**Selesai bila:** pesan dari nomor uji dijawab. Ini yang pertama dikorbankan bila waktu sempit.

- ☐ 11.1 Buat aplikasi di Meta Developer dan aktifkan WhatsApp
- ☐ 11.2 Catat nomor uji gratis dan daftarkan nomor penerima uji
- ☐ 11.3 Siapkan webhook publik dan verifikasi tokennya
- ☐ 11.4 Teruskan pesan masuk ke alur intent yang sama dengan web
- ☐ 11.5 Kirim balasan lewat Cloud API
- ☐ 11.6 Uji 5 pesan dan ambil tangkapan layar
- ☐ 11.7 Tulis cara kerja dan batasan penerima uji di README
- ☐ 11.8 Cadangan: bot Telegram bila WhatsApp terhambat

### WP12. Model sentimen (opsional, pengaman SQd; Minggu 3, Y dan F)

**Selesai bila:** hasil sentimen tampil di dasbor atau web tim. Kerjakan bila model prediksi dianggap kurang memenuhi SQd.

- ☐ 12.1 Minta Rifqi menyiapkan ulasan penghuni dummy berlabel positif dan negatif
- ☐ 12.2 Jalankan pipeline yang sama, bandingkan minimal 2 model dengan metrik sama (MQ6)
- ☐ 12.3 Cek keseimbangan kelas dan F1 di data uji (SQa, SQc)
- ☐ 12.4 Buat endpoint /api/v1/sentimen dan masukkan ke kontrak
- ☐ 12.5 Sepakati tempat tampil dengan Rifqi atau Anggita dan tampilkan persentase positif dan negatif
- ☐ 12.6 Tulis bagian sentimen dan keterbatasannya di README

### WP13. LLM open-source lokal (Bonus, hanya bila semua MQ dan SQ lain selesai)

**Selesai bila:** generator bisa dialihkan lewat environment dan dapat diakses tim web.

- ☐ 13.1 Pilih SLM kecil yang muat di laptop dan jalankan lokal
- ☐ 13.2 Bungkus sebagai generator yang bisa dipilih lewat variabel environment
- ☐ 13.3 Buka akses publik sementara agar bisa dipanggil backend
- ☐ 13.4 Bandingkan dengan API proprietary pada 10 pertanyaan dan catat
- ☐ 13.5 Jadikan hanya sebagai opsi, bukan satu-satunya jalur, karena laptop harus menyala saat demo

### WP14. Integrasi prediksi ke web (Minggu 3, F, A, Ft, R; FR9)

**Selesai bila:** halaman pemilik menampilkan label risiko dari model.

- ☐ 14.1 Pastikan skema database menyimpan tanggal mulai dan akhir kontrak, jatuh tempo dan tanggal bayar, tanggal laporan dan tanggal selesai (A, R)
- ☐ 14.2 Backend menghitung fitur dari database dan memanggil /api/v1/prediksi (A)
- ☐ 14.3 Rancang tampilan: daftar penghuni dengan label risiko, filter risiko, penjelasan singkat label (Ft)
- ☐ 14.4 Tampilkan label data kurang dan pesan jelas bila layanan gagal (Ft, F)
- ☐ 14.5 Uji dengan data dummy: penghuni risiko tinggi, rendah, dan data kosong (F)
- ☐ 14.6 Sepakati dengan Rifqi apakah ringkasan jumlah penghuni berisiko tampil juga di dasbor (R)
- ☐ 14.7 Catat latensi untuk daftar 20 penghuni

### WP15. README (Minggu 3 sampai 4, F dan Y; MQ1, MQ3, MQ4, MQ6)

**Selesai bila:** setiap butir MQ dan SQ bisa ditunjuk ke bagian README.

- ☐ 15.1 Masalah yang diselesaikan tiap model: konteks, input, output, mengapa dibutuhkan (MQ1)
- ☐ 15.2 Tabel sumber: dataset (dummy dan cara pembuatan), library dengan versi, API, model pretrained (MQ4)
- ☐ 15.3 Preprocessing teks dan tabular (MQ3)
- ☐ 15.4 Tabel perbandingan model dan alasan, keseimbangan kelas, tuning, hasil uji untuk Model 1, Model 2, dan intent (MQ6, SQa sampai SQc)
- ☐ 15.5 Model prediksi sebagai model tambahan, dengan keterbatasan data dummy (SQd)
- ☐ 15.6 RAG, prompt, dan tabel uji 10 pertanyaan di luar konteks (SQe, SQg, SQh)
- ☐ 15.7 Tabel penanganan kegagalan (SQj)
- ☐ 15.8 Tautan /docs, cara menjalankan lokal, daftar variabel environment tanpa nilai (SQl)
- ☐ 15.9 Kanal WhatsApp (SQk) dan sentimen bila dikerjakan
- ☐ 15.10 Keterbatasan dan langkah lanjut
- ☐ 15.11 Periksa semua tautan, ejaan, dan tampilan

### WP16. Integrasi dan penutupan (Minggu 3 sampai 4, F, Y, A)

**Selesai bila:** semua audit di bagian 5 terisi.

- ☐ 16.1 Jalankan skenario end-to-end bersama tim Full-Stack
- ☐ 16.2 Kirim 20 request berturut-turut ke tiap endpoint dan catat latensi
- ☐ 16.3 Uji dari ponsel di jaringan berbeda
- ☐ 16.4 Perbaiki temuan dari uji dan feedback Pak Yusuf yang terkait AI
- ☐ 16.5 Beri tag git versi final dan catat metrik akhir
- ☐ 16.6 Periksa riwayat git agar tidak ada key atau data pribadi
- ☐ 16.7 Isi audit Main Quest dan Side Quest

## 4. Jadwal

| Minggu | Fokus | Target akhir minggu |
|---|---|---|
| 1 (November 2026) | WP0, WP1, WP2, WP3, awal WP4 dan WP5 (5.1 sampai 5.7), WP7.1 sampai 7.3, kerangka README | Kontrak API disetujui, dataset v1 diterima, preprocessing dan baseline siap |
| 2 (November 2026) | WP4, WP5, WP6, WP7, awal WP8 dan WP9 | Tiga endpoint model online, chatbot menjawab pertanyaan uji |
| 3 (Desember 2026) | WP9, WP10, WP11, WP14, WP8 final, WP12 bila perlu, WP15 awal | Alur utama berjalan dari web, termasuk chatbot dan prediksi |
| 4 (Desember 2026) | WP15, WP16, perbaikan, WP13 bila sempat | Semua audit terisi |

## 5. Audit akhir

### Main Quest

| Status | Butir | Bukti | WP |
|---|---|---|---|
| ☐ | MQ1 Masalah yang diselesaikan model dijelaskan di README | Bagian Masalah di README | 15 |
| ☐ | MQ2 Model AI sesuai keadaan data dari tim DS | Notebook dan dataset dari Rifqi | 4, 5, 9 |
| ☐ | MQ3 Preprocessing sebelum masuk model | preprocess.py, pipeline tabular, dan README | 3, 5 |
| ☐ | MQ4 Sumber setiap item dicantumkan di README | Tabel sumber | 2, 15 |
| ☐ | MQ5 Fitur generatif dengan API model proprietary | Chatbot berjalan | 7 |
| ☐ | MQ6 Bandingkan minimal 2 model, tabel dan alasan di README | Tabel perbandingan untuk tiap model | 4, 5, 9 |
| ☐ | MQ7 REST API FastAPI online yang dipanggil backend | URL /docs dan log panggilan | 6 |

### Side Quest

| Status | Butir | Bukti | WP |
|---|---|---|---|
| ☐ | SQa Keseimbangan kelas diperiksa dan ditangani, dijelaskan di README | Grafik dan penjelasan | 2, 4, 5, 9 |
| ☐ | SQb Teknik peningkatan kinerja, pengaruhnya di README | F1 sebelum dan sesudah tuning dan feature engineering | 4, 5, 9 |
| ☐ | SQc Uji di data uji dengan metrik sesuai, hasil di README | F1 per kelas dan macro, recall kelas tidak memperpanjang | 4, 5, 9 |
| ☐ | SQd Model tambahan yang melengkapi solusi, hasil tampil | Model prediksi tampil di halaman pemilik (sentimen sebagai pengaman) | 5, 14, 12 |
| ☐ | SQe Sistem RAG: generator, embedding, vector database | Kode dan uji 30 pertanyaan | 7 |
| ☐ | SQf Klasifikasi intent minimal 4 intent yang mengarahkan alur | Model intent dan uji 5 intent | 9 |
| ☐ | SQg Prompt terstruktur dengan template dan few-shot | Prompt dan uji konsistensi | 7 |
| ☐ | SQh Penolakan di luar konteks, uji minimal 10 pertanyaan di README | Tabel hasil | 8 |
| ☐ | SQi Kontrak API disepakati sebelum pengembangan | docs/api-contract.md dan riwayat commit | 1 |
| ☐ | SQj Kegagalan dan kuota ditangani dengan pesan jelas | Tabel skenario dan hasil uji | 10 |
| ☐ | SQk Terintegrasi ke WhatsApp atau Telegram | Tangkapan layar percakapan | 11 |
| ☐ | SQl Dokumentasi API yang dapat dicoba | Halaman /docs publik | 6 |
| ☐ | Bonus LLM open-source lokal sebagai generator, dapat diakses tim web | Uji dari backend | 13 |

## 6. Risiko dan cadangan

| Risiko | Cadangan |
|---|---|
| Fidi memegang dua model teks dan tabular plus FastAPI sehingga beban Minggu 2 terlalu berat | Yusuf membantu kerangka FastAPI dan modul preprocessing. Mulai WP5 di Minggu 1 selagi menunggu dataset |
| Kuota API LLM habis atau lambat | Pindah ke penyedia lain atau model open-source. Bukan pencarian FAQ tanpa LLM, karena itu tidak memenuhi MQ5 |
| Layanan gratis tidur saat demo | Panggil /health beberapa menit sebelum demo dan siapkan rekaman |
| Dataset dummy terlambat atau kurang bervariasi | Buat contoh sendiri untuk uji awal dan minta Rifqi menambah variasi |
| Dataset riwayat hunian dibuat dari aturan, sehingga model hanya mempelajari aturan itu | Tulis keterbatasan di README, jangan klaim akurasi dunia nyata, dan validasi dengan beberapa contoh asli yang diizinkan Pak Yusuf |
| Skema database tidak menyimpan tanggal yang dibutuhkan fitur prediksi | Sepakati kolom tanggal di WP14.1 sebelum Anggita membuat skema final |
| Waktu tidak cukup untuk semua Side Quest | Korbankan berurutan: WhatsApp, Bonus LLM lokal, IndoBERT. Main Quest tidak boleh dikorbankan |
| Webhook WhatsApp butuh URL publik yang stabil | Pakai URL backend yang sudah deploy |

## 7. Hal yang perlu disinkronkan dengan Project Plan dan tim

1. **Penanggung jawab prediksi** di Project Plan (baris prediksi dan jadwal) perlu diubah dari Rifqi menjadi Fidi sebagai penanggung jawab dengan Rifqi sebagai pendamping data. Rifqi tetap menyediakan dataset riwayat hunian dan menentukan definisi label.
2. **Kolom Data Science** di checklist juga punya bagian Model Prediksi untuk Fitur Aplikasi. Kalau model ini dikerjakan jalur AI, tanyakan ke mentor apakah tetap dihitung di jalur Data Science, atau biarkan Rifqi ikut membangun bersama agar kedua jalur punya buktinya.
3. **Kontrak API** perlu memasukkan /prediksi dan /chat bersama Anggita. Sentimen hanya bila WP12 dikerjakan.
4. **Skema database** perlu menyimpan data kontrak, pembayaran, dan laporan lengkap dengan tanggal (WP14.1).
5. **Backend Express** sebagai pengarah intent dan penghitung fitur prediksi harus dikonfirmasi Anggita.
6. **Perbandingan 2 model** di Project Plan berlaku untuk tiga model, bukan hanya klasifikasi laporan. Perbarui baris terkait.
7. **Webhook WhatsApp** butuh URL publik, jadi koordinasikan dengan Anggita atau tempatkan di FastAPI.

## 8. Definisi 100% selesai

- ☐ Seluruh 7 MQ dan 12 SQ pada audit berstatus ☑ dengan bukti.
- ☐ Semua endpoint dan /docs dapat dibuka publik dari ponsel.
- ☐ README final lengkap dan semua tautannya berfungsi.
- ☐ Tidak ada API key atau data pribadi di repositori.
- ☐ Repositori diberi tag versi final dan metrik akhir tercatat.
- ☐ Demo bersama Pak Yusuf selesai dan feedback terkait AI sudah ditindaklanjuti.

## 9. Rujukan resmi

Cek versi terbaru sebelum mengikuti langkah teknis.

- FastAPI: https://fastapi.tiangolo.com
- scikit-learn: https://scikit-learn.org
- ChromaDB: https://docs.trychroma.com
- sentence-transformers: https://www.sbert.net
- Hugging Face Spaces: https://huggingface.co/docs/hub/spaces
- WhatsApp Cloud API: https://developers.facebook.com/docs/whatsapp/cloud-api
