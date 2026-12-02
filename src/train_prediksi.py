"""Pelatihan Model Prediksi Perpanjangan Sewa (tabular)."""

import csv
import json
import os

from datetime import datetime
from joblib import dump
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.svm import LinearSVC
from sklearn.calibration import CalibratedClassifierCV
from sklearn.metrics import f1_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

import pandas as pd

MODEL_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models")
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")

CAT_FEATURES = ["tipe_kamar"]
NUM_FEATURES = [
    "durasi_hunian_bulan", "telat_bayar", "rata_hari_telat", "jumlah_laporan",
    "rata_hari_penyelesaian", "sisa_hari_kontrak", "harga_sewa", "jumlah_perpanjangan_sebelumnya",
]


def read_hunian(path):
    rows = []
    with open(path, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            rows.append(r)
    return rows


def main():
    os.makedirs(MODEL_DIR, exist_ok=True)
    # Baca dari data/hunian.csv (hasil konsolidasi)
    data_file = os.path.join(DATA_DIR, "hunian.csv")

    df = pd.DataFrame(read_hunian(data_file))
    for col in NUM_FEATURES:
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)

    X = df[CAT_FEATURES + NUM_FEATURES]
    y = (df["label_perpanjangan"].str.strip().str.lower() == "ya").astype(int).tolist()

    idx_train, idx_test = train_test_split(list(range(len(y))), test_size=0.2, stratify=y, random_state=42)
    X_train = X.iloc[idx_train]
    X_test = X.iloc[idx_test]
    y_train = [y[i] for i in idx_train]
    y_test = [y[i] for i in idx_test]

    # Build preprocessing + model pipeline
    preprocessor = ColumnTransformer([
        ("num", Pipeline([("imputer", SimpleImputer(strategy="median")), ("scaler", StandardScaler())]), NUM_FEATURES),
        ("cat", Pipeline([("imputer", SimpleImputer(strategy="most_frequent")), ("encoder", OneHotEncoder(handle_unknown="ignore"))]), CAT_FEATURES),
    ])

    clf = Pipeline([
        ("preprocess", preprocessor),
        ("model", CalibratedClassifierCV(LinearSVC(random_state=42, class_weight='balanced', max_iter=2000), cv=3, method='sigmoid')),
    ])

    clf.fit(X_train, y_train)
    preds = clf.predict(X_test)
    probs = clf.predict_proba(X_test)[:, 1]

    f1 = f1_score(y_test, preds, average="macro")
    recall = recall_score(y_test, preds, average="macro")

    dump(clf, os.path.join(MODEL_DIR, "prediksi.joblib"))

    meta = {
        "version": "prediksi-v1",
        "date": datetime.now().isoformat(),
        "metrics": {"f1_macro": f1, "recall_macro": recall},
        "features": NUM_FEATURES + CAT_FEATURES,
    }
    with open(os.path.join(MODEL_DIR, "prediksi_metadata.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
    print(json.dumps(meta, indent=2))


if __name__ == "__main__":
    main()
