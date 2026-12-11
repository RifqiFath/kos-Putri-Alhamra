"""Pelatihan & evaluasi model prediksi perpanjangan sewa (tabular) dengan Feature Engineering."""

from collections import Counter
import csv
from datetime import datetime
import json
import os

from joblib import dump
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import (
    ExtraTreesClassifier,
    GradientBoostingClassifier,
    RandomForestClassifier,
    VotingClassifier,
)
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, f1_score, make_scorer, recall_score, roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict, cross_validate, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer, OneHotEncoder, StandardScaler
from sklearn.svm import LinearSVC, SVC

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
    """Kembalikan 7 model kandidat tabular (termasuk CalibratedRBFSVC, ExtraTrees & SoftVotingEnsemble)."""
    return {
        "LogisticRegression": LogisticRegression(
            max_iter=1000, class_weight="balanced", random_state=42
        ),
        "CalibratedLinearSVC": CalibratedClassifierCV(
            LinearSVC(random_state=42, class_weight="balanced", max_iter=2000),
            cv=3,
            method="sigmoid",
        ),
        "CalibratedRBFSVC": CalibratedClassifierCV(
            SVC(C=1.5, kernel="rbf", gamma="scale", class_weight="balanced"),
            cv=3,
            method="sigmoid",
        ),
        "RandomForest": RandomForestClassifier(
            n_estimators=300,
            max_depth=10,
            min_samples_leaf=2,
            class_weight="balanced",
            random_state=42,
        ),
        "ExtraTrees": ExtraTreesClassifier(
            n_estimators=300,
            max_depth=12,
            min_samples_leaf=2,
            class_weight="balanced",
            random_state=42,
        ),
        "GradientBoosting": GradientBoostingClassifier(
            n_estimators=150,
            learning_rate=0.05,
            max_depth=3,
            random_state=42,
        ),
        "SoftVotingEnsemble": VotingClassifier(
            estimators=[
                (
                    "svc",
                    CalibratedClassifierCV(
                        SVC(C=1.5, kernel="rbf", gamma="scale", class_weight="balanced"),
                        cv=3,
                        method="sigmoid",
                    ),
                ),
                (
                    "et",
                    ExtraTreesClassifier(
                        n_estimators=300,
                        max_depth=12,
                        min_samples_leaf=2,
                        class_weight="balanced",
                        random_state=42,
                    ),
                ),
                (
                    "rf",
                    RandomForestClassifier(
                        n_estimators=300,
                        max_depth=10,
                        min_samples_leaf=2,
                        class_weight="balanced",
                        random_state=42,
                    ),
                ),
            ],
            voting="soft",
            weights=[2, 1, 1],
        ),
    }


def find_optimal_threshold_oof(y_true, oof_probs, min_recall_class0=0.75, low=0.30, high=0.70, step=0.01):
    """Cari decision threshold optimal secara bebas leakage memakai probabilitas OOF data train."""
    y_arr = np.asarray(y_true, dtype=int)
    probs_arr = np.asarray(oof_probs, dtype=float)

    default_preds = (probs_arr >= 0.50).astype(int)
    default_f1 = float(f1_score(y_arr, default_preds, average="macro"))
    default_rec_m = float(recall_score(y_arr, default_preds, average="macro"))
    default_rec0 = float(recall_score(y_arr, default_preds, pos_label=0))

    thresholds = [round(float(t), 2) for t in np.arange(low, high + 1e-9, step)]
    candidates = []
    for t in thresholds:
        preds = (probs_arr >= t).astype(int)
        f1_m = float(f1_score(y_arr, preds, average="macro"))
        rec_m = float(recall_score(y_arr, preds, average="macro"))
        rec0 = float(recall_score(y_arr, preds, pos_label=0))
        candidates.append((t, f1_m, rec_m, rec0))

    eligible = [c for c in candidates if c[3] >= min_recall_class0]
    if eligible:
        best_t, best_f1, best_rec_m, best_rec0 = max(
            eligible, key=lambda item: (item[1], item[3], -abs(item[0] - 0.50))
        )
    else:
        best_t, best_f1, best_rec_m, best_rec0 = max(
            candidates, key=lambda item: (item[3], item[1], -abs(item[0] - 0.50))
        )

    return {
        "threshold": round(float(best_t), 2),
        "opt_f1_macro": round(best_f1, 4),
        "opt_recall_macro": round(best_rec_m, 4),
        "opt_recall_tidak_perpanjang": round(best_rec0, 4),
        "default_f1_macro": round(default_f1, 4),
        "default_recall_macro": round(default_rec_m, 4),
        "default_recall_tidak_perpanjang": round(default_rec0, 4),
    }


