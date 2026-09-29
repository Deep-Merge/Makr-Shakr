import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

OUT = Path(__file__).resolve().parent
HOST = "https://ws-api.toasttab.com"
RESTAURANT = "d972c393-f669-4472-80bd-bd4e73bb4c48"
CLIENT_ID = os.environ["TOAST_CLIENT_ID"]
CLIENT_SECRET = os.environ["TOAST_CLIENT_SECRET"]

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
    s = (s or "").lower()
    s = s.replace("'", "").replace("’", "")
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def request(method: str, url: str, token: str | None = None, body: dict | None = None, restaurant: bool = False):
    data = None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if restaurant:
        headers["Toast-Restaurant-External-ID"] = RESTAURANT
    if body is not None:
        data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=90) as resp:
            raw = resp.read()
            try:
                parsed = json.loads(raw.decode("utf-8"))
            except Exception:
                parsed = None
            return {
                "ok": True,
                "status": resp.status,
                "bytes": len(raw),
                "json": parsed,
                "error": None,
            }
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except Exception:
            parsed = {"raw": raw[:500].decode("utf-8", "replace")}
        return {
            "ok": False,
            "status": e.code,
            "bytes": len(raw),
            "json": parsed,
            "error": parsed.get("message") if isinstance(parsed, dict) else str(e),
        }
    except Exception as e:
        return {"ok": False, "status": None, "bytes": 0, "json": None, "error": str(e)}


def walk_items(node, trail, items):
    if isinstance(node, dict):
        name = node.get("name") or node.get("displayName") or node.get("kitchenName")
        guid = node.get("guid")
        if name and guid and (
            "price" in node
            or "pricingRules" in node
            or node.get("itemType")
            or "sku" in node
            or "plu" in node
            or "calories" in node
        ):
            items.append(
                {
                    "name": name,
                    "guid": guid,
                    "kitchenName": node.get("kitchenName") or "",
                    "path": " > ".join(trail + [name]),
                    "visibility": str(node.get("visibility") or node.get("visibilityMode") or ""),
                }
            )
        next_trail = trail + ([name] if name and name not in trail[-1:] else [])
        for v in node.values():
            walk_items(v, next_trail, items)
    elif isinstance(node, list):
        for v in node:
            walk_items(v, trail, items)


def match_targets(items):
    by_norm = {}
    for it in items:
        by_norm.setdefault(norm(it["name"]), []).append(it)
        kn = norm(it.get("kitchenName") or "")
        if kn:
            by_norm.setdefault(kn, []).append(it)

    results = []
    for target in TARGETS:
        n = norm(target)
        hits = list(by_norm.get(n, []))
        if target == "The Vader" and not hits:
            hits = list(by_norm.get("vader", []))
        if not hits:
            for key, vals in by_norm.items():
                if n in key or key in n:
                    hits.extend(vals)
        # unique by guid
        seen = set()
        uniq = []
        for h in hits:
            if h["guid"] not in seen:
                seen.add(h["guid"])
                uniq.append(h)
        results.append({"target": target, "matches": uniq})
    return results


