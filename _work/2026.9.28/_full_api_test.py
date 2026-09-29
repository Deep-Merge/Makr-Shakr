import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

OUT = Path(__file__).resolve().parent
TOAST_HOST = "https://ws-api.toasttab.com"
TOAST_REST = "d972c393-f669-4472-80bd-bd4e73bb4c48"
MS_HOST = "https://test-api.makrshakr.app"
MS_BAR = "669787a5813676690d503eaf"
MS_TEST_RECIPE = "66a3aaa295a718e40a2f9232"

TARGETS = [
    ("Smash Bandicoot", "0c2ef898-e812-474d-a6e6-30bdeb58d4d4"),
    ("Breath of the Wild", "7ab40a11-42bc-4767-a601-1c586aa1431b"),
    ("Fish Bowl", "10b67c71-eaf4-48f9-8153-560dc3167aff"),
    ("Health Potion", "6e6a6256-5fc8-4155-a352-9d49e25bd419"),
    ("Mana Potion", "5c150294-c936-4a2f-af9c-864d20556bd4"),
    ("Peachy Princess", "d9a72121-8970-4219-b926-030bf4b02f82"),
    ("The Vader", "f02b3d3e-a10e-46b8-882f-ebc8f94a2067"),
    ("Chug Jug", "6b50a185-7a6b-4a69-be26-2888074e8f5f"),
    ("Mango Rum Punch", "5b3bee32-8911-42b7-9a7f-ff65c049a22c"),
    ("Triforce", "d9e7ccb0-5474-4be3-a14a-37fbcd07028e"),
    ("Blackberry Bourbon Smash", "6b9dca8d-858f-4fd6-824a-a9ce7dc41c5e"),
    ("Master Sword", "f74a8293-283d-4c91-903a-99e118d22ba8"),
]


def norm(s: str) -> str:
    s = (s or "").lower().replace("'", "").replace("’", "")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", s)).strip()


def http(method, url, headers=None, body=None):
    data = None if body is None else json.dumps(body).encode("utf-8")
    hdrs = {"Content-Type": "application/json", "Accept": "application/json"}
    if headers:
        hdrs.update(headers)
    req = urllib.request.Request(url, data=data, headers=hdrs, method=method)
    try:
        with urllib.request.urlopen(req, timeout=90) as resp:
            raw = resp.read()
            parsed = json.loads(raw.decode("utf-8")) if raw else None
            return True, resp.status, parsed, None
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except Exception:
            parsed = raw[:300].decode("utf-8", "replace")
        msg = parsed.get("message") if isinstance(parsed, dict) else str(parsed)
        return False, e.code, parsed, msg
    except Exception as e:
        return False, None, None, str(e)


rows = []


def add(name, ok, http_status, notes):
    rows.append(
        {
            "name": name,
            "result": "PASS" if ok else "FAIL",
            "http": http_status,
            "notes": (notes or "").replace("\n", " ")[:240],
        }
    )


# --- Toast ---
ok, st, login, err = http(
    "POST",
    f"{TOAST_HOST}/authentication/v1/authentication/login",
    body={
        "clientId": os.environ["TOAST_CLIENT_ID"],
        "clientSecret": os.environ["TOAST_CLIENT_SECRET"],
        "userAccessType": "TOAST_MACHINE_CLIENT",
    },
)
token = None
scopes = ""
if ok and isinstance(login, dict):
    token = (login.get("token") or {}).get("accessToken")
    scopes = (login.get("token") or {}).get("scope") or ""
add("Toast login", ok and bool(token), st, f"scopes={scopes}" if token else (err or "no token"))

th = {"Authorization": f"Bearer {token}", "Toast-Restaurant-External-ID": TOAST_REST} if token else {}

ok, st, conn, err = http("GET", f"{TOAST_HOST}/partners/v1/connectedRestaurants?pageSize=20", headers={"Authorization": f"Bearer {token}"} if token else None)
names = []
if ok and isinstance(conn, dict):
    for r in conn.get("results") or []:
        names.append(f"{r.get('restaurantName')} {r.get('restaurantGuid')}")
add("Toast connected restaurants", ok, st, "; ".join(names) or (err or ""))

ok, st, menus, err = http("GET", f"{TOAST_HOST}/menus/v2/menus", headers=th)
add("Toast GET menus v2", ok, st, f"{len(json.dumps(menus)) if menus else 0} bytes" if ok else (err or ""))

toast_by_guid = {}


