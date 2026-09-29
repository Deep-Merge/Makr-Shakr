import json
import os
import urllib.error
import urllib.request
from pathlib import Path

HOST = "https://test-api.makrshakr.app"
BAR = "669787a5813676690d503eaf"
TOKEN = os.environ["MAKR_SHAKR_STAGING_JWT"]
RECIPE = "66a3aaa295a718e40a2f9232"
BODY = {"recipeId": RECIPE, "orderName": "M1 staging test - Test acqua"}
OUT = Path(__file__).resolve().parent / "drink-create-test.json"


def req(method: str, path: str, body: dict | None = None):
    data = None if body is None else json.dumps(body).encode("utf-8")
    headers = {
        "Authorization": f"Bearer {TOKEN}",
        "bar": BAR,
        "Accept": "application/json",
        "Content-Type": "application/json",
    }
    r = urllib.request.Request(HOST + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=60) as resp:
            raw = resp.read()
            parsed = json.loads(raw.decode("utf-8")) if raw else None
            return {"ok": True, "status": resp.status, "json": parsed}
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except Exception:
            parsed = raw.decode("utf-8", "replace")
        return {"ok": False, "status": e.code, "json": parsed}


create = req("POST", "/drink/create", BODY)
listing = req("GET", "/drink")
result = {"create": create, "queue": listing}
OUT.write_text(json.dumps(result, indent=2, default=str), encoding="utf-8")
print(json.dumps({"create_ok": create["ok"], "create_http": create["status"], "create": create["json"], "queue_http": listing["status"], "queue_count": (listing.get("json") or {}).get("count") if isinstance(listing.get("json"), dict) else None}, indent=2, default=str))
