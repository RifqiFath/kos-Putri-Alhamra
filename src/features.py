"""Feature engineering untuk model prediksi perpanjangan sewa kos."""

import pandas as pd

ENGINEERED_FEATURES = [
    "rasio_telat_per_bulan",
    "rasio_keluhan_per_bulan",
    "rasio_telat_per_perpanjangan",
]


def tambah_fitur_turunan(df: pd.DataFrame) -> pd.DataFrame:
    """Tambahkan fitur rasio perilaku penghuni tanpa kebocoran label.

    Fungsi top-level (bukan lambda / bukan di __main__) agar Pipeline yang
    dibungkus FunctionTransformer dapat diserialisasi dengan joblib.
    """
    out = df.copy()
    durasi = pd.to_numeric(out["durasi_hunian_bulan"], errors="coerce").fillna(0).clip(lower=1)
    telat = pd.to_numeric(out["telat_bayar"], errors="coerce").fillna(0)
    laporan = pd.to_numeric(out["jumlah_laporan"], errors="coerce").fillna(0)
    perpanjangan = pd.to_numeric(out["jumlah_perpanjangan_sebelumnya"], errors="coerce").fillna(0)

    out["rasio_telat_per_bulan"] = telat / durasi
    out["rasio_keluhan_per_bulan"] = laporan / durasi
    out["rasio_telat_per_perpanjangan"] = telat / (perpanjangan + 1)
    return out