def walk(node):
    if isinstance(node, dict):
        if node.get("guid") and node.get("name"):
            toast_by_guid[node["guid"]] = node.get("name")
        for v in node.values():
            walk(v)
    elif isinstance(node, list):
        for v in node:
            walk(v)


if menus:
    walk(menus)

toast_hits = 0
for name, guid in TARGETS:
    found = guid in toast_by_guid
    if found:
        toast_hits += 1
    add(f"Toast item {name}", found, 200 if menus else None, toast_by_guid.get(guid, "GUID not in menu"))

now = datetime.now(timezone.utc)
start = (now - timedelta(hours=2)).strftime("%Y-%m-%dT%H:%M:%S.000Z")
end = now.strftime("%Y-%m-%dT%H:%M:%S.000Z")
ok, st, bulk, err = http(
    "GET",
    f"{TOAST_HOST}/orders/v2/ordersBulk?startDate={urllib.parse.quote(start)}&endDate={urllib.parse.quote(end)}&pageSize=5&page=1",
    headers=th,
)
n = len(bulk) if isinstance(bulk, list) else 0
add("Toast GET ordersBulk (2h)", ok, st, f"{n} orders" if ok else (err or ""))

# --- Makr Shakr staging ---
mh = {"Authorization": f"Bearer {os.environ['MAKR_SHAKR_STAGING_JWT']}", "bar": MS_BAR}

ok, st, bar, err = http("GET", f"{MS_HOST}/bar", headers=mh)
add("Makr staging GET /bar", ok, st, f"{(bar or {}).get('name')} status={(bar or {}).get('status')}" if ok else (err or ""))

ok, st, rec, err = http("GET", f"{MS_HOST}/recipes", headers=mh)
recipes = (rec or {}).get("data") if isinstance(rec, dict) else []
add("Makr staging GET /recipes", ok, st, f"{len(recipes)} recipes" if ok else (err or ""))

by_name = {}
for r in recipes:
    by_name.setdefault(norm(r.get("name", "")), []).append(r)

ms_hits = 0
map_rows = []
for name, guid in TARGETS:
    hits = by_name.get(norm(name), [])
    if name == "The Vader" and not hits:
        hits = by_name.get("vader", [])
    okm = bool(hits)
    if okm:
        ms_hits += 1
        rid = hits[0].get("id") or hits[0].get("_id")
        map_rows.append((name, guid, rid, hits[0].get("name")))
        add(f"Makr recipe {name}", True, 200, rid)
    else:
        add(f"Makr recipe {name}", False, 200 if ok else None, "not on staging menu")

ok, st, created, err = http(
    "POST",
    f"{MS_HOST}/drink/create",
    headers=mh,
    body={"recipeId": MS_TEST_RECIPE, "orderName": "Full API retest - Test acqua"},
)
cid = (created or {}).get("id") if isinstance(created, dict) else None
cstat = (created or {}).get("status") if isinstance(created, dict) else None
add("Makr staging POST /drink/create Test acqua", ok and st == 201, st, f"id={cid} status={cstat}" if ok else (err or ""))

ok, st, q, err = http("GET", f"{MS_HOST}/drink", headers=mh)
qcount = (q or {}).get("count") if isinstance(q, dict) else None
add("Makr staging GET /drink queue", ok, st, f"count={qcount}" if ok else (err or ""))

# production create must NOT be called — document skip
add("Makr PRODUCTION /drink/create", True, None, "SKIPPED on purpose (live robot)")

passed = sum(1 for r in rows if r["result"] == "PASS")
failed = sum(1 for r in rows if r["result"] == "FAIL")

md = [
    "# Full API retest — 2026-09-28",
    "",
    f"Ran: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}",
    f"**{passed} PASS / {failed} FAIL / {len(rows)} checks**",
    "",
    "Production Makr Shakr create was not called.",
    "",
    "## Results",
    "",
    "| Check | HTTP | Result | Notes |",
    "|---|---:|---|---|",
]
for r in rows:
    md.append(f"| {r['name']} | {r['http'] if r['http'] is not None else '—'} | {r['result']} | {r['notes'].replace('|', '/')} |")

md += [
    "",
    f"## Mapping coverage",
    "",
    f"- Toast GUIDs present: **{toast_hits} / 12**",
    f"- Makr staging recipe names: **{ms_hits} / 12**",
    "",
]

(OUT / "full-api-retest.md").write_text("\n".join(md) + "\n", encoding="utf-8")
print(json.dumps({"passed": passed, "failed": failed, "toast_hits": toast_hits, "ms_hits": ms_hits, "create_id": cid, "create_status": cstat}, indent=2))
