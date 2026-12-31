"""Build the offline inventory and simulator from the three original Drive archives."""
from pathlib import Path
import json
from collections import Counter
from zipfile import ZipFile
import subprocess
import shutil
import sys

PROJECT = Path(__file__).resolve().parent
ROOT = PROJECT / ".private"
SRC = ROOT / "source"
OUT = ROOT / "data"
OUT.mkdir(parents=True,exist_ok=True)


def read(archive, path):
    return json.loads(archive.read(path + ".json").decode("utf-8-sig"))


def write(name, obj):
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def unique(rows, field):
    m = {row[field]: row for row in rows}
    assert len(rows) == len(m)
    return m


def validate(inv):
    for key in ("dolls", "weapons", "attachments", "growth_data",
                "growth_skill_definitions", "attachment_set_definitions"):
        assert inv[key] == read(latest, key)["records"]
        if key in inv["counts"]:
            assert len(inv[key]) == inv["counts"][key]
    assert read(latest, "validation")["counts"] == inv["counts"]
    assert not inv["scope"]["equipment_assignments_collected"]
    unique(inv["dolls"], "doll_id")
    unique(inv["weapons"], "instance_id")
    unique(inv["attachments"], "instance_id")
    growth = unique(inv["growth_data"], "instance_id")
    skills = unique(inv["growth_skill_definitions"], "skill_group_id")
    sets = unique(inv["attachment_set_definitions"], "id")
    for s in skills.values():
        assert [v["level"] for v in s["levels"]] == list(range(1, s["maximum_level"]+1))
    go = ao = 0
    for uid, item in growth.items():
        assert type(uid) is str and uid.isdecimal()
        pt = dict.fromkeys("1234", 0)
        for o in item["options"]:
            go += 1
            skill = skills[o["skill_group_id"]]
            assert o["name"] == skill["name"] and o["point_type"] == skill["point_type"]
            assert o["maximum_effective_level"] == skill["maximum_level"]
            assert o["level"] > 0 and o["packed_skill_id"] == skill["levels"][o["level"]-1]["packed_skill_id"]
            pt[str(o["point_type"])] += o["level"]
        assert pt == item["point_contributions"] and sum(pt.values()) == item["point_cost"]
    cats = {}
    for item in inv["attachments"]:
        cat = item["weapon_category_id"]
        code = item["category"]["name"].split()[0]
        assert cats.setdefault(cat, code) == code
        sid = item["specific_set_effect_id"]
        assert item["set_effect"]["id"] == sid
        if sid:
            assert item["set_effect"] == sets[sid]
        else:
            assert item["set_effect"]["required_pieces"] == 0
        for o in item["options"]:
            ao += 1
            raw = (o["base_value_raw"]*(1000+o["calibration_bonus_per_mille"])+999)//1000
            assert raw == o["raw_value"]
            is_pct = o["property_code"] in {"Crit", "CritMult", "PowPercent", "MaxHpPercent"}
            assert o["unit"] == ("%" if is_pct else "flat")
            assert o["value"] == (raw / 10 if is_pct else raw)
    assert all(i["weapon_category_id"] in cats for i in inv["weapons"])
    assert (go, ao) == (inv["counts"]["growth_options"], inv["counts"]["attachment_options"])
    return cats


def cores_for(dolls):
    catalog = rules["core_catalog"]
    by_id = unique(catalog, "core_id")
    old_by_doll = unique(read(older, "remolding_patterns")["records"], "doll_id")
    result, matched_by_name = [], []
    for d in dolls:
        did = d["doll_id"]
        old = old_by_doll.get(did)
        matches = [c for c in catalog if c["name"].split("·", 1)[1].replace(" ", "") == d["name"].replace(" ", "")]
        assert len(matches) == 1
        c, = matches
        assert len(c["allowed_slot_types"]) == len(c["milestones"]) == 6
        assert [m["required_core_level"] for m in c["milestones"]] == [1, 10, 20, 30, 45, 60]
        if old:
            assert by_id[old["core_id"]] == c
            assert [s["allowed_slot_type"] for s in old["slots"]] == c["allowed_slot_types"]
            assert all(s["available_from_core_level"] == 1 for s in old["slots"])
            for m, om in zip(c["milestones"], old["milestones"], strict=True):
                for key in ("id", "name", "required_points", "required_core_level", "battle_skill_id"):
                    assert m[key] == om[key]
        else:
            matched_by_name.append(d["name"])
        result.append(dict(doll_id=did, core_id=c["core_id"], name=c["name"], role=c["role"],
                           role_name=c["role_name"], allowed_slot_types=c["allowed_slot_types"],
                           match="doll_id_and_name" if old else "catalog_name",
                           milestones=[{k:m[k] for k in ("id","name","required_core_level","required_points",
                                                        "description_plain","battle_skill_id")} for m in c["milestones"]]))
    assert len(unique(result, "core_id")) == len(dolls)
    return result, matched_by_name


if not __debug__:
    sys.exit("Run without -O so validation is enabled.")
