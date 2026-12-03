r"""Skrip benchmark latensi 20 request beruntun untuk endpoint AI Service (WP16.2).

Jalankan manual:
    .\.venv\Scripts\python.exe tests/eval_latency.py
"""

import os
import sys
import time

from fastapi.testclient import TestClient

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import src.main as main  # noqa: E402


def _percentile(sorted_vals: list[float], pct: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = min(int(len(sorted_vals) * pct), len(sorted_vals) - 1)
    return sorted_vals[idx]


def main_bench():
    main._rate_limit.clear()
    main.API_KEY = ""
    main.RATE_LIMIT_COUNT = 10000

    targets = [
        ("GET /health", "GET", "/health", None),
        (
            "POST /api/v1/laporan",
            "POST",
            "/api/v1/laporan",
            {"teks": "Keran air kamar mandi kamar A-05 bocor deras sejak pagi"},
        ),
        (
            "POST /api/v1/intent",
            "POST",
            "/api/v1/intent",
            {"teks": "Berapa harga sewa kamar sendiri per bulan?"},
        ),
        (
            "POST /api/v1/prediksi",
            "POST",
            "/api/v1/prediksi",
            {
                "penghuni": [
                    {
                        "id": "P-001",
                        "durasi_hunian": 10,
                        "telat_bayar": 2,
                        "total_keluhan": 3,
                        "sisa_hari_kontrak": 21,
                        "rata_hari_telat": 3.5,
                        "rata_hari_penyelesaian": 2.0,
                        "tipe_kamar": "AC",
                        "harga_sewa": 1300000,
                        "jumlah_perpanjangan_sebelumnya": 1,
                    }
                ]
            },
        ),
    ]

    print("| Endpoint | N | Min (ms) | Rata-rata (ms) | P95 (ms) | Maks (ms) | Status (<2000 ms) |")
    print("|---|---:|---:|---:|---:|---:|:---:|")

    all_ok = True
    with TestClient(main.app) as client:
        for name, method, path, payload in targets:
            # 1 request pemanasan
            if method == "GET":
                client.get(path)
            else:
                client.post(path, json=payload)

            durations = []
            for _ in range(20):
                t0 = time.perf_counter()
                res = client.get(path) if method == "GET" else client.post(path, json=payload)
                elapsed_ms = (time.perf_counter() - t0) * 1000.0
                if res.status_code != 200:
                    raise RuntimeError(f"{name} mengembalikan status {res.status_code}: {res.text}")
                durations.append(elapsed_ms)

            durations_sorted = sorted(durations)
            min_ms = durations_sorted[0]
            avg_ms = sum(durations_sorted) / len(durations_sorted)
            p95_ms = _percentile(durations_sorted, 0.95)
            max_ms = durations_sorted[-1]
            ok = max_ms < 2000.0
            if not ok:
                all_ok = False
            status_str = "LULUS" if ok else "LAMBAT"
            print(
                f"| `{name}` | 20 | {min_ms:.2f} | {avg_ms:.2f} | {p95_ms:.2f} | {max_ms:.2f} | {status_str} |"
            )

    if not all_ok:
        sys.exit(1)


if __name__ == "__main__":
    main_bench()
