# Smoke test: run train.main in subprocess only if deps installed.
# Skipped by default in CI-lite environments.
import os
import sys
import subprocess
import pytest

@pytest.mark.skipif(os.environ.get("RUN_TRAIN_SMOKE") != "1", reason="set RUN_TRAIN_SMOKE=1 to run")
def test_train_smoke():
    r = subprocess.run([sys.executable, "-m", "src.train"], cwd=os.getcwd(), capture_output=True, text=True)
    assert r.returncode == 0, r.stdout + r.stderr
    assert "metrics" in r.stdout