"""Verify the checked-in simulator. Isolate tests that rewrite historical reports."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent


def check():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", action="store_true", help="Run headless Chrome UI tests too")
    args = parser.parse_args()
    subprocess.run([sys.executable, "build.py", "--check"], cwd=ROOT, check=True)
    with tempfile.TemporaryDirectory(prefix="gf2sim-verify-", ignore_cleanup_errors=True) as folder:
        dst=Path(folder)
        for pattern in ("*.js", "test*.py", "chrome_test.py", "*.html", "data", "fixtures",
                        "편성검증_v*", "리몰딩_repo_검증"):
            for source in ROOT.glob(pattern):
                target=dst/source.name
                if source.is_dir():
                    shutil.copytree(source,target)
                else:
                    shutil.copy2(source,target)
        result=subprocess.run(["node","test.js"], cwd=dst, check=True, capture_output=True,
                              input=(dst/"fixtures"/"legacy.json").read_bytes())
        report=json.loads(result.stdout)
        print("Core milestones checked:",report["historical_milestones_verified"],flush=True)
        for js in ("test_battle.js","test_passives.js","test_advisor.js","test_patterns.js",
                   "test_v7.js","test_v71.js","test_v8.js","test_handoff.js","audit_repo_v71.js"):
            print(js,flush=True)
            subprocess.run(["node",js],cwd=dst,check=True)
        if args.browser:
            for test in ("test_ui.py","test_mobile_patterns.py"):
                subprocess.run([sys.executable,test],cwd=dst,check=True)
    print("GF2Sim checks passed")


if __name__ == "__main__":
    check()
