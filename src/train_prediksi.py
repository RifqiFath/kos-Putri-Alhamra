"""Pelatihan & evaluasi model prediksi perpanjangan sewa (tabular) dengan Feature Engineering."""

from collections import Counter
import csv
from datetime import datetime
import json
import os

from joblib import dump
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, f1_score, make_scorer, recall_score, roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer, OneHotEncoder, StandardScaler
from sklearn.svm import LinearSVC

from src.features import ENGINEERED_FEATURES, normalisasi_tipe_kamar, tambah_fitur_turunan

MODEL_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models")
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
PREDIKSI_DATA_FILE = "dataset_prediksi_perpanjangan.csv"
DROPPED_CONSTANT_OR_SPARSE_COLS = ["tambah_ac", "skema_harga", "periode_bayar_bulan"]

# Hanya 9 fitur inti yang valid (3 kolom konstan/kosong dikeluarkan agar bebas bias sumber data & error 500)
CAT_FEATURES = ["tipe_kamar"]
NUM_FEATURES = [
    "durasi_hunian_bulan",
    "telat_bayar",
    "rata_hari_telat",
    "jumlah_laporan",
    "rata_hari_penyelesaian",
    "sisa_hari_kontrak",
    "harga_sewa",
    "jumlah_perpanjangan_sebelumnya",
]


def read_hunian(path):
    """Baca dataset hunian dari CSV."""
    rows = []
    with open(path, newline="", encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            rows.append(r)
    return rows


def prepare_prediksi_dataframe(rows):
    """Normalisasi fitur numerik + tipe_kamar dan hapus baris duplikat sebelum split."""
    df = pd.DataFrame(rows)
    total_mentah = len(df)
    for col in NUM_FEATURES:
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0.0)
    df["tipe_kamar"] = df["tipe_kamar"].apply(normalisasi_tipe_kamar)
    df["label_perpanjangan"] = df["label_perpanjangan"].astype(str).str.strip().str.lower()
    df = df[df["label_perpanjangan"].isin(["ya", "tidak"])].copy()

    dedup_cols = CAT_FEATURES + NUM_FEATURES + ["label_perpanjangan"]
    df_unique = df.drop_duplicates(subset=dedup_cols, keep="first").reset_index(drop=True)
    dedup_stats = {
        "total_mentah": total_mentah,
        "duplikat_dihapus": total_mentah - len(df_unique),
        "total_unik": len(df_unique),
    }
    return df_unique, dedup_stats


def make_candidate_models():
    """Kembalikan 4 model kandidat tabular untuk perbandingan."""
    return {
        "LogisticRegression": LogisticRegression(
            max_iter=1000, class_weight="balanced", random_state=42
        ),
        "CalibratedLinearSVC": CalibratedClassifierCV(
            LinearSVC(random_state=42, class_weight="balanced", max_iter=2000),
            cv=3,
            method="sigmoid",
        ),
        "RandomForest": RandomForestClassifier(
            n_estimators=200, class_weight="balanced", random_state=42
        ),
        "GradientBoosting": GradientBoostingClassifier(random_state=42),
    }


def build_prediksi_pipeline(estimator, use_fe=True):
    """Bangun sklearn Pipeline lengkap (opsional Feature Engineering + ColumnTransformer + model)."""
    num_cols = NUM_FEATURES + ENGINEERED_FEATURES if use_fe else NUM_FEATURES
    preprocessor = ColumnTransformer([
        ("num", Pipeline([("imputer", SimpleImputer(strategy="median")), ("scaler", StandardScaler())]), num_cols),
        ("cat", Pipeline([("imputer", SimpleImputer(strategy="most_frequent")), ("encoder", OneHotEncoder(handle_unknown="ignore"))]), CAT_FEATURES),
    ])
    steps = []
    if use_fe:
        steps.append(("fe", FunctionTransformer(tambah_fitur_turunan, validate=False)))
    steps.extend([
        ("preprocess", preprocessor),
        ("model", estimator),
    ])
    return Pipeline(steps)


def evaluate_tabular_suite(X_train, X_test, y_train, y_test, use_fe=True):
    """Evaluasi seluruh kandidat model pada Stratified 5-Fold CV dan holdout test."""
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    scoring = {
        "f1_macro": "f1_macro",
        "recall_macro": "recall_macro",
        "recall_tidak_perpanjang": make_scorer(recall_score, pos_label=0),
    }
    cv_results = {}
    holdout_results = {}
    fitted_pipelines = {}

    for name, est in make_candidate_models().items():
        pipe_cv = build_prediksi_pipeline(est, use_fe=use_fe)
        scores = cross_validate(pipe_cv, X_train, y_train, cv=cv, scoring=scoring)
        cv_results[name] = {
            "f1_macro_mean": round(float(scores["test_f1_macro"].mean()), 4),
            "f1_macro_std": round(float(scores["test_f1_macro"].std()), 4),
            "recall_macro_mean": round(float(scores["test_recall_macro"].mean()), 4),
            "recall_tidak_perpanjang_mean": round(float(scores["test_recall_tidak_perpanjang"].mean()), 4),
        }

        pipe_fit = build_prediksi_pipeline(make_candidate_models()[name], use_fe=use_fe)
        pipe_fit.fit(X_train, y_train)
        preds = pipe_fit.predict(X_test)
        probs = pipe_fit.predict_proba(X_test)[:, 1]

        holdout_results[name] = {
            "f1_macro": round(float(f1_score(y_test, preds, average="macro")), 4),
            "recall_macro": round(float(recall_score(y_test, preds, average="macro")), 4),
            "recall_tidak_perpanjang": round(float(recall_score(y_test, preds, pos_label=0)), 4),
            "roc_auc": round(float(roc_auc_score(y_test, probs)), 4),
        }
        fitted_pipelines[name] = (pipe_fit, preds)

    return cv_results, holdout_results, fitted_pipelines


