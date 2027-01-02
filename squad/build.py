"""Assemble a self-contained site and an optional, separate personal copy."""

import argparse
import json
import re
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
WORKER = "engine molding rules recommend weapons effects battle patterns common gear solver worker"
MAIN = "rules inventory account solver app library forms key-editor session results compute boot"
FIELDS = {
    "dolls": "fortification remolding_level",
    "weapons": "instance_id locked level rank_display",
    "attachments": "instance_id locked options specific_set_effect_id",
    "growth_data": "instance_id locked options point_contributions",
}


def read(path):
    return path.read_text(encoding="utf-8-sig")


def load(path):
    return json.loads(read(path))


def js(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")


def code(names):
    return "\n".join(read(HERE / (name + ".js")) for name in names.split())


def render(owned=None):
    page = read(HERE / "app.html")
    rules = load(HERE / "rules.json")
    rules["reference"] = load(HERE / "reference.json")
    rules["tables"] = load(HERE / "stats.json")
    if set(FIELDS).intersection(rules["inventory"]):
        raise ValueError("Personal rows in reference inventory")

    blocks = {
        "style": read(HERE / "style.css") + "\n" + read(HERE / "workspace.css"),
        "db": js(rules),
        "owned": js(owned or {}),
        "worker": code(WORKER),
        "main": code(MAIN),
        "license": read(ROOT / "LICENSE"),
    }
    for key, body in blocks.items():
        if page.count("/*" + key + "*/") != 1 or "</script" in body.lower():
            raise ValueError(f"Invalid HTML slot {key}")
    # A single pass prevents strings in a user file from acting as template markers.
    tag = r"/\*(" + "|".join(blocks) + r")\*/"
    return re.sub(tag, lambda match: blocks[match[1]], page).encode("utf-8")


def make_public():
    data = render()
    if b'"instance_id":' in data or b'"captured_at":' in data:
        raise ValueError("Personal data in public build")
    files = {"index.html": data, "LICENSE": (ROOT / "LICENSE").read_bytes(), ".nojekyll": b""}
    out = ROOT / "dist" / "squad"
    out.mkdir(exist_ok=True, parents=True)
    with zipfile.ZipFile(out.parent / "GF2Sim-static.zip", "w") as archive:
        for name, content in files.items():
            (out / name).write_bytes(content)
            entry = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, content, compress_type=zipfile.ZIP_DEFLATED)
    print("Public", out, len(data))


def compact_inventory(raw):
    templates = load(HERE / "rules.json")["templates"]
    out = {k: raw[k] for k in (
        "schema_version", "captured_at", "counts", "attachment_set_definitions", "growth_skill_definitions"
    )}
    for kind, fields in FIELDS.items():
        keep = list(next(iter(templates[kind].values()))) + fields.split()
        out[kind] = [{f: row[f] for f in keep} for row in raw[kind]]
    for part in out["attachments"]:
        part["set_effect"] = {"id": part["specific_set_effect_id"]}
        names = ("value", "label", "unit", "raw_value", "property_code")
        part["options"] = [{k: o[k] for k in names} for o in part["options"]]
    return out


def make_local(path, teams):
    raw = load(path)
    saved = raw.get("version") == "gf2sim.owned.1"
    inv = compact_inventory(raw.get("inventory", raw))
    ids = {d["name"]: d["doll_id"] for d in inv["dolls"]}
    groups = []
    if teams:
        for team in load(teams)["teams"]:
            names = team["names"]
            if 1 <= len(names) <= 6 and len(set(names)) == len(names) and all(n in ids for n in names):
                groups.append([ids[n] for n in names])
    local = {"inventory": inv, "teams": groups}
    if saved:
        local["inventory"] = {"version": raw["version"], "inventory": inv, "common": raw["common"]}
    target = ROOT / ".private" / "GF2Sim-개인용.html"
    target.parent.mkdir(exist_ok=True)
    target.write_bytes(render(local))
    print("Personal", target)


if __name__ == "__main__":
    arg = argparse.ArgumentParser(description=__doc__)
    arg.add_argument("--private", type=Path)
    arg.add_argument("--teams", type=Path)
    args = arg.parse_args()
    make_public()
    if args.private:
        make_local(args.private, args.teams)