with ZipFile(SRC / "소녀전선2_보유데이터_2026-12-26.zip") as latest, \
     ZipFile(SRC / "소녀전선2_보유데이터_2026-11-02.zip") as older, \
     ZipFile(SRC / "산성_흙먼지_장착추천_계산자료_2026-11-02.zip") as calc:
    for archive in (latest, older, calc):
        assert archive.testzip() is None
    inv = read(latest, "inventory_import")
    rules = read(calc, "remolding_research_2026-11-02/remolding_rules")
    cats = validate(inv)
    assert inv["definition_table_sha256"]["FeaturesEntryData.bytes"] == rules["source_table_sha256"]["FeaturesEntryData.bytes"]
    cores, name_only = cores_for(inv["dolls"])
    by_name = unique(inv["dolls"], "name")
    keys = {"source": "user", "all_unique_keys_unlocked": True, "all_common_keys_owned": True, "common_key_evolution": "max", "imprinted_dolls": [
        {"doll_id":by_name[n]["doll_id"], "name":n, "copies":1, "kind":"common"} for n in ("콜레다","벡터","샤이엔")],
        "equipped_key_ids": None, "individual_key_effects": None}
    catalog=json.loads((PROJECT/"source"/"catalog.json").read_text(encoding="utf-8"))
    curves=json.loads((PROJECT/"source"/"skill_curves.json").read_text(encoding="utf-8"))
    ammo=json.loads((PROJECT/"source"/"ammo.json").read_text(encoding="utf-8"))
    base_stats=json.loads((PROJECT/"source"/"stats.json").read_text(encoding="utf-8"))
    labels={1044:["장례의 종","호스피스","비관주의 전파","소극적 지원","절망감 만연","입방정","음울한 격려"],
            1070:["사랑은 그리운 재회","부끄러우니까 오지 마세요","자유로운 자아","용감한 한 걸음","커뮤증","회복탄력성","전념 집중"]}
    history=read(calc,"account_bound_inputs")["records"]
    label_by_skill={k["skill_id"]:k["name"].split("·",1)[-1] for a in history
                    for k in a["current_fixed_keys"]+a["current_common_keys"]}
    for d in inv["dolls"]:
        ident=str(d["doll_id"])
        info=catalog["data"][ident]
        assert len(curves[ident])==len(info["actions"])
        for act,curve in zip(info["actions"],curves[ident]):
            assert curve["name"]==act["n"],(ident,curve["name"],act["n"])
            levels=curve["levels"]
            segment,lv,ratio=max(row for row in levels if row[0]<=d["fortification"])
            act.update(curve=levels,skillLevel=lv,segment=segment,ratio=ratio)
            act["rounds"]=ammo[ident][act["n"]]
        info["stats"]=base_stats[ident]["values"]
        info["stats_url"]=base_stats[ident]["url"]
        for k in info["keys"]:
            # Replace the pre-rework Jiangyu common key in the September reference.
            if ident=="1035" and k["s"]==0:
                k.update(n="Might Makes Right",ko="설득 (물리)",base={"name":"Attack Boost","value":"5%"},
                         info="안정 붕괴 상태의 적을 공격할 때 피해가 10% 증가합니다.")
            if int(ident) in labels:
                k["ko"]=labels[int(ident)][k["s"]]
            elif k["skill"] in label_by_skill:
                k["ko"]=label_by_skill[k["skill"]]
        assert len(info["keys"])==7 and all(k["skill"] for k in info["keys"])
    assert all(str(w["template_id"]) in catalog["weps"] for w in inv["weapons"])
    db = {
        "schema_version":"8.0", "account_keys":keys, "inventory":inv,"catalog":catalog,
        "current_loadouts":None, "normal_doll_levels":None, "weapon_categories":cats,
        "remolding":{"as_of":rules["researched_on"],"roles":rules["roles"],"cores":cores,
                     "rules":rules["calculation_rules"]},
        "sources":{
            "inventory":Path(latest.filename).name + "/inventory_import.json",
            "core_rules":Path(calc.filename).name + "/remolding_research_2026-11-02/remolding_rules.json",
            "historical_check_only":Path(older.filename).name + "/remolding_patterns.json",
            "reference_catalog":"https://github.com/Infernal-Crack-LED/gfl2-team-builder/tree/main/data",
            "reference_catalog_date":"2026-09-04",
            "key_evolution":"https://namu.moe/w/소녀전선2:%20망명/파생키",
            "jiangyu_key":"https://www.namu.moe/w/강우%28소녀전선2%3A%20망명%29",
            "gunsmoke":"https://wiki.gfl.tsuncloud.com/gunsmoke",
            "calibration":"https://wiki.gfl.tsuncloud.com/weapons",
            "formula":"산성_흙먼지 계산자료 / calculator/formula_engine.py, milestone_engine.py, party_scoring.py"
        }
    }
    write("simulator.json",db)
    print("Verified", inv["counts"], "catalog name only",name_only)
    csv_dir = OUT/"보유목록"
    csv_dir.mkdir(exist_ok=True)
    for filename in ["인형.csv","무기.csv","장착파츠.csv","장착파츠_옵션.csv","성장데이터.csv","성장데이터_옵션.csv","변경내역.csv","읽어주세요.txt"]:
        (csv_dir/filename).write_bytes(latest.read(filename))
    check = {"counts":inv["counts"],"weapon_templates":len({w["template_id"] for w in inv["weapons"]}),
             "by_slot_type":Counter(i["slot_type"] for i in inv["growth_data"]),
             "by_core_level":Counter(i["remolding_level"] for i in inv["dolls"]),
             "core_catalog_name_only":name_only,"cores":len(cores),"source_zip_crc":True,
             "attachment_values_recomputed":True, "growth_option_points_and_levels_recomputed":True,
             "inventory_ui_checked":False, "core_rules_reverified_in_december":False}
    old_data = {
        "growth": [{k:i[k] for k in ("instance_id","slot_type","options","point_contributions","point_cost")}
                   for i in read(older,"growth_data")["records"]],
        "cases": [dict(doll_id=c["doll_id"], level=c["level"], ids=[s["equipped_instance_id"] for s in c["slots"]],
                       points=c["current_points"], active=[m["active"] for m in c["milestones"]],
                       skills={str(s["skill_group_id"]):s["effective_level"] for s in c["active_growth_skills"]})
                  for c in read(older,"remolding_patterns")["records"]]}
    write("validation.json",check)
    write("legacy.json",old_data)
    print("Private inputs validated. Run python build.py --private to render the local copy.")
