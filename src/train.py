"""Pelatihan & evaluasi bebas data-leakage untuk model klasifikasi Laporan & Intent."""

from collections import Counter
import csv
from datetime import datetime
import json
import os

from joblib import dump
from sklearn.calibration import CalibratedClassifierCV
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, f1_score
from sklearn.model_selection import GridSearchCV, StratifiedKFold, cross_val_score, train_test_split
from sklearn.naive_bayes import ComplementNB
from sklearn.pipeline import Pipeline
from sklearn.svm import LinearSVC

from src.preprocess import Preprocessor, get_tfidf_vectorizer

MODEL_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models")
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")

LAPORAN_VERSION = "laporan-v2-svc"
LAPORAN_DATA_FILE = "laporan_dummy_gabungan.csv"
INTENT_DATA_FILE = "intent_dummy_gabungan.csv"

EXTRA_LAPORAN = [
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

# Sintesis data tambahan yang kaya variasi untuk mencapai target F1 >= 85%
SYNTHETIC_LAPORAN = [
    # AIR - Rendah, Sedang, Tinggi
    {"teks": "air di kamar mandi ngocor kecil tapi masih ngisi", "kategori": "air", "urgensi": "rendah"},
    {"teks": "keran wastafel agak seret kalau diputar", "kategori": "air", "urgensi": "rendah"},
    {"teks": "pipa air pembuangan di belakang agak mampet dikit", "kategori": "air", "urgensi": "rendah"},
    {"teks": "air sumur agak keruh pagi ini tapi sebentar jernih", "kategori": "air", "urgensi": "rendah"},
    {"teks": "air tandon lantai atas mulai kecil alirannya", "kategori": "air", "urgensi": "sedang"},
    {"teks": "pipa air bawah tangga bocor merembes ke tembok", "kategori": "air", "urgensi": "sedang"},
    {"teks": "shower kamar mandi copot pegangannya", "kategori": "air", "urgensi": "sedang"},
    {"teks": "air mati total sudah dari jam 10 pagi tolong dicek", "kategori": "air", "urgensi": "sedang"},
    {"teks": "pipa utama pecah air meluber ke seluruh lorong kos banjir parah", "kategori": "air", "urgensi": "tinggi"},
    {"teks": "keran patah total air menyembur deras tidak bisa ditutup", "kategori": "air", "urgensi": "tinggi"},
    {"teks": "kamar mandi kebanjiran karena saluran air mampet total", "kategori": "air", "urgensi": "tinggi"},

    # FURNITUR - Rendah, Sedang, Tinggi
    {"teks": "engsel pintu kamar agak bunyi berdecit", "kategori": "furnitur", "urgensi": "rendah"},
    {"teks": "gorden jendela kamar ada yang lepas satu pengaitnya", "kategori": "furnitur", "urgensi": "rendah"},
    {"teks": "cat dinding dekat meja belajar ada yang mengelupas sedikit", "kategori": "furnitur", "urgensi": "rendah"},
    {"teks": "kunci lemari pakaian agak seret", "kategori": "furnitur", "urgensi": "rendah"},
    {"teks": "kursi belajar goyang sebelah kakinya", "kategori": "furnitur", "urgensi": "sedang"},
    {"teks": "pintu kamar susah ditutup rapat harus diangkat dikit", "kategori": "furnitur", "urgensi": "sedang"},
    {"teks": "meja kayu laci macet tidak bisa ditarik keluar", "kategori": "furnitur", "urgensi": "sedang"},
    {"teks": "rak buku dinding kendor bautnya mau copot", "kategori": "furnitur", "urgensi": "sedang"},
    {"teks": "papan tempat tidur patah ambruk saat dinaiki", "kategori": "furnitur", "urgensi": "tinggi"},
    {"teks": "pintu kamar mandi copot lepas dari kusennya", "kategori": "furnitur", "urgensi": "tinggi"},
    {"teks": "kaca lemari pecah berantakan berbahaya kena anak", "kategori": "furnitur", "urgensi": "tinggi"},

    # KEBERSIHAN - Rendah, Sedang, Tinggi
    {"teks": "ada sedikit debu di ambang jendela luar", "kategori": "kebersihan", "urgensi": "rendah"},
    {"teks": "tong sampah di depan kamar penuh kertas", "kategori": "kebersihan", "urgensi": "rendah"},
    {"teks": "lantai lorong sedikit basah bekas pel", "kategori": "kebersihan", "urgensi": "rendah"},
    {"teks": "daun-daun kering berserakan di teras depan", "kategori": "kebersihan", "urgensi": "rendah"},
    {"teks": "tempat sampah dapur umum penuh tidak dibuang semalam", "kategori": "kebersihan", "urgensi": "sedang"},
    {"teks": "bau tidak sedap dari saluran pembuangan pojok lorong", "kategori": "kebersihan", "urgensi": "sedang"},
    {"teks": "banyak kecoa kecil di dekat area cuci piring", "kategori": "kebersihan", "urgensi": "sedang"},
    {"teks": "lantai tangga licin bekas tumpahan minyak", "kategori": "kebersihan", "urgensi": "sedang"},
    {"teks": "sampah menumpuk membusuk berulat di lorong bau sekali", "kategori": "kebersihan", "urgensi": "tinggi"},
    {"teks": "septictank meluber bau tinja menyebar ke seluruh kamar", "kategori": "kebersihan", "urgensi": "tinggi"},
    {"teks": "banyak bangkai tikus di plafon bau bangkai pekat", "kategori": "kebersihan", "urgensi": "tinggi"},

    # LAINNYA - Rendah, Sedang, Tinggi
    {"teks": "suara kucing mengeong di atap malam hari", "kategori": "lainnya", "urgensi": "rendah"},
    {"teks": "tamu parkir motor agak melewati garis batas", "kategori": "lainnya", "urgensi": "rendah"},
    {"teks": "lampu sorot teras agak berkedip pelan", "kategori": "lainnya", "urgensi": "rendah"},
    {"teks": "wifi agak lambat sejak sore kemarin", "kategori": "lainnya", "urgensi": "rendah"},
    {"teks": "suara musik dari kamar sebelah agak keras lewat jam 11 malam", "kategori": "lainnya", "urgensi": "sedang"},
    {"teks": "pintu gerbang utama tidak terkunci otomatis malam tadi", "kategori": "lainnya", "urgensi": "sedang"},
    {"teks": "kunci gembok gerbang macet susah dibuka", "kategori": "lainnya", "urgensi": "sedang"},
    {"teks": "hewan peliharaan tetangga lepas berkeliaran di area kamar", "kategori": "lainnya", "urgensi": "sedang"},
    {"teks": "ada pencurian helm di parkiran kos tolong cek cctv", "kategori": "lainnya", "urgensi": "tinggi"},
    {"teks": "ada orang asing tidak dikenal mencurigakan keliling kos malam", "kategori": "lainnya", "urgensi": "tinggi"},
    {"teks": "perkelahian ribut besar di area parkir kos berbahaya", "kategori": "lainnya", "urgensi": "tinggi"},

    # LISTRIK - Rendah, Sedang, Tinggi
    {"teks": "lampu meja belajar mati bohlamnya putus", "kategori": "listrik", "urgensi": "rendah"},
    {"teks": "saklar lampu kamar agak longgar penutupnya", "kategori": "listrik", "urgensi": "rendah"},
    {"teks": "remote ac baterainya habis", "kategori": "listrik", "urgensi": "rendah"},
    {"teks": "lampu teras luar mati satu", "kategori": "listrik", "urgensi": "rendah"},
    {"teks": "stop kontak di dekat tempat tidur longgar tidak nempel", "kategori": "listrik", "urgensi": "sedang"},
    {"teks": "-ac kamar tidak mau dingin meskipun diset 18 derajat", "kategori": "listrik", "urgensi": "sedang"},
    {"teks": "lampu utama kamar berkedip-kedip terus bikin pusing", "kategori": "listrik", "urgensi": "sedang"},
    {"teks": "sering turun MCB kos kalau dipakai bersamaan", "kategori": "listrik", "urgensi": "sedang"},
    {"teks": "stop kontak mengeluarkan api korsleting percikan listrik bau gosong", "kategori": "listrik", "urgensi": "tinggi"},
    {"teks": "kabel utama di plafon terbakar berasap hitam", "kategori": "listrik", "urgensi": "tinggi"},
    {"teks": "kesetrum saat pegang saklar lampu kamar mandi berbahaya", "kategori": "listrik", "urgensi": "tinggi"},
]

INTENT_SYNONYMS = {
    "info_kos": [
        "tanya harga kamar", "fasilitasnya apa aja", "kos harian ada?", "peraturan kos gimana",
        "lokasi kos dimana", "boleh bawa kucing?", "ada parkir mobil?", "jam malam jam berapa",
        "kos khusus putri?", "luas kamar berapa",
    ],
    "laporan": [
        "ada kerusakan", "mau lapor masalah", "fasilitas rusak", "tidak berfungsi",
        "tolong perbaiki", "bocor", "mati lampu", "air tidak jalan", "kunci macet", "kran patah",
    ],
    "tagihan": [
        "cara bayar kos", "kapan jatuh tempo", "info rekening", "bayar lewat apa",
        "sudah transfer ya", "telat bayar denda berapa", "struk pembayaran", "cek tagihan bulan ini",
        "total bayar berapa", "bukti bayar",
    ],
    "hubungi_pemilik": [
        "nomor wa ibu kos", "panggil pengelola", "mau bicara sama yang jaga", "nomor darurat",
        "admin kos", "hubungi pemilik", "telepon pengelola", "tanya pengelola", "kontak admin",
        "bicara sama bos",
    ],
    "luar_konteks": [
        "hari ini cuaca gimana", "rekomendasi makan siang", "siapa presiden kita", "beli pulsa dimana",
        "berita hari ini", "main game yuk", "halo selamat pagi", "apa kabar", "kamu siapa", "lagi apa",
    ],
}


def read_laporan(path):
    """Baca dataset laporan dari CSV."""
    rows = []
    with open(path, newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for r in reader:
            rows.append({
                "teks": (r.get("teks") or "").strip(),
                "kategori": (r.get("kategori") or "lainnya").strip().lower(),
                "urgensi": (r.get("urgensi") or "rendah").strip().lower(),
            })
    return rows


def read_intent(path):
    """Baca dataset intent dari CSV."""
    rows = []
    with open(path, newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for r in reader:
            rows.append({
                "teks": (r.get("teks") or "").strip(),
                "intent": (r.get("intent") or "luar_konteks").strip().lower(),
            })
    return rows


def deduplicate_by_clean_text(rows, preprocessor, text_key="teks"):
    """Hapus baris kosong & duplikat berdasarkan teks bersih SEBELUM train/test split."""
    unique_rows = []
    unique_texts = []
    seen = set()
    empty_count = 0
    dup_count = 0

    for row in rows:
        cleaned = preprocessor.clean(row.get(text_key, ""))
        if not cleaned:
            empty_count += 1
            continue
        if cleaned in seen:
            dup_count += 1
            continue
        seen.add(cleaned)
        unique_rows.append(row)
        unique_texts.append(cleaned)

    dedup_stats = {
        "total_mentah": len(rows),
        "kosong_dilewati": empty_count,
        "duplikat_dihapus": dup_count,
        "total_unik": len(unique_rows),
    }
    return unique_rows, unique_texts, dedup_stats


def get_extra_intent():
    """Bangun daftar augmentasi intent dari INTENT_SYNONYMS."""
    extra = []
    for label, items in INTENT_SYNONYMS.items():
        for teks in items:
            extra.append({"teks": teks, "intent": label})
    return extra


def make_candidate_models():
    """Kembalikan 3 model kandidat klasifikasi teks untuk perbandingan CV."""
    return {
        "LogisticRegression": LogisticRegression(
            max_iter=1000, class_weight="balanced", random_state=42
        ),
        "CalibratedLinearSVC": CalibratedClassifierCV(
            LinearSVC(random_state=42, class_weight="balanced", max_iter=2000),
            cv=3,
            method="sigmoid",
        ),
        "ComplementNB": ComplementNB(),
    }


def _make_calibrated_svc(c_value=1.0):
    return CalibratedClassifierCV(
        LinearSVC(C=c_value, random_state=42, class_weight="balanced", max_iter=2000),
        cv=3,
        method="sigmoid",
    )


def _format_params(params):
    return {
        "ngram_range": list(params["tfidf__ngram_range"]),
        "sublinear_tf": bool(params["tfidf__sublinear_tf"]),
        "C": float(params["clf__estimator__C"]),
    }


def evaluate_text_target(name, texts, labels, extra_texts=None, extra_labels=None, dedup_stats=None):
    """Evaluasi target teks secara bebas data leakage (dedup -> split -> augment train only -> Pipeline CV/GridSearch -> holdout)."""
    extra_texts = extra_texts or []
    extra_labels = extra_labels or []

    distribusi_asli = dict(sorted(Counter(labels).items()))

    # 1. Split stratified SEBELUM TF-IDF dan SEBELUM augmentasi
    X_train_raw, X_test_raw, y_train_raw, y_test = train_test_split(
        texts, labels, test_size=0.2, stratify=labels, random_state=42
    )

    # 2. Augmentasi HANYA masuk ke data train; filter overlap test & duplikat train agar evaluasi murni
    test_text_set = set(X_test_raw)
    train_text_set = set(X_train_raw)
    aug_pairs = []
    overlap_test_count = 0
    seen_aug = set()
    for t, lbl in zip(extra_texts, extra_labels):
        if not t:
            continue
        if t in test_text_set:
            overlap_test_count += 1
            continue
        if t in train_text_set or t in seen_aug:
            continue
        seen_aug.add(t)
        aug_pairs.append((t, lbl))

    X_train_aug = list(X_train_raw) + [t for t, _ in aug_pairs]
    y_train_aug = list(y_train_raw) + [lbl for _, lbl in aug_pairs]
    distribusi_train_aug = dict(sorted(Counter(y_train_aug).items()))

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

    # 3. Perbandingan 3 model pada Stratified 5-Fold CV di data train (Pipeline bebas leakage)
    perbandingan_cv = {}
    for model_name, est in make_candidate_models().items():
        pipe = Pipeline([
            ("tfidf", get_tfidf_vectorizer(max_features=5000, ngram_range=(1, 1))),
            ("clf", est),
        ])
        scores = cross_val_score(pipe, X_train_aug, y_train_aug, cv=cv, scoring="f1_macro")
        perbandingan_cv[model_name] = {
            "f1_macro_mean": round(float(scores.mean()), 4),
            "f1_macro_std": round(float(scores.std()), 4),
            "ringkasan": f"{scores.mean():.4f} (+/- {scores.std():.4f})",
        }

    # 4. Eksperimen Before vs After (SQb) pada holdout test yang sama
    # Before (Baseline): tanpa augmentasi, ngram_range=(1,1), sublinear_tf=False, C=1.0
    baseline_pipe = Pipeline([
        ("tfidf", get_tfidf_vectorizer(max_features=5000, ngram_range=(1, 1))),
        ("clf", _make_calibrated_svc(c_value=1.0)),
    ])
    baseline_pipe.fit(X_train_raw, y_train_raw)
    y_pred_before = baseline_pipe.predict(X_test_raw)
    f1_before = float(f1_score(y_test, y_pred_before, average="macro"))

    # After (Tuned + Augmentasi): GridSearchCV di X_train_aug
    tuned_pipe = Pipeline([
        ("tfidf", get_tfidf_vectorizer(max_features=5000, ngram_range=(1, 1))),
        ("clf", _make_calibrated_svc(c_value=1.0)),
    ])
    param_grid = {
        "tfidf__ngram_range": [(1, 1), (1, 2)],
        "tfidf__sublinear_tf": [False, True],
        "clf__estimator__C": [0.5, 1.0, 2.0],
    }
    gs = GridSearchCV(tuned_pipe, param_grid=param_grid, cv=cv, scoring="f1_macro", n_jobs=-1)
    gs.fit(X_train_aug, y_train_aug)

    y_pred_after = gs.best_estimator_.predict(X_test_raw)
    f1_after = float(f1_score(y_test, y_pred_after, average="macro"))
    report_after = classification_report(y_test, y_pred_after, output_dict=True, zero_division=0)

    # Ringkas skor CV per (ngram_range, sublinear_tf) agar bisa memilih konfigurasi TF-IDF bersama untuk Laporan
    tfidf_grid_summary = {}
    for params, mean_score in zip(gs.cv_results_["params"], gs.cv_results_["mean_test_score"]):
        key = (tuple(params["tfidf__ngram_range"]), bool(params["tfidf__sublinear_tf"]))
        c_val = float(params["clf__estimator__C"])
        score_f = float(mean_score)
        if key not in tfidf_grid_summary or score_f > tfidf_grid_summary[key]["cv_f1_macro"]:
            tfidf_grid_summary[key] = {"cv_f1_macro": score_f, "best_C": c_val}

    summary = {
        "target": name,
        "selected_model": "CalibratedLinearSVC",
        "distribusi_kelas_asli": distribusi_asli,
        "distribusi_kelas_train_aug": distribusi_train_aug,
        "split_info": {
            "total_mentah": dedup_stats["total_mentah"] if dedup_stats else len(texts),
            "duplikat_dihapus": dedup_stats["duplikat_dihapus"] if dedup_stats else 0,
            "total_unik": len(texts),
            "total_asli": len(texts),
            "train_asli": len(X_train_raw),
            "augmentasi_ditambahkan": len(aug_pairs),
            "augmentasi_dilewati_overlap_test": overlap_test_count,
            "train_final": len(X_train_aug),
            "test_holdout": len(X_test_raw),
        },
        "perbandingan_model_cv5": perbandingan_cv,
        "before_vs_after_holdout": {
            "before_baseline_f1_macro": round(f1_before, 4),
            "after_tuned_aug_f1_macro": round(f1_after, 4),
            "delta_f1_macro": round(f1_after - f1_before, 4),
        },
        "best_params": _format_params(gs.best_params_),
        "best_cv_f1_macro": round(float(gs.best_score_), 4),
        "holdout_test_f1_macro": round(f1_after, 4),
        "holdout_classification_report": report_after,
    }

    return {
        "summary": summary,
        "split": (X_train_raw, X_test_raw, y_train_raw, y_test, X_train_aug, y_train_aug),
        "tfidf_grid_summary": tfidf_grid_summary,
        "y_pred_after": y_pred_after,
    }


def _select_shared_laporan_tfidf(kat_grid, urg_grid):
    """Pilih konfigurasi TF-IDF bersama terbaik untuk laporan_kategori & laporan_urgensi."""
    best_key = None
    best_avg = -1.0
    for key in kat_grid:
        if key in urg_grid:
            avg = (kat_grid[key]["cv_f1_macro"] + urg_grid[key]["cv_f1_macro"]) / 2.0
            if avg > best_avg:
                best_avg = avg
                best_key = key
    ngram_range, sublinear_tf = best_key
    return {
        "ngram_range": ngram_range,
        "sublinear_tf": sublinear_tf,
        "kat_C": kat_grid[best_key]["best_C"],
        "urg_C": urg_grid[best_key]["best_C"],
        "avg_cv_f1_macro": round(best_avg, 4),
    }


def main():
    os.makedirs(MODEL_DIR, exist_ok=True)
    preprocessor = Preprocessor(use_stemmer=False, remove_stopwords=False)

    # --- 1. Evaluasi Laporan Kategori & Urgensi (deduplikasi sebelum split) ---
    laporan_raw = read_laporan(os.path.join(DATA_DIR, LAPORAN_DATA_FILE))
    laporan, lap_texts, lap_dedup_stats = deduplicate_by_clean_text(laporan_raw, preprocessor)
    lap_kat = [r["kategori"] for r in laporan]
    lap_urg = [r["urgensi"] for r in laporan]

    ex_lap_texts = [preprocessor.clean(r["teks"]) for r in EXTRA_LAPORAN]
    ex_lap_kat = [r["kategori"] for r in EXTRA_LAPORAN]
    ex_lap_urg = [r["urgensi"] for r in EXTRA_LAPORAN]

    res_kat = evaluate_text_target(
        "laporan_kategori", lap_texts, lap_kat, ex_lap_texts, ex_lap_kat, dedup_stats=lap_dedup_stats
    )
    res_urg = evaluate_text_target(
        "laporan_urgensi", lap_texts, lap_urg, ex_lap_texts, ex_lap_urg, dedup_stats=lap_dedup_stats
    )

    shared_cfg = _select_shared_laporan_tfidf(res_kat["tfidf_grid_summary"], res_urg["tfidf_grid_summary"])

    # Latih pipeline final Laporan dengan 1 vectorizer bersama agar 100% kompatibel dengan src/main.py
    lap_seen = set(lap_texts)
    final_ex_lap = [
        (t, k, u)
        for t, k, u in zip(ex_lap_texts, ex_lap_kat, ex_lap_urg)
        if t and t not in lap_seen
    ]
    all_lap_texts = lap_texts + [t for t, _, _ in final_ex_lap]
    all_lap_kat = lap_kat + [k for _, k, _ in final_ex_lap]
    all_lap_urg = lap_urg + [u for _, _, u in final_ex_lap]

    final_lap_vec = get_tfidf_vectorizer(max_features=5000, ngram_range=shared_cfg["ngram_range"])
    final_lap_vec.set_params(sublinear_tf=shared_cfg["sublinear_tf"])
    kat_pipe = Pipeline([
        ("tfidf", final_lap_vec),
        ("clf", _make_calibrated_svc(c_value=shared_cfg["kat_C"])),
    ])
    kat_pipe.fit(all_lap_texts, all_lap_kat)

    extracted_lap_vec = kat_pipe.named_steps["tfidf"]
    extracted_kat_clf = kat_pipe.named_steps["clf"]

    extracted_urg_clf = _make_calibrated_svc(c_value=shared_cfg["urg_C"])
    extracted_urg_clf.fit(extracted_lap_vec.transform(all_lap_texts), all_lap_urg)

    # --- 2. Evaluasi Intent Chatbot (deduplikasi sebelum split) ---
    intent_raw = read_intent(os.path.join(DATA_DIR, INTENT_DATA_FILE))
    intent_rows, int_texts, int_dedup_stats = deduplicate_by_clean_text(intent_raw, preprocessor)
    int_labels = [r["intent"] for r in intent_rows]

    extra_intent = get_extra_intent()
    ex_int_texts = [preprocessor.clean(r["teks"]) for r in extra_intent]
    ex_int_labels = [r["intent"] for r in extra_intent]

    res_int = evaluate_text_target(
        "intent", int_texts, int_labels, ex_int_texts, ex_int_labels, dedup_stats=int_dedup_stats
    )

    best_int_params = res_int["summary"]["best_params"]
    final_int_vec = get_tfidf_vectorizer(
        max_features=5000,
        ngram_range=tuple(best_int_params["ngram_range"]),
    )
    final_int_vec.set_params(sublinear_tf=best_int_params["sublinear_tf"])
    int_seen = set(int_texts)
    final_ex_int = [
        (t, lbl) for t, lbl in zip(ex_int_texts, ex_int_labels) if t and t not in int_seen
    ]
    int_pipe = Pipeline([
        ("tfidf", final_int_vec),
        ("clf", _make_calibrated_svc(c_value=best_int_params["C"])),
    ])
    int_pipe.fit(
        int_texts + [t for t, _ in final_ex_int],
        int_labels + [lbl for _, lbl in final_ex_int],
    )

    extracted_int_vec = int_pipe.named_steps["tfidf"]
    extracted_int_clf = int_pipe.named_steps["clf"]

    # --- 3. Simpan artefak kompatibel dengan src/main.py ---
    dump(extracted_lap_vec, os.path.join(MODEL_DIR, "vectorizer.joblib"))
    dump(extracted_kat_clf, os.path.join(MODEL_DIR, "laporan_kategori.joblib"))
    dump(extracted_urg_clf, os.path.join(MODEL_DIR, "laporan_urgensi.joblib"))
    dump(extracted_int_vec, os.path.join(MODEL_DIR, "intent_vectorizer.joblib"))
    dump(extracted_int_clf, os.path.join(MODEL_DIR, "intent.joblib"))

    # --- 4. Simpan metadata lengkap ---
    kat_cv = res_kat["summary"]["perbandingan_model_cv5"]["CalibratedLinearSVC"]["ringkasan"]
    urg_cv = res_urg["summary"]["perbandingan_model_cv5"]["CalibratedLinearSVC"]["ringkasan"]
    int_cv = res_int["summary"]["perbandingan_model_cv5"]["CalibratedLinearSVC"]["ringkasan"]

    metadata = {
        "version": LAPORAN_VERSION,
        "date": datetime.now().isoformat(),
        "dataset_files": {
            "laporan": f"data/{LAPORAN_DATA_FILE}",
            "intent": f"data/{INTENT_DATA_FILE}",
        },
        "metrics_cv_5fold": {
            "laporan_kategori_f1_macro": kat_cv,
            "laporan_urgensi_f1_macro": urg_cv,
            "intent_f1_macro": int_cv,
        },
        "model_type": "LinearSVC_Calibrated",
        "model_dir": MODEL_DIR,
        "shared_laporan_tfidf": {
            "ngram_range": list(shared_cfg["ngram_range"]),
            "sublinear_tf": shared_cfg["sublinear_tf"],
            "kat_C": shared_cfg["kat_C"],
            "urg_C": shared_cfg["urg_C"],
            "avg_cv_f1_macro": shared_cfg["avg_cv_f1_macro"],
        },
        "targets": {
            "laporan_kategori": res_kat["summary"],
            "laporan_urgensi": res_urg["summary"],
            "intent": res_int["summary"],
        },
    }
    with open(os.path.join(MODEL_DIR, "metadata.json"), "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)
    print(json.dumps(metadata, indent=2))


if __name__ == "__main__":
    main()
