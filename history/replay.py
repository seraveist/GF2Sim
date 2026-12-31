"""Recreate previous standalone versions with the public fixture."""
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
TEMPLATES = ROOT / "history" / "templates"


def render(version):
    if version not in {"1", "2", "3", "3.1", "4", "5", "5.1", "6", "7", "7.1"}:
        raise ValueError("Unknown version")
    db = json.loads((ROOT / "data" / "simulator.json").read_text(encoding="utf8"))
    patch = TEMPLATES / f"v{version}.json"
    if patch.exists():
        for k, v in json.loads(patch.read_text(encoding="utf8")).items():
            if v is None:
                db.pop(k, None)
            else:
                db[k] = v
    else:
        db["schema_version"] = str(float(version))
    html = (TEMPLATES / f"v{version}.html.in").read_text(encoding="utf8")
    packed = json.dumps(db, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    return html.replace("/*data*/", packed)


if __name__ == "__main__":
    version = sys.argv[1] if len(sys.argv) == 2 else "7.1"
    content = render(version)
    out = ROOT / "dist"
    out.mkdir(exist_ok=True)
    target = out / f"GF2Sim-v{version}.html"
    target.write_bytes(content.encode("utf8"))
    print(target)
