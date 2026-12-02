# 

# 

# Asah 2026 

# *Capstone Project*

# *Project Plan*

 

# 

**Dokumen Project Plan**  
**Asah 2026 led by Dicoding supported by GoTo**

**ID Tim Capstone Project:** A26-CS136

**Nama UMKM:** Kos Putri Alhamra

**Bidang UMKM:** Properti/Kos

**Judul Use Case:** Optimalisasi Pengelolaan Operasional dan Keuangan Usaha Kos Putri Alhamra 

**Tautan Dokumen Use Case:** [Template Interview dan Use Case UMKM \- Google Dokumen](https://docs.google.com/document/d/1XaXVRVq3vsbX2T-AVtn7sgU2B9qyakXkbajcAdVhMKQ/edit?tab=t.0#heading=h.zby7vovi0hmg) 

**Daftar Anggota:**

1. FS308B6Y0586 – Fathin Ahmad Zidan – AI Full-Stack Developer – **Aktif**

2. FS308B6X0203 – Anggita Natarina – AI Full-Stack Developer  – **Aktif**

3. FS308B6X1698 – Syifa 'Alin Anufy – AI Full-Stack Developer  – **Aktif**

4. DS308B6Y1251 – Muhammad Rifqi Fathurrahman – Data Science Specialist  – **Aktif**

5. AE308B6Y0060 – Afdhal Fidi Ansori – Next Gen AI-Engineer – **Aktif**

6. AE308B6Y1804 – Yusuf Budiawan Azri – Next Gen AI-Engineer  – **Aktif**

1. # **Ringkasan Eksekutif**

Kos Putri Alhamra adalah usaha sewa kamar kos berperabot milik Pak Yusuf di sekitar kampus UNRI, UIN, dan STIFAR, Pekanbaru. Pemilik tidak selalu berada di lokasi dan bergantung pada penjaga kos. Laporan kerusakan fasilitas (air, listrik, furnitur) masuk lewat chat WhatsApp yang mudah tertimbun, progres perbaikan sulit dipantau, dan dokumentasinya minim. Pencatatan keuangan juga masih manual lewat Excel dan Notes HP. Akibatnya perbaikan lambat, kenyamanan penghuni terganggu, dan kamar lebih lama siap disewakan kembali.

Solusi yang dibuat adalah website pengelolaan operasional kos untuk penghuni, penjaga kos, dan pemilik. Fitur utamanya:

1. Pelaporan kerusakan fasilitas dan pemantauan perbaikan dengan foto sebelum dan sesudah  
2. Klasifikasi otomatis laporan berdasarkan jenis kerusakan dan urgensi dengan AI  
3. Pencatatan keuangan (bukti bayar, pemasukan, pengeluaran) dengan ringkasan, dasbor, serta temuan dan rekomendasi dari data  
4. Pengingat tagihan sewa  
5. Chatbot asisten virtual untuk informasi pelayanan  
6. Prediksi kemungkinan perpanjangan sewa penghuni  
7. Landing page informasi dan promosi kos

Karena data nyata terbatas dan data penghuni bersifat sensitif, pengembangan dan pelatihan model memakai data dummy yang diberi label jelas.

Manfaat yang diharapkan adalah pemilik dapat memantau laporan dan perbaikan kapan saja, laporan tidak lagi tertimbun, dokumentasi lebih terstruktur, dan keuangan lebih tertata serta pemilik mendapat temuan dan rekomendasi dari data operasional yang mudah dipahami. Hasil capstone berupa prototype untuk demonstrasi dan validasi, belum untuk operasional produksi.

2. # **Cakupan Proyek dan Hasil Kerja**

Tuliskan fitur dan hasil kerja berdasarkan use case, termasuk pengolahan data, model AI, integrasi aplikasi, pengujian, dan dokumentasi. Dahulukan pekerjaan wajib sebelum fitur tambahan. Untuk setiap pekerjaan, jelaskan tanda pekerjaan selesai dan penanggung jawabnya. Pastikan seluruh anggota memiliki tugas yang jelas. Baris contoh berikut dapat diganti sesuai proyek tim.

Alur penggunaan utama: Penghuni atau penjaga kos membuat laporan kerusakan dengan deskripsi dan foto → sistem mengelompokkan jenis kerusakan dan urgensinya → pemilik melihat daftar laporan dan memantau status penanganan → penjaga mengunggah foto sebelum dan sesudah perbaikan → pemilik memeriksa hasilnya. Di sisi keuangan penghuni mengunggah bukti bayar → Pemilik memverifikasi → pemasukan tercatat otomatis → pemilik mencatat pengeluaran → sistem menampilkan ringkasan pemasukan, pengeluaran, dan saldo bersih.

| Fitur / hasil kerja | Wajib / tambahan | Indikator Keberhasilan | Penanggung jawab |
| ----- | ----- | ----- | ----- |
| Pelaporan kerusakan fasilitas oleh penghuni atau penjaga (deskripsi dan foto kondisi awal) | Wajib | Laporan dan foto tersimpan serta muncul di daftar pemilik tanpa lewat WhatsApp. | Syifa ‘Alin Anufy / FS |
| Pemantauan perbaikan dan pemeliharaan dengan dokumentasi (status, tanggal dan jam, daftar pekerjaan, foto sebelum dan sesudah) | Wajib | Status berubah Diterima, Diproses, Selesai. Dokumentasi tampil di detail laporan dan pemilik dapat menandai hasil diterima. | Syifa ‘Alin Anufy / FS |
| Pencatatan transaksi keuangan (unggah bukti bayar, verifikasi pemilik, pemasukan otomatis, pengeluaran, riwayat transaksi) | Wajib | Transaksi dapat disimpan dan muncul di riwayat dengan nominal yang sesuai. Bukti bayar dapat ditolak pemilik sehingga muncul notifikasi beserta alasannya di halaman penghuni. | Anggita Natarina / FS |
| Pengingat tagihan sewa | Wajib | Tagihan jatuh tempo dan terlambat tampil bagi pemilik, penghuni melihat tagihannya, dan pengingat dapat dikirim sebagai notifikasi dalam aplikasi. | Anggita Natarina / FS |
| Klasifikasi otomatis laporan (kategori dan urgensi) dengan preprocessing teks dan perbandingan minimal 2 model | Wajib | Laporan terkelompok ke kategori dan urgensi yang sesuai lalu diteruskan ke pemilik. Tabel perbandingan model dengan metrik sama dan alasan pemilihan ada di README. | Yusuf Budiawan Azri / AE |
| Layanan model dengan FastAPI yang online, dipanggil backend, kontrak API disepakati sebelum pengembangan | Wajib | Backend memanggil endpoint online dan menerima hasil klasifikasi. Dokumentasi Swagger dapat dicoba langsung. | Afdhal Fidi Ansori / AE |
| Chatbot asisten virtual dengan API model generatif proprietary | Wajib | Pertanyaan terjawab sesuai informasi resmi kos, dan yang tidak bisa dijawab diarahkan ke pemilik atau penjaga lewat tautan WhatsApp berisi pertanyaan tersebut. | Yusuf Budiawan Azri / AE |
| Prediksi kemungkinan perpanjangan sewa | Wajib | Penghuni yang berpotensi tidak memperpanjang teridentifikasi lewat skor risiko di halaman pemilik sebelum kontrak berakhir. | Afdhal Fidi Ansori / AE |
| Ringkasan keuangan dan dasbor dengan filter, terintegrasi di website | Wajib | Angka sesuai data transaksi dan dasbor tampil di web dengan filter yang berfungsi. | Muhammad Rifqi Fathurrahman/ DS Fathin Ahmad Zidan A / FS Anggita Natarina / FS |
| Data wrangling dan analisis: pertanyaan bisnis, gathering, assessing, cleaning, EDA, serta temuan dan rekomendasi | Wajib | Peran data dalam solusi dijelaskan, tiga sampai empat pertanyaan bisnis terjawab di notebook terdokumentasi, validasi data dilakukan, dan minimal 3 temuan dengan rekomendasi tampil di dasbor. | Muhammad Rifqi Fathurrahman/ DS |
| Dataset dummy berlabel dan penyediaan data untuk tim lain (CSV, data dictionary, petunjuk penggunaan) | Wajib | Tim Gen AI dan FS dapat memakai data hanya dari dokumentasi. Dummy diberi label beserta cara pembuatannya. | Muhammad Rifqi Fathurrahman/ DS |
| Landing page informasi dan promosi kos | Wajib | Harga, tipe, jumlah, status kamar, dan foto tampil di ponsel dan desktop. Foto dipublikasikan dengan persetujuan pemilik. | Fathin Ahmad Zidan A / FS |
| Desain UI/UX, antarmuka tiga peran, umpan balik aksi (berhasil, gagal, sedang diproses), dan panduan penggunaan di aplikasi | Wajib | Setiap aksi punya indikator yang jelas dan antarmuka mudah dipakai pemilik. | Fathin Ahmad Zidan A / FS |
| Autentikasi dan hak akses per peran | Wajib | Tiap peran hanya melihat menu dan data sesuai perannya. | Syifa ‘Alin Anufy / FS Fathin Ahmad Zidan / FS |
| Deploy online ke layanan gratis (frontend, backend, database, layanan model) | Wajib | Aplikasi dapat dibuka publik lewat browser di ponsel dan desktop. | Fathin Ahmad Zidan / FS Anggita Natarina / FS Afdhal Fidi Ansori / AE |
| Dokumentasi: README per learning path (masalah yang diselesaikan, preprocessing, sumber data dan library, perbandingan model, hasil uji), panduan penggunaan, catatan hasil uji | Wajib | Setiap item checklist dapat ditunjuk buktinya di README atau aplikasi. | Seluruh anggota |
| Arsitektur dan keandalan web: React dengan Vite, Express dengan URL /api/v1, Axios, Joi, framework CSS, layanan Gen AI hanya lewat backend, riwayat hasil Gen AI di database | Tambahan | Frontend dan backend terpisah, input tidak valid ditolak, riwayat klasifikasi dan chat tersimpan. |  Seluruh anggota FS |
| Peningkatan model klasifikasi (laporan dan intent): cek keseimbangan kelas, penyetelan hyperparameter, uji pada data uji dengan F1 | Tambahan | Pengaruh tiap teknik dan hasil F1 dicatat di README. | Yusuf  Budiawan Azri / AE |
| Chatbot RAG (embedding dan vector database), klasifikasi intent minimal 4 intent, prompt terstruktur, penolakan pertanyaan di luar konteks | Tambahan | Pesan diarahkan sesuai intent (intent laporan kerusakan diarahkan ke halaman form laporan), F1 model intent dicatat, dan 10 pertanyaan di luar konteks diuji dengan hasil di README. | Afdhal Fidi Ansori / AE |
| Chatbot di WhatsApp lewat nomor uji gratis WhatsApp Cloud API | Tambahan | Pertanyaan lewat WhatsApp dijawab oleh sistem yang sama. | Yusuf Budiawan Azri / AE |
| Peningkatan prediksi: feature engineering, perbandingan model, uji pada data uji tanpa kebocoran | Tambahan | Pengaruh feature engineering dan hasil perbandingan model tercatat. | Afdhal Fidi Ansori / AE |

Yang tidak dikerjakan: Fitur pemanggilan jasa perawatan dan perbaikan, integrasi dengan bank atau payment gateway, penggunaan data keuangan dan data pribadi penghuni yang asli, pembuatan aplikasi seluler, dukungan untuk multi-kos, serta model tambahan klasifikasi sentimen dan LLM open-source lokal (dikerjakan apabila seluruh pekerjaan selesai lebih awal).

Hasil akhir yang dikumpulkan: Website prototype yang dapat diakses online dan didemonstrasikan, kode sumber di GitHub, model klasifikasi laporan, model intent chatbot, dan model prediksi perpanjangan beserta catatan evaluasinya, dataset dummy beserta data dictionary, notebook analisis data, README per learning path, panduan singkat penggunaan, serta catatan hasil pengujian dan feedback dari Pak Yusuf.

Perubahan dari use case: Masalah utama, pengguna, dan alur utama MVP tidak berubah. Ada empat penambahan yang tidak tercantum pada cakupan MVP di use case:

1. **Chatbot.** Menjawab pertanyaan harga dan peraturan secara manual lewat WhatsApp adalah proses berulang yang disampaikan Pak Yusuf.   
2. **Prediksi perpanjangan sewa.** Mendukung tujuan use case agar kamar lebih cepat siap disewakan kembali. Data laporan kerusakan dan pembayaran dipakai untuk memberi pemilik peringatan dini tentang penghuni yang berpotensi tidak memperpanjang. Hubungan antara keluhan, keterlambatan bayar, dan keputusan tidak memperpanjang adalah asumsi tim, bukan fakta dari UMKM.  
3. **Temuan dan rekomendasi dari analisis data.** Memperluas ringkasan keuangan sederhana agar pemilik mendapat insight yang mudah dipahami.  
4. **Klasifikasi intent chatbot dan riwayat hasil AI di database.** Mengarahkan pesan chatbot ke alur yang tepat (info kos, laporan, tagihan, hubungi pemilik, di luar konteks) dan memenuhi checklist teknis.  
 


3. # **Jadwal Pengerjaan**

Buat jadwal sesuai periode pengerjaan program. Pilih salah satu format: tabel di bawah, Gantt chart, atau format jadwal lain yang mudah dibaca. Jadwal harus memuat waktu pengerjaan, pekerjaan, hasil yang ditargetkan, dan penanggung jawab. Jika menggunakan format lain, ganti tabel dengan gambar jadwal yang terbaca atau tautan yang dapat diakses asesor.

Masukkan waktu untuk membuat fitur, menghubungkan bagian-bagian aplikasi, menguji, memperbaiki masalah, dan menulis dokumentasi. Mulai pengujian sejak fitur dikembangkan. Targetkan alur utama berjalan pada akhir minggu ketiga; minggu keempat untuk pengujian menyeluruh, perbaikan, dan dokumentasi.

| Waktu | Pekerjaan | Hasil yang ditargetkan | Penanggung jawab |
| ----- | ----- | ----- | ----- |
| Minggu 1 20 November 2026 \- 26 November 2026 | Sepakati stack dan kontrak API (endpoint, format request dan response, kode error) antar FS, AI, dan DS. Setup GitHub dan papan tugas; mockup Figma dan design system. | Stack dan kontrak API tertulis, repositori siap. | Fathin Ahmad Zidan / FS |
|  | ERD, skema database, autentifikasi backend (login per peran, hak akses, reset password pemilik); tabel dan mulai modul pelaporan ; kerangka backend (/api/v1, Joi, format error seragam)  | Skema final, login per peran berjalan, tabel siap pakai. Kerangka backend siap dipakai. | Anggita Natarina / FS Syifa ‘Alin Anufy / FS |
|  | Tabel keuangan, tagihan, dan notifikasi; mulai modul transaksi; deploy awal backend dan database, uji batas free tier. | Tabel siap pakai dan URL publik hidup. | Anggita Natarina / FS |
|  | Rumuskan pertanyaan bisnis dan peran data. Buat dataset dummy v1 dan data dictionary. Minta data kamar dan bahan FAQ dari Pak Yusuf. | Dataset v1 dan dokumen FAQ siap. | Muhammad Rifqi Fathurrahma / DS |
|  | Deploy awal frontend dan koneksi ke backend. | Frontend publik terhubung ke backend. | Fathin Ahmad Zidan / FS |
|  | Preprocessing teks dan baseline klasifikasi. | Pipeline preprocessing dan metrik baseline. | Yusuf Budiawan Azri / AE |
|  | Deploy FastAPI dengan model sederhana dan uji batas tier gratis | Endpoint dummy online. | Afdhal Fidi Ansori / AE |
| Minggu 2 27 November \- 3 Desember 2026 | Endpoint Kelola Hunian  | Endpoint berjalan, input tidak valid ditolak. | Anggita Natarina / FS |
|  | Modul pelaporan dan pemantauan perbaikan (upload foto, status, timestamp, foto sebelum dan sesudah, tanda hasil diterima) | Modul online dengan data di database.  |  Syifa ‘Alin Anufy / FS |
|  | Modul transaksi dengan Joi (bukti bayar, verifikasi setuju atau tolak dengan alasan, pemasukan otomatis, pengeluaran, riwayat) dan notifikasi penolakan pada halaman penghuni. | Transaksi tersimpan dan notifikasi penolakan tampil di penghuni. | Anggita Natarina / FS |
|  | Pengingat tagihan dengan Joi (status jatuh tempo dan terlambat lewat job harian, notifikasi ke penghuni) | Tagihan terlambat tampil dengan nama dan nominal yang benar di halaman pemilik dan penghuni. | Anggita Natarina / FS |
|  | Latih dan bandingkan minimal 2 model klasifikasi, lakukan tuning, deploy FastAPI. | Tabel perbandingan awal dan endpoint online. | Afdhal Fidi Ansori / AE |
|  | Autentifikasi Front-End, route guard, menu per peran, komponen umpan balik (berhasil, gagal, diproses), ikon notifikasi, halaman kelola hunian, panduan di aplikasi; kerangka landing page dan widget chat. | Antarmuka tiga peran berjalan, landing page tampil di ponsel dan desktop. | Fathin Ahmad Zidan / FS |
|  | Pengujian per fitur dicatat di spreadsheet. | Catat uji Minggu 2\. | Seluruh anggota FS |
|  | Chatbot RAG (embedding dan vector database) dengan prompt terstruktur. | Chatbot menjawab pertanyaan uji. | Yusuf Budiawan Azri / AE |
|  | Wrangling dan EDA, prediksi v1 dengan feature engineering, dasbor v1. | Notebook, model v1, dan dasbor v1. | Muhammad Rifqi Fathurrahman/ DS |
| Minggu 3 4 \- 10 Desember 2026 | Hubungkan widget chat ke backend, termasuk tombol login dan WhatsApp pemilik; sematkan dasbor, skor prediksi, temuan dan rekomendasi; selesaikan landing page dengan foto yang sudah disetujui oleh pemilik. | Seluruh fitur tampil di website. | Fathin Ahmad Zidan / FS |
|  | Klasifikasi intent, penolakan pertanyaan di luar konteks (uji 10 pertanyaan), chatbot di WhatsApp. | Intent mengarahkan alur dan hasil uji tercatat. | Afdhal Fidi Ansori / AE |
|  | Endpoint chat publik (rate limit, riwayat chat); integrasi klasifikasi laporan dan chatbot via backend; simpan riwayat; tampilkan kategori, urgensi, dan “perlu ditinjau” ke pemilik.  | Laporan baru otomatis terklasifikasi, chat terhubung, riwayat tersimpan. | Syifa ‘Alin Anufy / FS |
|  | Endpoint dasbor keuangan (filter periode dan jenis transaksi) dan skor prediksi. | Angka cocok dengan perhitungkan Data Science. | Anggita Natarina / FS |
|  | Deploy final frontend, backend, database; uji pesan gagal saat layanan AI mati atau kuota habis. | Aplikasi publik di ponsel dan desktop. | Seluruh anggota FS |
|  | Uji integrasi dari awal sampai akhir. | Seluruh alur utama online dan berjalan di akhir minggu 3\. | Seluruh Anggota |
| Minggu 4 11 \- 20 Desember 2026 | Pengujian menyeluruh dan demonstrasi ke Pak Yusuf. | Catatan hasil uji dan feedback. | Seluruh Anggota |
|  | Perbaikan bug dan perbaikan model berdasarkan hasil uji. | Masalah prioritas tinggi selesai dan diuji ulang. | Seluruh Anggota |
|  | README per learning path, panduan penggunaan, video demo. | Dokumentasi lengkap. | Seluruh Anggota |
|  | Audit akhir checklist tech stack. | Setiap item ditunjuk buktinya. | Seluruh Anggota |

4. # **Sumber Daya Proyek**

Tuliskan teknologi, alat, layanan, dan data yang akan digunakan beserta fungsinya. Jelaskan apakah sudah tersedia atau masih perlu disiapkan, termasuk izin jika diperlukan. Cantumkan batas pemakaian dan pilihan pengganti jika ada; jika tidak ada, tuliskan “Tidak ada” atau “Tidak diperlukan”. Baris contoh dapat diganti sesuai kebutuhan tim. Jangan mencantumkan kata sandi atau data pribadi pelanggan.

| Sumber daya / fungsi | Ketersediaan / izin | Batas pemakaian | Pilihan pengganti |
| ----- | ----- | ----- | ----- |
| Data dummy laporan kerusakan, riwayat hunian, pembayaran, dan pengeluaran untuk melatih model dan menguji dasbor | Disiapkan tim | Berlabel jelas sebagai dummy, tidak memakai data keuangan atau pribadi asli | Campuran dummy dan sedikit data asli yang diizinkan Pak Yusuf |
| Data kamar dari Pak Yusuf (harga, tipe, jumlah, status, foto) untuk landing page dan FAQ chatbot | Tersedia. Foto dan informasi untuk promosi perlu persetujuan beliau | Hanya data kamar | Data kamar contoh buatan tim |
| Tailwind sebagai CSS Framework untuk styling tampilan website agar responsif | Tersedia. (Open-source, gratis) | Tidak ada | Bootstrap |
| Penyimpanan foto laporan dan bukti bayar | Tersedia | Batas ukuran dan jumlah file di tier gratis | Penyimpanan di server aplikasi |
| GitHub, Figma, dan spreadsheet bersama untuk kolaborasi dan pencatatan uji | Tersedia | Tidak ada | Alat kolaborasi lain |
| PostgreSQL di Neon untuk data pengguna, laporan, transaksi, dan riwayat hasil AI | Tersedia | Kapasitas tier gratis | Layanan database gratis lain di cloud (mis. Supabase) |
| Vercel untuk frontend dan Render untuk backend Express | Tersedia | Batas tier gratis. Layanan di Render bisa tidur sehingga akses pertama lambat | Netlify atau Cloudflare Pages untuk frontend |
| FastAPI untuk melayani model, di-host online (mis. Hugging Face Spaces atau Render) | Perlu disiapkan | Spesifikasi terbatas di tier gratis | Layanan hosting gratis lain |
| API model generatif proprietary (mis. Gemini atau ChatGPT) untuk chatbot | Perlu API key tim, disimpan di environment variable dan tidak dicantumkan di dokumen | Batas request dan kuota gratis | Penyedia LLM gratis lain atau model open-source |
| Google Colab atau Kaggle Notebook untuk melatih model | Tersedia | Kuota GPU dan sesi terbatas | Pelatihan di laptop anggota |
| ChromaDB atau FAISS sebagai vector database RAG | Tersedia (open-source) | Mengikuti kapasitas server | Vector database lain |
| WhatsApp Cloud API dengan nomor uji gratis | Perlu akun pengembang Meta | Penerima uji terbatas sesuai ketentuan Meta (cek dokumentasi resmi). Penggunaan produksi di luar cakupan | Chatbot hanya di landing page website |
| Streamlit atau pustaka visualisasi lain untuk dasbor | Tersedia | Tidak ada | Grafik langsung di React |

Alur kerja aplikasi: Pengguna membuka website yang di-deploy di Vercel \-\> Website memanggil backend Express di Render lewat Axios \-\> Backend memvalidasi input dengan Joi, lalu menyimpan laporan, bukti bayar, dan transaksi ke database PostgreSQL di Neon, sementara foto dikompres lalu disimpan di tabel terpisah pada database. \-\> Layanan AI hanya dipanggil oleh backend, tidak langsung dari website.

Model AI dipakai di tiga tahap, dengan dua model teks (klasifikasi laporan dan klasifikasi intent) yang dilayani satu layanan FastAPI lewat dua endpoint terpisah. 

Pertama, klasifikasi laporan: saat laporan disimpan lewat form, backend mengirim teks ke endpoint laporan yang mengembalikan kategori, urgensi, dan skor keyakinan, lalu hasilnya disimpan bersama laporan dan tampil ke pemilik. 

Kedua, chatbot: pesan dikirim ke endpoint intent untuk menentukan intent-nya (info kos, laporan, tagihan, hubungi pemilik, atau di luar konteks), lalu diarahkan: pertanyaan info kos dijawab oleh RAG yang mencari di FAQ dan data kamar lalu dirangkai oleh API model generatif. Pesan berintent laporan kerusakan dan keluhan dijawab dengan arahan ke halaman login dan form laporan, karena laporan hanya dibuat lewat form agar foto dan datanya terdokumentasi. Pesan beintent tagihan dijawab dengan arahan ke halaman login. Pertanyaan yang tidak terjawab diarahkan ke WhatsApp pemilik melalui tautan percakapan. Pertanyaan di luar konteks ditolak dengan sopan. Riwayat chat disimpan di database. Chatbot hanya tersedia di landing page untuk pengunjung baru yang belum login.

Ketiga, prediksi perpanjangan sewa: backend mengirim data riwayat hunian ke model, lalu skor risiko tampil di halaman pemilik.

Pengingat tagihan dan dasbor keuangan dihitung langsung dari data di database tanpa model AI. Pengingat tagihan dan penolakan bukti bayar dikriim sebagai notifikasi ke halaman penghuni. 

5. # **Risiko dan Cara Mengatasinya**

Tuliskan kendala yang sudah terjadi atau mungkin menghambat pengerjaan, beserta dampaknya. Contoh: data belum tersedia, layanan AI tidak dapat diakses, atau anggota berhalangan. Jelaskan cara mencegah atau mengatasinya, rencana cadangan jika cara pertama tidak berhasil, serta anggota yang bertanggung jawab.

| Kendala dan dampak | Cara menangani | Rencana cadangan | Penanggung jawab |
| ----- | ----- | ----- | ----- |
| Data nyata terbatas karena data keuangan dan penghuni tidak boleh diakses, sehingga model AI kurang akurat. | Membuat data dummy yang realistis dan berlabel, dengan sedikit data asli yang diizinkan. | Memakai klasifikasi berbasis aturan sebagai pembanding sampai model cukup akurat. | Muhammad Rifqi Fathurrahman/ DS |
| Anggota berhalangan atau tugas menumpuk pada satu orang. | Tiap tugas punya satu penanggung jawab, dengan progres yang dipantau. | Tugas dialihkan ke anggota dengan LP yang sama atau berdekatan. | Seluruh anggota |
| Tidak ada akses ke WhatsApp, Excel, Notes HP, atau rekening bank UMKM, sehingga data awal sepenuhnya dummy dan hasil uji kurang mencerminkan kondisi nyata. | Buat dummy dengan variasi dan noise realistis berdasarkan alur yang dijelaskan Pak Yusuf, dan nyatakan keterbatasannya di catatan evaluasi. | Validasi dengan contoh asli yang diizinkan Pak Yusuf dan uji alur lewat skenario demo bersama beliau. | Muhammad Rifqi Fathurrahman/ DS |
| Pekerjaan terlalu banyak untuk empat minggu sehingga integrasi belum selesai di minggu 3\. | Kerjakan Main Quest dulu, baru Side Quest, dengan cek progres mingguan. | Kurangi item Tambahan yang nilainya paling kecil (WhatsApp dan peningkatan prediksi sewa). | Seluruh anggota |
| API LLM lambat atau kuota gratis habis sehingga chatbot gagal. | Batasi jumlah panggilan, tampilkan pesan jelas kepada pengguna, dan simpan riwayat. | Pindah ke penyedia LLM gratis lain atau model open-source, bukan pencarian FAQ tanpa LLM. | Yusuf Budiawan Azri / AE |
| Layanan gratis tidur atau lambat saat demo. | Panggil layanan beberapa menit sebelum demo. | Siapkan rekaman demo sebagai cadangan, bukan pengganti hosting. | Fathin Ahmad Zidan  / FS |
| Model overfit pada data dummy sehingga performanya tidak mencerminkan kondisi nyata. | Variasikan dummy, pisahkan data latih dan uji dengan benar, dan jelaskan keterbatasannya di catatan evaluasi. | Validasi dengan beberapa contoh asli yang diizinkan Pak Yusuf. | Afdhal Fidi Ansori / AE |
| Pak Yusuf sulit dihubungi atau demonstrasi sulit dijadwalkan. | Hubungi lewat WhatsApp sejak minggu 1 dan jadwalkan demo di awal minggu 3\. | Uji dengan anggota yang berperan sebagai penghuni, penjaga, dan pemilik, lalu kirim ringkasan hasil ke Pak Yusuf. | Syifa ‘Alin Anufy / FS |
| Ada item checklist teknis yang terlewat. | Cek progres checklist tiap akhir minggu dan audit akhir di minggu 4\. | Alihkan anggota LP terkait untuk menyelesaikan item yang tertinggal. |  Anggita Natarina / FS |
| Data dummy pesan chatbot kurang bervariasi sehingga model intent salah mengarahkan pesan. | Buat pesan contoh dengan variasi bahasa sehari-hari dan salah ketik, dan uji model intent pada data uji terpisah. | Pesan berkeyakinan rendah ditanyakan ulang ke pengguna atau diteruskan ke pemilik. | Yusuf Budiawan Azri / AE |
| Kapasitas database gratis penuh, sehingga semua fitur gagal. | Kompres foto, batasi ukuran upload, dan pantau ukuran database. | Pindah penyimpanan foto ke layanan file gratis. | Syifa ‘Alin Anufy / FS Anggita Natarina / FS |

6. # **Rencana Pengujian**

Tuliskan cara tim memastikan fitur utama berfungsi dengan baik. Isi fitur yang diuji, cara menguji, hasil yang diharapkan, dan penanggung jawab. Sertakan pengujian saat data yang dimasukkan salah atau tidak lengkap. Ganti baris contoh sesuai proyek tim.

| Fitur yang diuji | Cara menguji | Hasil yang diharapkan | Penanggung jawab |
| ----- | ----- | ----- | ----- |
| Pencatatan transaksi pembayaran sewa | Masukkan bukti pembayaran sewa yang telah ditetapkan sesuai tipe kamar yang disewa, misalnya  Rp700.000, lalu tekan kirim. Pemilik memvalidasi dengan menekan tombol setuju atau tolak.  | Transaksi Rp700.000 tersimpan, muncul di riwayat, dan masuk ke menu keuangan dan disimpan ke dalam pemasukan. Jika ditolak,maka notifikasi akan masuk ke halaman penghuni yang bersangkutan. | Anggita Natarina / FS |
| Pelaporan kerusakan dan pelaporan pemeliharaan | Buat laporan lengkap dengan foto. Ulangi dengan deskripsi kosong, file bukan gambar, dan foto melebihi batas ukuran. | Laporan lengkap tersimpan. Input yang salah ditolak dengan pesan jelas. | Syifa ‘Alin Anufy / FS |
| Pemantauan perbaikan | Ubah status dari Diterima sampai Selesai. | Status dan dokumentasi tampil di sisi pemilik, timestamp otomatis dan foto sebelum dan sesudah terlihat di detail laporan. | Syifa ‘Alin Anufy / FS |
| Pengingat tagihan | Buat satu tagihan lewat jatuh tempo dan satu yang belum jatuh tempo. | Hanya tagihan terlambat yang ditandai, dengan nama dan nominal yang benar. Notifikasi pengingat muncul di halaman penghuni | Anggita Natarina / FS |
| Klasifikasi laporan | Kirim laporan jelas (air mati total sejak pagi) dan laporan ambigu atau sangat pendek (rusak). | Laporan jelas masuk kategori dan urgensi yang benar. Laporan ambigu ditandai perlu ditinjau. | Afdhal Fidi Ansori / AE |
| Chatbot | Ajukan 30 pertanyaan uji (sebagian ada di FAQ) dan 10 pertanyaan di luar konteks kos. | Pertanyaan FAQ dijawab sesuai informasi resmi, yang tidak terjawab diteruskan, dan pertanyaan di luar konteks ditolak dengan sopan. Pengunjung  menanyakan tagihan atau melaporkan kerusahan atau keluhan harus diarahkan ke halaman login. | Yusuf Budiawan Azri / AE |
| Prediksi perpanjangan sewa | Masukkan data penghuni berisiko tinggi dan rendah, serta data dengan kolom kosong. | Skor risiko tampil dan konsisten dengan data. Data tidak lengkap ditangani tanpa error. | Muhammad Rifqi Fathurrahman/ DS |
| Dasbor, ringkasan, dan validasi data | Bandingkan angka dasbor dengan hitungan manual, coba filter periode dan jenis transaksi, periksa nilai kosong dan duplikat. | Angka sesuai data dan filter mengubah tampilan dengan benar. | Muhammad Rifqi Fathurrahman/ DS |
| Hak akses peran | Login sebagai penghuni lalu coba buka halaman pemilik. | Akses ditolak atau diarahkan ke halaman sesuai peran. | Fathin Ahmad Zidan  / FS |
| Umpan balik aksi dan kegagalan layanan | Simpan laporan dengan koneksi lambat, lalu saat server atau layanan AI mati atau kuota habis. | Muncul indikator proses, pesan sukses, atau pesan gagal yang jelas, dan aplikasi tidak error. | Syifa ‘Alin Anufy / FS |
| Validasi backend | Kirim data tidak valid langsung ke API. | Ditolak dengan kode dan pesan error sesuai kontrak API. | Syifa ‘Alin Anufy / FS Anggita Natarina / FS |
| Landing page, tampilan, dan akses online | Buka dari ponsel lewat jaringan berbeda dan dari desktop. | Informasi kamar terbaca, tata letak tidak rusak, dan semua fitur berfungsi tanpa localhost. | Fathin Ahmad Zidan A / FS |
| Kebocoran data model | Periksa pembagian data latih dan uji. | Tidak ada data uji yang ikut melatih model. | Afdhal Fidi Ansori / AE |

Pencatatan hasil uji: Hasil uji dicatat di spreadsheet bersama dengan kolom fitur, skenario, hasil, status, penanggung jawab perbaikan, dan tanggal uji ulang. Masalah yang perlu diperbaiki dilacak di GitHub Issues atau papan tugas tim. Hasil demonstrasi dan feedback Pak Yusuf dicatat di lembar terpisah pada spreadsheet yang sama.

Perbaiki masalah yang ditemukan, lalu uji kembali fitur tersebut.