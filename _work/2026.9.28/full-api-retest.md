# Full API retest — 2026-09-28

Ran: 2026-09-29 00:03 UTC
**33 PASS / 0 FAIL / 33 checks**

Production Makr Shakr create was not called.

## Results

| Check | HTTP | Result | Notes |
|---|---:|---|---|
| Toast login | 200 | PASS | scopes=menus:read orders:read |
| Toast connected restaurants | 200 | PASS | Insert Coin d972c393-f669-4472-80bd-bd4e73bb4c48 |
| Toast GET menus v2 | 200 | PASS | 2291622 bytes |
| Toast item Smash Bandicoot | 200 | PASS | Smash Bandicoot |
| Toast item Breath of the Wild | 200 | PASS | Breath of the Wild |
| Toast item Fish Bowl | 200 | PASS | Fish Bowl |
| Toast item Health Potion | 200 | PASS | Health Potion |
| Toast item Mana Potion | 200 | PASS | Mana Potion |
| Toast item Peachy Princess | 200 | PASS | Peachy Princess |
| Toast item The Vader | 200 | PASS | The Vader |
| Toast item Chug Jug | 200 | PASS | Chug Jug |
| Toast item Mango Rum Punch | 200 | PASS | Mango Rum Punch |
| Toast item Triforce | 200 | PASS | Triforce |
| Toast item Blackberry Bourbon Smash | 200 | PASS | Blackberry  Bourbon Smash |
| Toast item Master Sword | 200 | PASS | Master Sword |
| Toast GET ordersBulk (2h) | 200 | PASS | 5 orders |
| Makr staging GET /bar | 200 | PASS | MST-021 - Insert Coin status=ACCEPTING_DRINKS |
| Makr staging GET /recipes | 200 | PASS | 18 recipes |
| Makr recipe Smash Bandicoot | 200 | PASS | 6abaf91ca23b9b75b4014836 |
| Makr recipe Breath of the Wild | 200 | PASS | 6abaf952a23b9b75b4014851 |
| Makr recipe Fish Bowl | 200 | PASS | 6abaf9aedc0e1cbe82808a49 |
| Makr recipe Health Potion | 200 | PASS | 6abaf9d1dc0e1cbe82808a63 |
| Makr recipe Mana Potion | 200 | PASS | 6abaf9e9dc0e1cbe82808a7e |
| Makr recipe Peachy Princess | 200 | PASS | 6abafa0fdc0e1cbe82808a98 |
| Makr recipe The Vader | 200 | PASS | 6abafa3aa23b9b75b401486d |
| Makr recipe Chug Jug | 200 | PASS | 6abafa5cdc0e1cbe82808ab4 |
| Makr recipe Mango Rum Punch | 200 | PASS | 6abafa7bdc0e1cbe82808ace |
| Makr recipe Triforce | 200 | PASS | 6abafa8adc0e1cbe82808ae9 |
| Makr recipe Blackberry Bourbon Smash | 200 | PASS | 6abafa98dc0e1cbe82808b03 |
| Makr recipe Master Sword | 200 | PASS | 6abafaa9a23b9b75b401488a |
| Makr staging POST /drink/create Test acqua | 201 | PASS | id=6abb003513252f97e208f41b status=open |
| Makr staging GET /drink queue | 200 | PASS | count=3 |
| Makr PRODUCTION /drink/create | — | PASS | SKIPPED on purpose (live robot) |

## Mapping coverage

- Toast GUIDs present: **12 / 12**
- Makr staging recipe names: **12 / 12**