def main():
    checks = []

    login = request(
        "POST",
        f"{HOST}/authentication/v1/authentication/login",
        body={
            "clientId": CLIENT_ID,
            "clientSecret": CLIENT_SECRET,
            "userAccessType": "TOAST_MACHINE_CLIENT",
        },
    )
    token = None
    scopes = ""
    if login["ok"] and isinstance(login["json"], dict):
        token = (login["json"].get("token") or {}).get("accessToken")
        scopes = (login["json"].get("token") or {}).get("scope") or ""
    checks.append(
        {
            "name": "Toast login",
            "method": "POST",
            "url": f"{HOST}/authentication/v1/authentication/login",
            "result": "SUCCESS" if login["ok"] else "FAILED",
            "http": login["status"],
            "notes": f"scopes={scopes}" if scopes else (login.get("error") or ""),
        }
    )

    now = datetime.now(timezone.utc)
    start = (now - timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    end = now.strftime("%Y-%m-%dT%H:%M:%S.000Z")
    biz = now.strftime("%Y%m%d")

    jwt_scopes = ""
    jwt_type = ""
    if token and token.count(".") >= 2:
        import base64

        pad = token.split(".")[1] + "=" * ((4 - len(token.split(".")[1]) % 4) % 4)
        payload = json.loads(base64.urlsafe_b64decode(pad.encode("ascii")))
        jwt_scopes = payload.get("scope") or ""
        jwt_type = payload.get("https://toasttab.com/type") or ""
        if jwt_scopes:
            scopes = jwt_scopes
        checks[-1]["notes"] = f"token type={jwt_type}; jwt scopes={jwt_scopes or 'none'}"

    endpoints = [
        ("GET partners connectedRestaurants", f"{HOST}/partners/v1/connectedRestaurants?pageSize=50", False),
        ("GET partners restaurants", f"{HOST}/partners/v1/restaurants", False),
        ("GET menus v2", f"{HOST}/menus/v2/menus", True),
        ("GET restaurants v1 (screenshot GUID)", f"{HOST}/restaurants/v1/restaurants/d972c393-f669-4472-80bd-d4e73bb4c488", True),
        ("GET restaurants v1 (connected GUID)", f"{HOST}/restaurants/v1/restaurants/{RESTAURANT}", True),
        ("GET ordersBulk last 1h", f"{HOST}/orders/v2/ordersBulk?startDate={urllib.parse.quote(start)}&endDate={urllib.parse.quote(end)}&pageSize=5&page=1", True),
        ("GET orders v2 by businessDate", f"{HOST}/orders/v2/orders?businessDate={biz}", True),
        ("GET kitchen (expect deny)", f"{HOST}/kitchen/v1/orders", True),
        ("GET config (expect maybe deny)", f"{HOST}/config/v2/preModifierGroups", True),
    ]

    menus_json = None
    connected = []
    for name, url, need_rest in endpoints:
        res = request("GET", url, token=token, restaurant=need_rest)
        note = ""
        if res["ok"]:
            if isinstance(res["json"], list):
                note = f"{len(res['json'])} records, {res['bytes']} bytes"
            elif isinstance(res["json"], dict):
                note = f"object keys={list(res['json'].keys())[:12]}, {res['bytes']} bytes"
            else:
                note = f"{res['bytes']} bytes"
        else:
            note = res.get("error") or "error"
        checks.append(
            {
                "name": name,
                "method": "GET",
                "url": url.split("?")[0],
                "result": "ALLOWED" if res["ok"] else "DENIED / FAILED",
                "http": res["status"],
                "notes": note,
            }
        )
        if name.startswith("GET menus") and res["ok"]:
            menus_json = res["json"]
        if "connectedRestaurants" in name or name == "GET partners restaurants":
            payload = res.get("json")
            rows = []
            if isinstance(payload, dict):
                rows = payload.get("results") or payload.get("restaurants") or payload.get("data") or []
            elif isinstance(payload, list):
                rows = payload
            for r in rows:
                if isinstance(r, dict):
                    connected.append(
                        {
                            "name": r.get("restaurantName") or r.get("name") or "",
                            "guid": r.get("restaurantGuid") or r.get("guid") or "",
                            "group": r.get("managementGroupGuid") or "",
                            "deleted": r.get("deleted"),
                        }
                    )

    items = []
    if menus_json is not None:
        walk_items(menus_json, [], items)
        # de-dupe
        uniq = {}
        for it in items:
            uniq[it["guid"]] = it
        items = sorted(uniq.values(), key=lambda x: x["name"].lower())

    matches = match_targets(items) if items else []

    items_path = OUT / "toast-menu-items.csv"
    with items_path.open("w", encoding="utf-8", newline="") as f:
        f.write("name,guid,kitchenName,path\n")
        for it in items:
            def q(v):
                return '"' + str(v).replace('"', '""') + '"'
            f.write(",".join(q(it[k]) for k in ("name", "guid", "kitchenName", "path")) + "\n")

    mapping_rows = []
    for row in matches:
        if row["matches"]:
            for m in row["matches"]:
                mapping_rows.append((row["target"], "FOUND", m["guid"], m["name"], m["path"]))
        else:
            mapping_rows.append((row["target"], "NOT FOUND", "", "", ""))

    map_path = OUT / "12-drink-guid-mapping.csv"
    with map_path.open("w", encoding="utf-8", newline="") as f:
        f.write("shortlist_name,status,toast_item_guid,toast_item_name,menu_path\n")
        for r in mapping_rows:
            f.write(",".join('"' + str(c).replace('"', '""') + '"' for c in r) + "\n")

    found_n = sum(1 for r in matches if r["matches"])
    lines = []
    lines.append("# Toast API check — 2026-09-16")
    lines.append("")
    lines.append("Checked Toast production API with the Client ID / Secret the client sent (labeled Makr Shakr, actually Toast).")
    lines.append("")
    lines.append(f"- API host: `{HOST}`")
    lines.append(f"- Restaurant Location GUID: `{RESTAURANT}`")
    lines.append(f"- Client type: `TOAST_MACHINE_CLIENT`")
    lines.append(f"- Login scopes: `{scopes or 'n/a'}`")
    lines.append("- Secrets / access tokens are **not** stored in this folder.")
    lines.append("")
    lines.append("## What I can read")
    lines.append("")
    lines.append("| Check | Method | HTTP | Result | Notes |")
    lines.append("|---|---|---:|---|---|")
    for c in checks:
        url = c["url"].replace("|", "\\|")
        notes = (c["notes"] or "").replace("|", "\\|").replace("\n", " ")
        lines.append(f"| {c['name']} | {c['method']} `{url}` | {c['http']} | {c['result']} | {notes} |")
    lines.append("")
    lines.append("## Connected restaurants (this API client)")
    lines.append("")
    if connected:
        lines.append("| Restaurant | Location GUID | Management group |")
        lines.append("|---|---|---|")
        for r in connected:
            lines.append(f"| {r['name'] or '—'} | `{r['guid']}` | `{r['group']}` |")
    else:
        lines.append("None. This client is not connected to any Toast restaurant yet, including the GUID from Patrick’s screenshot.")
    lines.append("")
    lines.append("## What I can do now")
    lines.append("")
    lines.append("- Authenticate and get a Bearer token (24 hours).")
    if any(c["name"].startswith("GET menus") and c["result"] == "ALLOWED" for c in checks):
        lines.append(f"- Read the live Toast menu ({len(items)} unique items extracted).")
        lines.append(f"- Match the 12 robot drinks to Toast item GUIDs: **{found_n} / 12 found**.")
    else:
        lines.append("- Menu read failed — cannot match GUIDs yet.")
    if any("orders" in c["name"] and c["result"] == "ALLOWED" for c in checks):
        lines.append("- Read recent orders (`orders:read`).")
    else:
        lines.append("- Order read was not confirmed on this check (denied or empty/error).")
    lines.append("- Cannot call Makr Shakr (no robot credentials).")
    lines.append("- Kitchen API is not in this client's scopes.")
    lines.append("")
    lines.append("## 12-drink GUID match")
    lines.append("")
    lines.append("| Shortlist | Status | Toast item name | Toast item GUID | Path |")
    lines.append("|---|---|---|---|---|")
    for row in matches:
        if row["matches"]:
            for m in row["matches"]:
                lines.append(
                    f"| {row['target']} | FOUND | {m['name']} | `{m['guid']}` | {m['path']} |"
                )
        else:
            lines.append(f"| {row['target']} | NOT FOUND | — | — | — |")
    lines.append("")
    lines.append("## Files")
    lines.append("")
    lines.append("- `toast-menu-items.csv` — all extracted menu items (name + GUID)")
    lines.append("- `12-drink-guid-mapping.csv` — shortlist match results")
    lines.append("")
    lines.append("## Still needed")
    lines.append("")
    lines.append("- Makr Shakr API access + recipe IDs for the matched drinks")
    lines.append("- Confirm whether unpaid/paid order events will be read via orders polling (no kitchen:read on this token)")
    lines.append("")

    (OUT / "toast-api-check.md").write_text("\n".join(lines), encoding="utf-8")
    print(json.dumps({"found": found_n, "items": len(items), "connected": connected, "checks": checks}, indent=2, default=str))


if __name__ == "__main__":
    main()
