# Toast API check — 2026-09-16

Live check against the credentials the client sent (labeled “Makr Shakr”, actually **Toast**).

Secrets and access tokens are **not** stored in this folder.

## Restaurant

| Field | Value |
|---|---|
| Name | Insert Coin |
| Correct Location GUID | `d972c393-f669-4472-80bd-bd4e73bb4c48` |
| Screenshot GUID (typo — do not use) | `d972c393-f669-4472-80bd-d4e73bb4c488` |
| Management group | `cc99e586-dc4c-4762-b84e-0be200b728d5` |
| API host | `https://ws-api.toasttab.com` |
| Client type | `TOAST_MACHINE_CLIENT` / `INDEPENDENT_PARTNER` |
| Token scopes | `menus:read` `orders:read` |

The screenshot GUID was off by a few characters. Menus/orders failed until we used the GUID from `partners/v1/connectedRestaurants`.

## What I checked and the result

| # | Check | Method / URL | HTTP | Result | Meaning |
|---|---|---|---:|---|---|
| 1 | Login | POST `/authentication/v1/authentication/login` | 200 | SUCCESS | Credentials work. Bearer token ~24h. |
| 2 | Connected restaurants | GET `/partners/v1/connectedRestaurants` | 200 | ALLOWED | 1 restaurant: Insert Coin. |
| 3 | Partner restaurant list | GET `/partners/v1/restaurants` | 200 | ALLOWED | Same 1 restaurant. |
| 4 | Live menu | GET `/menus/v2/menus` | 200 | ALLOWED | Full menu (~2.1 MB). 1389 unique items extracted. |
| 5 | Restaurant profile (screenshot GUID) | GET `/restaurants/v1/restaurants/{wrong}` | 403 | DENIED | Wrong GUID + no `restaurants:read` scope. |
| 6 | Restaurant profile (correct GUID) | GET `/restaurants/v1/restaurants/{correct}` | 403 | DENIED | No `restaurants:read` scope. Not needed to map drinks. |
| 7 | Recent orders (bulk, last 1h) | GET `/orders/v2/ordersBulk` | 200 | ALLOWED | 5 orders returned. Can read order lines. |
| 8 | Order IDs (today) | GET `/orders/v2/orders?businessDate=…` | 200 | ALLOWED | 6 order GUIDs today. |
| 9 | Kitchen tickets | GET `/kitchen/v1/orders` | 404 | DENIED | No kitchen access. Don’t use Kitchen / “Robot Bar” poll. |
| 10 | Config / pre-modifiers | GET `/config/v2/preModifierGroups` | 403 | DENIED | No config scope. |
| 11 | Makr Shakr API | — | — | NOT TESTED | No robot credentials yet. |

## What I can read

Yes:

- Toast login / token
- Which restaurant is connected (Insert Coin)
- Full Toast menu (names + item GUIDs + groups)
- Recent / today’s orders (order GUID, items, quantities, voids, payment state)

No:

- Kitchen tickets / prep-station routing
- Restaurant config / labor / analytics
- Makr Shakr recipes or drink-create

## What I can do now

1. Match the 12 robot drinks to Toast item GUIDs — **done, 12/12**.
2. Poll Toast orders and look for those 12 GUIDs.
3. Build the mapping table on the Toast side.

Cannot yet send a drink to the robot.

## 12-drink GUID match — all found

All 12 are on menu **Drink > Cocktails (21+) (No Refunds)**.

| Shortlist | Status | Toast item name | Toast item GUID |
|---|---|---|---|
| Smash Bandicoot | FOUND | Smash Bandicoot | `0c2ef898-e812-474d-a6e6-30bdeb58d4d4` |
| Breath of the Wild | FOUND | Breath of the Wild | `7ab40a11-42bc-4767-a601-1c586aa1431b` |
| Fish Bowl | FOUND | Fish Bowl | `10b67c71-eaf4-48f9-8153-560dc3167aff` |
| Health Potion | FOUND | Health Potion | `6e6a6256-5fc8-4155-a352-9d49e25bd419` |
| Mana Potion | FOUND | Mana Potion | `5c150294-c936-4a2f-af9c-864d20556bd4` |
| Peachy Princess | FOUND | Peachy Princess | `d9a72121-8970-4219-b926-030bf4b02f82` |
| The Vader | FOUND | The Vader | `f02b3d3e-a10e-46b8-882f-ebc8f94a2067` |
| Chug Jug | FOUND | Chug Jug | `6b50a185-7a6b-4a69-be26-2888074e8f5f` |
| Mango Rum Punch | FOUND | Mango Rum Punch | `5b3bee32-8911-42b7-9a7f-ff65c049a22c` |
| Triforce | FOUND | Triforce | `d9e7ccb0-5474-4be3-a14a-37fbcd07028e` |
| Blackberry Bourbon Smash | FOUND | Blackberry  Bourbon Smash | `6b9dca8d-858f-4fd6-824a-a9ce7dc41c5e` |
| Master Sword | FOUND | Master Sword | `f74a8293-283d-4c91-903a-99e118d22ba8` |

Toast name for Blackberry has a double space: `Blackberry  Bourbon Smash`. Same drink.

## Files in this folder

| File | What it is |
|---|---|
| `toast-api-check.md` | This report |
| `12-drink-guid-mapping.csv` | Shortlist → Toast GUID |
| `toast-menu-items.csv` | All extracted menu items (name + GUID) |
| `_check_toast.py` | Script used for this check |

## Still needed

- Makr Shakr API access
- Makr Shakr recipe IDs for these same 12 drinks
- Then: Toast item GUID → Makr Shakr recipe ID → create drink
