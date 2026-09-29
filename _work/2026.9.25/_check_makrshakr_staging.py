import json
import os
import re
import urllib.error
import urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent
HOST = "https://test-api.makrshakr.app/api"
BAR = "669787a5813676690d503eaf"
TOKEN = os.environ["MAKR_SHAKR_STAGING_JWT"]

TARGETS = [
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
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def get(path: str, extra_headers: dict | None = None):
    url = HOST + path if path.startswith("/") else f"{HOST}/{path}"
    headers = {
        "Authorization": f"Bearer {TOKEN}",
        "Accept": "application/json",
        "Content-Type": "application/json",
    }
    if extra_headers:
        headers.update(extra_headers)
    req = urllib.request.Request(url, headers=headers, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            raw = resp.read()
            try:
                parsed = json.loads(raw.decode("utf-8"))
            except Exception:
                parsed = raw[:400].decode("utf-8", "replace")
            return {"ok": True, "status": resp.status, "url": url, "bytes": len(raw), "json": parsed, "error": None}
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except Exception:
            parsed = raw[:500].decode("utf-8", "replace")
        return {"ok": False, "status": e.code, "url": url, "bytes": len(raw), "json": parsed, "error": str(parsed)[:300]}
    except Exception as e:
        return {"ok": False, "status": None, "url": url, "bytes": 0, "json": None, "error": str(e)}


def collect_recipes(node, bag):
    if isinstance(node, dict):
        rid = node.get("id") or node.get("_id") or node.get("recipeId") or node.get("recipe_id")
        name = node.get("name") or node.get("title") or node.get("recipeName") or node.get("label")
        if rid and name:
            bag.append({"id": str(rid), "name": str(name)})
        for v in node.values():
            collect_recipes(v, bag)
    elif isinstance(node, list):
        for v in node:
            collect_recipes(v, bag)


def main():
    probes = [
        "/recipes",
        "/recipe",
        "/category",
        "/categories",
        f"/recipes?barId={BAR}",
        f"/category?barId={BAR}",
    ]
    header_variants = [
        {},
        {"barId": BAR},
        {"bar-id": BAR},
        {"x-bar-id": BAR},
    ]

    checks = []
    recipes = []
    best = None

    # first path probes with bearer only
    for path in probes:
        res = get(path)
        checks.append(
            {
                "name": f"GET {path}",
                "http": res["status"],
                "result": "OK" if res["ok"] else "FAIL",
                "notes": f"{res['bytes']} bytes" if res["ok"] else (res.get("error") or ""),
            }
        )
        if res["ok"]:
            bag = []
            collect_recipes(res["json"], bag)
            if bag and (best is None or len(bag) > len(recipes)):
                recipes = bag
                best = path

    # if nothing worked, try extra headers on /recipes and /category
    if not any(c["result"] == "OK" for c in checks):
        for hdr in header_variants[1:]:
            for path in ("/recipes", "/category"):
                res = get(path, hdr)
                checks.append(
                    {
                        "name": f"GET {path} + {list(hdr)[0]}",
                        "http": res["status"],
                        "result": "OK" if res["ok"] else "FAIL",
                        "notes": f"{res['bytes']} bytes" if res["ok"] else (res.get("error") or ""),
                    }
                )
                if res["ok"]:
                    bag = []
                    collect_recipes(res["json"], bag)
                    recipes = bag
                    best = path

    # unique
    uniq = {}
    for r in recipes:
        uniq[r["id"]] = r
    recipes = sorted(uniq.values(), key=lambda x: x["name"].lower())

    by_norm = {}
    for r in recipes:
        by_norm.setdefault(norm(r["name"]), []).append(r)

    matches = []
    for t in TARGETS:
        n = norm(t)
        hits = list(by_norm.get(n, []))
        if t == "The Vader" and not hits:
            hits = list(by_norm.get("vader", []))
        if not hits:
            for k, vals in by_norm.items():
                if n in k or k in n:
                    hits.extend(vals)
        seen = set()
        clean = []
        for h in hits:
            if h["id"] not in seen:
                seen.add(h["id"])
                clean.append(h)
        matches.append({"target": t, "matches": clean})

    found = sum(1 for m in matches if m["matches"])

    (OUT / "staging-recipes.csv").write_text(
        "name,recipe_id\n"
        + "".join(f"\"{r['name'].replace('\"','\"\"')}\",\"{r['id']}\"\n" for r in recipes),
        encoding="utf-8",
    )
    (OUT / "12-drink-recipe-match.csv").write_text(
        "shortlist,status,recipe_name,recipe_id\n"
        + "".join(
            (
                "".join(
                    f"\"{m['target']}\",\"FOUND\",\"{h['name'].replace('\"','\"\"')}\",\"{h['id']}\"\n"
                    for h in m["matches"]
                )
                if m["matches"]
                else f"\"{m['target']}\",\"NOT FOUND\",\"\",\"\"\n"
            )
            for m in matches
        ),
        encoding="utf-8",
    )

    lines = [
        "# Makr Shakr staging check — 2026-09-25",
        "",
        "Staging only. No production `/drink/create` was called.",
        "",
        f"- Base URL: `{HOST}`",
        f"- Bar ID: `{BAR}`",
        "- JWT used from MST021 staging credentials (not stored here).",
        f"- Recipes extracted: **{len(recipes)}**",
        f"- 12-drink name match: **{found} / 12**",
        f"- Best list endpoint: `{best or 'none'}`",
        "",
        "## Endpoint checks",
        "",
        "| Check | HTTP | Result | Notes |",
        "|---|---:|---|---|",
    ]
    for c in checks:
        notes = (c["notes"] or "").replace("|", "\\|").replace("\n", " ")[:180]
        lines.append(f"| {c['name']} | {c['http']} | {c['result']} | {notes} |")

    lines += [
        "",
        "## 12-drink match on staging",
        "",
        "| Shortlist | Status | Recipe name | Recipe ID |",
        "|---|---|---|---|",
    ]
    for m in matches:
        if m["matches"]:
            for h in m["matches"]:
                lines.append(f"| {m['target']} | FOUND | {h['name']} | `{h['id']}` |")
        else:
            lines.append(f"| {m['target']} | NOT FOUND | — | — |")

    lines += [
        "",
        "## Next",
        "",
    ]
    if found == 12:
        lines.append("All 12 names exist on staging. Next: one test `POST /drink/create` on staging only, then map Toast GUIDs.")
    elif found == 0:
        lines.append("None of the 12 names are on the test menu (as Makr Shakr warned). Ask support to load Insert Coin Olympia drinks on test, or send admin portal access.")
    else:
        lines.append("Partial match. Ask support to add the missing drinks to the test menu.")

    (OUT / "makrshakr-staging-check.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(json.dumps({"found": found, "recipes": len(recipes), "best": best, "checks": checks}, indent=2, default=str))


if __name__ == "__main__":
    main()