def build_prediksi_pipeline(estimator, use_fe=True):
    """Bangun sklearn Pipeline lengkap (opsional Feature Engineering + ColumnTransformer + model)."""
    num_cols = NUM_FEATURES + ENGINEERED_FEATURES if use_fe else NUM_FEATURES
    preprocessor = ColumnTransformer([
        ("num", Pipeline([("imputer", SimpleImputer(strategy="median")), ("scaler", StandardScaler())]), num_cols),
        ("cat", Pipeline([("imputer", SimpleImputer(strategy="most_frequent")), ("encoder", OneHotEncoder(handle_unknown="ignore", sparse_output=False))]), CAT_FEATURES),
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
    """Evaluasi seluruh kandidat model pada Stratified 5-Fold CV, optimasi threshold OOF, dan holdout test."""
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

        # Optimasi decision threshold 100% bebas leakage memakai probabilitas OOF pada data train saja
        pipe_oof = build_prediksi_pipeline(make_candidate_models()[name], use_fe=use_fe)
        oof_probs = cross_val_predict(pipe_oof, X_train, y_train, cv=cv, method="predict_proba")[:, 1]
        oof_opt = find_optimal_threshold_oof(y_train, oof_probs, min_recall_class0=0.75)
        t_opt = oof_opt["threshold"]

        cv_results[name] = {
            "f1_macro_mean": round(float(scores["test_f1_macro"].mean()), 4),
            "f1_macro_std": round(float(scores["test_f1_macro"].std()), 4),
            "recall_macro_mean": round(float(scores["test_recall_macro"].mean()), 4),
            "recall_tidak_perpanjang_mean": round(float(scores["test_recall_tidak_perpanjang"].mean()), 4),
            "optimal_threshold_cv": t_opt,
            "cv_oof_f1_macro_default": oof_opt["default_f1_macro"],
            "cv_oof_recall_tidak_perpanjang_default": oof_opt["default_recall_tidak_perpanjang"],
            "cv_oof_f1_macro_opt": oof_opt["opt_f1_macro"],
            "cv_oof_recall_macro_opt": oof_opt["opt_recall_macro"],
            "cv_oof_recall_tidak_perpanjang_opt": oof_opt["opt_recall_tidak_perpanjang"],
        }

        pipe_fit = build_prediksi_pipeline(make_candidate_models()[name], use_fe=use_fe)
        pipe_fit.fit(X_train, y_train)
        probs = pipe_fit.predict_proba(X_test)[:, 1]
        preds_default = pipe_fit.predict(X_test)
        preds_opt = (probs >= t_opt).astype(int)

        roc = round(float(roc_auc_score(y_test, probs)), 4)
        holdout_results[name] = {
            "threshold_used": 0.50,
            "f1_macro": round(float(f1_score(y_test, preds_default, average="macro")), 4),
            "recall_macro": round(float(recall_score(y_test, preds_default, average="macro")), 4),
            "recall_tidak_perpanjang": round(float(recall_score(y_test, preds_default, pos_label=0)), 4),
            "roc_auc": roc,
            "default_050": {
                "threshold": 0.50,
                "f1_macro": round(float(f1_score(y_test, preds_default, average="macro")), 4),
                "recall_macro": round(float(recall_score(y_test, preds_default, average="macro")), 4),
                "recall_tidak_perpanjang": round(float(recall_score(y_test, preds_default, pos_label=0)), 4),
            },
            "optimal_cv_threshold": {
                "threshold": t_opt,
                "f1_macro": round(float(f1_score(y_test, preds_opt, average="macro")), 4),
                "recall_macro": round(float(recall_score(y_test, preds_opt, average="macro")), 4),
                "recall_tidak_perpanjang": round(float(recall_score(y_test, preds_opt, pos_label=0)), 4),
            },
        }
        fitted_pipelines[name] = (pipe_fit, preds_default)

    return cv_results, holdout_results, fitted_pipelines


def select_best_model_name(cv_results):
    """Pilih model terbaik murni dari CV 5-Fold data train pada threshold standar 0.50 (tanpa mengintip holdout)."""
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
    best_cv = cv_after[selected_name]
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
            "before_default_050_f1_macro": b["default_050"]["f1_macro"],
            "after_default_050_f1_macro": a["default_050"]["f1_macro"],
        }

    meta = {
        "version": "prediksi-v2",
        "date": datetime.now().isoformat(),
        "dataset_file": f"data/{PREDIKSI_DATA_FILE}",
        "selected_model": selected_name,
        "optimal_threshold_cv": best_cv["optimal_threshold_cv"],
        "selection_policy": (
            "CV 5-fold only at standard threshold 0.50 "
            "(recall_tidak_perpanjang_mean >= 0.70, max f1_macro_mean)"
        ),
        "metrics": {
            "threshold": 0.50,
            "f1_macro": best_holdout["f1_macro"],
            "recall_macro": best_holdout["recall_macro"],
            "recall_tidak_perpanjang": best_holdout["recall_tidak_perpanjang"],
            "roc_auc": best_holdout["roc_auc"],
        },
        "threshold_comparison_selected_model": {
            "cv_oof_default_050": {
                "threshold": 0.50,
                "f1_macro": best_cv["cv_oof_f1_macro_default"],
                "recall_tidak_perpanjang": best_cv["cv_oof_recall_tidak_perpanjang_default"],
            },
            "cv_oof_optimal": {
                "threshold": best_cv["optimal_threshold_cv"],
                "f1_macro": best_cv["cv_oof_f1_macro_opt"],
                "recall_tidak_perpanjang": best_cv["cv_oof_recall_tidak_perpanjang_opt"],
            },
            "holdout_default_050": best_holdout["default_050"],
            "holdout_optimal_cv": best_holdout["optimal_cv_threshold"],
            "delta_holdout_f1_macro": round(
                best_holdout["optimal_cv_threshold"]["f1_macro"] - best_holdout["default_050"]["f1_macro"], 4
            ),
            "delta_holdout_recall_tidak_perpanjang": round(
                best_holdout["optimal_cv_threshold"]["recall_tidak_perpanjang"]
                - best_holdout["default_050"]["recall_tidak_perpanjang"],
                4,
            ),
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