def select_best_model_name(cv_results):
    """Pilih model terbaik berdasarkan CV: penuhi recall kelas 0 >= 0.70 dengan F1-macro tertinggi."""
    eligible = [
        (name, m) for name, m in cv_results.items() if m["recall_tidak_perpanjang_mean"] >= 0.70
    ]
    if eligible:
        return max(eligible, key=lambda item: (item[1]["f1_macro_mean"], item[1]["recall_tidak_perpanjang_mean"]))[0]
    return max(cv_results.items(), key=lambda item: item[1]["recall_tidak_perpanjang_mean"])[0]


def main():
    os.makedirs(MODEL_DIR, exist_ok=True)
    data_file = os.path.join(DATA_DIR, PREDIKSI_DATA_FILE)

    df, dedup_stats = prepare_prediksi_dataframe(read_hunian(data_file))

    # Gunakan HANYA 9 fitur inti pra-kontrak (bebas kebocoran label, kolom konstan/kosong, dan duplikat)
    X = df[CAT_FEATURES + NUM_FEATURES]
    y_raw = df["label_perpanjangan"]
    y = (y_raw == "ya").astype(int).tolist()

    raw_dist = dict(sorted(Counter(y_raw).items()))
    binary_dist = {"0_tidak_perpanjang": y.count(0), "1_ya_perpanjang": y.count(1)}
    tipe_kamar_dist = dict(sorted(Counter(df["tipe_kamar"]).items()))

    idx_train, idx_test = train_test_split(
        list(range(len(y))), test_size=0.2, stratify=y, random_state=42
    )
    X_train = X.iloc[idx_train].copy()
    X_test = X.iloc[idx_test].copy()
    y_train = [y[i] for i in idx_train]
    y_test = [y[i] for i in idx_test]

    # Evaluasi Before vs After Feature Engineering
    cv_before, holdout_before, _ = evaluate_tabular_suite(X_train, X_test, y_train, y_test, use_fe=False)
    cv_after, holdout_after, fitted_after = evaluate_tabular_suite(X_train, X_test, y_train, y_test, use_fe=True)

    selected_name = select_best_model_name(cv_after)
    best_pipe, best_preds = fitted_after[selected_name]
    best_holdout = holdout_after[selected_name]
    report = classification_report(
        y_test,
        best_preds,
        target_names=["tidak_perpanjang (0)", "ya_perpanjang (1)"],
        output_dict=True,
        zero_division=0,
    )

    model_path = os.path.join(MODEL_DIR, "prediksi.joblib")
    dump(best_pipe, model_path)

    before_vs_after_fe = {}
    for model_name in make_candidate_models():
        b = holdout_before[model_name]
        a = holdout_after[model_name]
        before_vs_after_fe[model_name] = {
            "before_f1_macro": b["f1_macro"],
            "after_f1_macro": a["f1_macro"],
            "delta_f1_macro": round(a["f1_macro"] - b["f1_macro"], 4),
            "before_recall_tidak_perpanjang": b["recall_tidak_perpanjang"],
            "after_recall_tidak_perpanjang": a["recall_tidak_perpanjang"],
            "delta_recall_tidak_perpanjang": round(
                a["recall_tidak_perpanjang"] - b["recall_tidak_perpanjang"], 4
            ),
        }

    meta = {
        "version": "prediksi-v2",
        "date": datetime.now().isoformat(),
        "dataset_file": f"data/{PREDIKSI_DATA_FILE}",
        "selected_model": selected_name,
        "selection_policy": "CV 5-fold only (recall_tidak_perpanjang_mean >= 0.70, max f1_macro_mean)",
        "metrics": {
            "f1_macro": best_holdout["f1_macro"],
            "recall_macro": best_holdout["recall_macro"],
            "recall_tidak_perpanjang": best_holdout["recall_tidak_perpanjang"],
            "roc_auc": best_holdout["roc_auc"],
        },
        "features": NUM_FEATURES + CAT_FEATURES,
        "engineered_features": ENGINEERED_FEATURES,
        "dropped_constant_or_sparse_columns": DROPPED_CONSTANT_OR_SPARSE_COLS,
        "alasan_drop_kolom": (
            "Kolom tambah_ac, skema_harga, dan periode_bayar_bulan 100% kosong pada 1.000 baris lama "
            "dan 100% konstan pada 205 baris DS, sehingga dikeluarkan untuk mencegah bias sumber data "
            "dan mencegah error HTTP 500 saat serving payload 9 fitur inti."
        ),
        "distribusi_kelas": {
            "label_perpanjangan": raw_dist,
            "biner": binary_dist,
            "tipe_kamar_ternormalisasi": tipe_kamar_dist,
        },
        "split_info": {
            "total_mentah": dedup_stats["total_mentah"],
            "duplikat_dihapus": dedup_stats["duplikat_dihapus"],
            "total_unik": dedup_stats["total_unik"],
            "total": len(y),
            "train": len(y_train),
            "test_holdout": len(y_test),
        },
        "perbandingan_model_cv5_after_fe": cv_after,
        "perbandingan_model_holdout_after_fe": holdout_after,
        "before_vs_after_fe": before_vs_after_fe,
        "holdout_classification_report": report,
    }
    with open(os.path.join(MODEL_DIR, "prediksi_metadata.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
    print(json.dumps(meta, indent=2))


if __name__ == "__main__":
    main()
