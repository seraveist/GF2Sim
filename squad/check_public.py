"""Validate the exact GitHub Pages payload without opening any private files."""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "dist" / "squad"
EXPECTED = {"index.html", "LICENSE", ".nojekyll"}


def check(ok, message):
    if not ok:
        raise ValueError(message)


def embedded(html, name):
    matches = re.findall(
        rf'<script id="{name}" type="application/json">(.*?)</script>', html, re.S
    )
    check(len(matches) == 1, f"Missing or duplicate {name} block")
    return json.loads(matches[0])


def check_rules(value):
    forbidden = {
        "account_keys", "current_loadouts", "drive_folder", "instance_id",
        "instances", "captured_at", "fortification", "remolding_level",
        "unlocked", "rank_display", "specific_set_effect_id", "point_contributions",
    }
    if isinstance(value, dict):
        check(not forbidden.intersection(value), "Account fields found in rules")
        for nested in value.values():
            check_rules(nested)
    elif isinstance(value, list):
        for nested in value:
            check_rules(nested)


def main():
    files = list(PUBLIC.iterdir())
    check({f.name for f in files} == EXPECTED, "Unexpected Pages files")
    check(all(f.is_file() and not f.is_symlink() and f.stat().st_nlink == 1 for f in files),
          "Expected regular files")
    check((PUBLIC / "LICENSE").read_bytes() == (ROOT / "LICENSE").read_bytes(), "License changed")
    check((PUBLIC / ".nojekyll").stat().st_size == 0, "Expected empty .nojekyll")
    html = (PUBLIC / "index.html").read_text(encoding="utf-8")
    check(embedded(html, "owned") == {}, "Non-empty inventory or private teams")
    rules = embedded(html, "catalog")
    check(set(rules["inventory"]) == {
        "schema_version", "attachment_set_definitions", "growth_skill_definitions"
    }, "Unexpected inventory data")
    check_rules(rules)
    check("connect-src 'none'" in html, "External connections must be disabled")
    check(not re.search(r"\b\d{19}\b", html), "Unexpected item ID")
    print("Pages checks passed. Public rule tables only, empty account, three files.")


if __name__ == "__main__":
    main()
