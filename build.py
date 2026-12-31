"""Render the offline page. No extra Python packages or network required."""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUTPUT = "리몰딩 시뮬레이터.html"
ASSETS = ("engine.js", "rules.js", "molding.js", "battle.js", "recommend.js",
          "app.js", "quick.js", "combat_ui.js", "combat.css")


def render(db, private=False):
    page = (ROOT / "app.html").read_text(encoding="utf-8")
    for name in ASSETS:
        tag = "/*" + name + "*/"
        if page.count(tag) != 1:
            raise ValueError(f"Missing or duplicate placeholder {name}")
        page = page.replace(tag, (ROOT / name).read_text(encoding="utf-8"))
    if page.count("/*data*/") != 1:
        raise ValueError("Check the app.html data placeholder")
    page = page.replace("/*inventoryLabel*/", "개인 데이터" if private else "공개 예제")
    payload = json.dumps(db, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    return page.replace("/*data*/", payload)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--private", action="store_true", help="Use only .private/data and write inside .private")
    parser.add_argument("--check", action="store_true", help="Verify the existing page without changing it")
    args = parser.parse_args()
    directory = ROOT / ".private" if args.private else ROOT
    source = directory / "data" / "simulator.json"
    if not source.is_file():
        raise SystemExit(f"Missing {source}. See docs/DATA.md.")
    db = json.loads(source.read_text(encoding="utf-8-sig"))
    if not args.private:
        inv = db["inventory"]
        if inv["source"] != "GF2Sim public test inventory (remapped item identifiers)":
            raise SystemExit("Original data belongs in .private/data. Use --private.")
        if "drive_folder" in db["sources"]:
            raise SystemExit("Remove the private source link before public builds.")
    content = render(db, args.private)
    target = directory / OUTPUT
    if args.check:
        if not target.exists() or target.read_text(encoding="utf-8") != content:
            raise SystemExit("Generated HTML is stale. Run build.py with the same data mode.")
    else:
        target.write_bytes(content.encode("utf-8"))
    print("OK", target.name, db["schema_version"], "private" if args.private else "public")


if __name__ == "__main__":
    main()
