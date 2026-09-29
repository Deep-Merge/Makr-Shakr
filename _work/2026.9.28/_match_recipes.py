import json
import re
from pathlib import Path

src = Path.home() / "AppData" / "Local" / "Temp" / "ms-recipes.json"
out = Path(__file__).resolve().parent / "12-drink-recipe-ids.csv"

d = json.loads(src.read_text(encoding="utf-8"))
items = d.get("data") or d
targets = [
    "Smash Bandicoot",
    "Breath of the Wild",
    "Fish Bowl",
    "Health Potion",
    "Mana Potion",
    "Peachy Princess",
    "The Vader",
    "Chug Jug",
    "Mango Rum Punch",
    "Triforce",
    "Blackberry Bourbon Smash",
    "Master Sword",
]


def norm(s: str) -> str:
    s = (s or "").lower().replace("'", "").replace("’", "")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", s)).strip()


by = {}
for r in items:
    by.setdefault(norm(r.get("name", "")), []).append(r)

print("TOTAL", len(items))
rows = []
for t in targets:
    n = norm(t)
    hits = list(by.get(n, []))
    if t == "The Vader" and not hits:
        hits = list(by.get("vader", []))
    if not hits:
        for k, v in by.items():
            if n in k or k in n:
                hits.extend(v)
    seen = set()
    clean = []
    for h in hits:
        rid = h.get("id") or h.get("_id")
        if rid not in seen:
            seen.add(rid)
            clean.append(h)
    if clean:
        r = clean[0]
        rid = r.get("id") or r.get("_id")
        print("FOUND", t, "|", r.get("name"), "|", rid)
        rows.append((t, "FOUND", r.get("name"), rid))
    else:
        print("MISSING", t)
        rows.append((t, "NOT FOUND", "", ""))

out.write_text(
    "shortlist,status,makr_name,recipe_id\n"
    + "".join(f'"{a}","{b}","{c}","{d}"\n' for a, b, c, d in rows),
    encoding="utf-8",
)
print("WROTE", out)
