import csv
import json
import os
from datetime import datetime

from joblib import dump
from sklearn.svm import LinearSVC
from sklearn.calibration import CalibratedClassifierCV
from sklearn.model_selection import StratifiedKFold, cross_val_score
import numpy as np

from src.preprocess import Preprocessor, get_tfidf_vectorizer

MODEL_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models")
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")

LAPORAN_VERSION = "laporan-v2-svc"

def read_laporan(path):
    rows = []
    with open(path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            rows.append({
                "teks": (r.get("teks") or "").strip(),
                "kategori": (r.get("kategori") or "lainnya").strip().lower(),
                "urgensi": (r.get("urgensi") or "rendah").strip().lower(),
            })
    return rows

def read_intent(path):
    rows = []
    with open(path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            rows.append({
                "teks": (r.get("teks") or "").strip(),
                "intent": (r.get("intent") or "luar_konteks").strip().lower(),
            })
    return rows

def train_and_evaluate(X, y, cv):
    base_clf = LinearSVC(random_state=42, class_weight='balanced', max_iter=2000)
    clf = CalibratedClassifierCV(base_clf, cv=3, method='sigmoid')
    scores = cross_val_score(clf, X, y, cv=cv, scoring='f1_macro')
    clf.fit(X, y)
    return clf, scores.mean(), scores.std()

def main():
    os.makedirs(MODEL_DIR, exist_ok=True)
    preprocessor = Preprocessor(use_stemmer=False, remove_stopwords=False)
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

    # --- Laporan classification (baca dari data/laporan.csv hasil konsolidasi) ---
    laporan = read_laporan(os.path.join(DATA_DIR, "laporan.csv"))

    extra_laporan = [
        {"teks": "kamar sebelah berisik banget malam malam teriak", "kategori": "lainnya", "urgensi": "sedang"},
        {"teks": "ada keributan dan adu mulut di lorong kos", "kategori": "lainnya", "urgensi": "tinggi"},
        {"teks": "dapur bersama kotor dan sampah menumpuk", "kategori": "kebersihan", "urgensi": "tinggi"},
        {"teks": "lemari es dapur bersama bau dan tidak higienis", "kategori": "kebersihan", "urgensi": "tinggi"},
        {"teks": "area memasak bersama kotor dari minyak goreng", "kategori": "kebersihan", "urgensi": "sedang"},
        {"teks": "kamar mandi umum bau dan lantai licin", "kategori": "kebersihan", "urgensi": "sedang"},
        {"teks": "sampah di lorong kos tidak dibuang dua hari", "kategori": "kebersihan", "urgensi": "tinggi"},
        {"teks": "kran air kamar mandi patah dan air membanjiri lantai", "kategori": "air", "urgensi": "tinggi"},
        {"teks": "stop kontak meleleh dan mengeluarkan bau gosong", "kategori": "listrik", "urgensi": "tinggi"},
        {"teks": "kasur bau apek dan ada kutu busuk", "kategori": "furnitur", "urgensi": "tinggi"},
    ]
    for ex in extra_laporan:
        laporan.append(ex)

    texts = [preprocessor.clean(r["teks"]) for r in laporan]
    kategori = [r["kategori"] for r in laporan]
    urgensi = [r["urgensi"] for r in laporan]

    vec = get_tfidf_vectorizer(max_features=5000, ngram_range=(1, 1))
    X_laporan = vec.fit_transform(texts)

    clf_kat, f1_kat_mean, f1_kat_std = train_and_evaluate(X_laporan, kategori, cv)
    clf_urg, f1_urg_mean, f1_urg_std = train_and_evaluate(X_laporan, urgensi, cv)

    # --- Intent classification (baca dari data/intent.csv hasil konsolidasi) ---
    intent_rows = read_intent(os.path.join(DATA_DIR, "intent.csv"))

    intent_extra = []
    synonyms = {
        "info_kos": ["tanya harga kamar", "fasilitasnya apa aja", "kos harian ada?", "peraturan kos gimana", "lokasi kos dimana", "boleh bawa kucing?", "ada parkir mobil?", "jam malam jam berapa", "kos khusus putri?", "luas kamar berapa"],
        "laporan": ["ada kerusakan", "mau lapor masalah", "fasilitas rusak", "tidak berfungsi", "tolong perbaiki", "bocor", "mati lampu", "air tidak jalan", "kunci macet", "kran patah"],
        "tagihan": ["cara bayar kos", "kapan jatuh tempo", "info rekening", "bayar lewat apa", "sudah transfer ya", "telat bayar denda berapa", "struk pembayaran", "cek tagihan bulan ini", "total bayar berapa", "bukti bayar"],
        "hubungi_pemilik": ["nomor wa ibu kos", "panggil pengelola", "mau bicara sama yang jaga", "nomor darurat", "admin kos", "hubungi pemilik", "telepon pengelola", "tanya pengelola", "kontak admin", "bicara sama bos"],
        "luar_konteks": ["hari ini cuaca gimana", "rekomendasi makan siang", "siapa presiden kita", "beli pulsa dimana", "berita hari ini", "main game yuk", "halo selamat pagi", "apa kabar", "kamu siapa", "lagi apa"],
    }
    for label, items in synonyms.items():
        for t in items:
            intent_extra.append({"teks": t, "intent": label})

    intent_rows.extend(intent_extra)

    intent_texts = [preprocessor.clean(r["teks"]) for r in intent_rows]
    intent_labels = [r["intent"] for r in intent_rows]

    intent_vec = get_tfidf_vectorizer(max_features=5000, ngram_range=(1, 2))
    X_intent = intent_vec.fit_transform(intent_texts)
    clf_intent, f1_int_mean, f1_int_std = train_and_evaluate(X_intent, intent_labels, cv)

    # Save artifacts
    dump(vec, os.path.join(MODEL_DIR, "vectorizer.joblib"))
    dump(clf_kat, os.path.join(MODEL_DIR, "laporan_kategori.joblib"))
    dump(clf_urg, os.path.join(MODEL_DIR, "laporan_urgensi.joblib"))
    dump(intent_vec, os.path.join(MODEL_DIR, "intent_vectorizer.joblib"))
    dump(clf_intent, os.path.join(MODEL_DIR, "intent.joblib"))

    metadata = {
        "version": LAPORAN_VERSION,
        "date": datetime.now().isoformat(),
        "metrics_cv_5fold": {
            "laporan_kategori_f1_macro": f"{f1_kat_mean:.4f} (+/- {f1_kat_std:.4f})",
            "laporan_urgensi_f1_macro": f"{f1_urg_mean:.4f} (+/- {f1_urg_std:.4f})",
            "intent_f1_macro": f"{f1_int_mean:.4f} (+/- {f1_int_std:.4f})"
        },
        "model_type": "LinearSVC_Calibrated",
        "model_dir": MODEL_DIR,
    }
    with open(os.path.join(MODEL_DIR, "metadata.json"), "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)
    print(json.dumps(metadata, indent=2))

if __name__ == "__main__":
    main()
