import pandas as pd
import numpy as np

# 1. Laporan
lap = pd.read_csv('data/laporan_dummy_gabungan.csv')
lap = lap.drop_duplicates(subset=['teks', 'kategori', 'urgensi']).copy()
lap['id'] = ['L' + str(i+1).zfill(5) for i in range(len(lap))]
lap.to_csv('data/laporan_dummy_gabungan.csv', index=False, encoding='utf-8')

# 2. Intent
int_ = pd.read_csv('data/intent_dummy_gabungan.csv')
int_ = int_.drop_duplicates(subset=['teks', 'intent']).copy()
int_['id'] = ['I' + str(i+1).zfill(5) for i in range(len(int_))]
int_.to_csv('data/intent_dummy_gabungan.csv', index=False, encoding='utf-8')

# 3. Hunian
hun = pd.read_csv('data/dataset_prediksi_perpanjangan.csv')
feat_cols = ['durasi_hunian_bulan', 'telat_bayar', 'rata_hari_telat', 'jumlah_laporan', 
             'rata_hari_penyelesaian', 'sisa_hari_kontrak', 'tipe_kamar', 'harga_sewa', 
             'jumlah_perpanjangan_sebelumnya', 'label_perpanjangan']
hun = hun.drop_duplicates(subset=feat_cols).copy()
n = len(hun)
hun['id'] = ['H' + str(i+1).zfill(5) for i in range(n)]
hun['penghuni_id'] = ['P' + str(i+1).zfill(5) for i in range(n)]
hun['kamar_id'] = ['K' + str(i+1).zfill(3) for i in range(n)]
hun.to_csv('data/dataset_prediksi_perpanjangan.csv', index=False, encoding='utf-8')

print(f"Deduplikasi selesai. Laporan: {len(lap)}, Intent: {len(int_)}, Hunian: {len(hun)}")
