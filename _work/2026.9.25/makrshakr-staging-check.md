# Makr Shakr staging check — 2026-09-25

Staging only. No production `/drink/create`. No live robot pour.

## What I did

1. Opened their Swagger at `https://test-api.makrshakr.app/api` (`/api-json`).
2. Called staging with the MST021 JWT + Bar ID.
3. Listed bar, categories, and recipes.
4. Compared names to the 12 Insert Coin Olympia drinks.

## Important URL fix

The PDF says BaseURL `https://test-api.makrshakr.app/api`  
That path is **docs only**. REST calls 404 if you keep `/api`.

Use:

| What | URL |
|---|---|
| Docs (browser) | `https://test-api.makrshakr.app/api` |
| Recipes | `GET https://test-api.makrshakr.app/recipes` |
| Categories | `GET https://test-api.makrshakr.app/category` |
| Bar | `GET https://test-api.makrshakr.app/bar` |
| Create drink | `POST https://test-api.makrshakr.app/drink/create` |

Headers (required):

```
Authorization: Bearer <staging JWT>
bar: 669787a5813676690d503eaf
```

`bar` is a header name, not `barId` / `x-bar-id`.

## Results

| Check | HTTP | Result |
|---|---:|---|
| GET `/api/recipes` (PDF path) | 404 | Wrong path |
| GET `/bar` | 200 | OK |
| GET `/category` | 200 | OK — 1 category: `Test` |
| GET `/recipes` | 200 | OK — **6 test recipes** |

**Bar**

- Name: `MST-021 - Insert Coin`
- ID: `669787a5813676690d503eaf`
- Status: `ACCEPTING_DRINKS`
- Place listed: Seattle

## Staging recipes (not the 12)

| Recipe name | Recipe ID |
|---|---|
| Test acqua | `66a3aaa295a718e40a2f9232` |
| TestUtilities | `66a3ab8cd650d6fb82fef5a0` |
| shakeit | `66a3abec95a718e40a2f9279` |
| aqcua+coca | `66a760fd95a718e40a2ff31c` |
| multivlv | `66a7695ad650d6fb82ff57b6` |
| Btle | `66a7732f95a718e40a2ff5ef` |

## 12-drink match: 0 / 12

Smash Bandicoot, Breath of the Wild, Fish Bowl, Health Potion, Mana Potion, Peachy Princess, The Vader, Chug Jug, Mango Rum Punch, Triforce, Blackberry Bourbon Smash, Master Sword — **none on test**.

This matches their email: test menu ≠ production.

## What you should do in Postman (same test)

1. Method **GET**
2. URL `https://test-api.makrshakr.app/recipes`
3. Headers:
   - `Authorization` = `Bearer` + staging JWT from the PDF
   - `bar` = `669787a5813676690d503eaf`
4. Send — you should see the 6 test drinks above.

Optional create test (staging only):

`POST https://test-api.makrshakr.app/drink/create`  
same headers, JSON body with recipe id `66a3aaa295a718e40a2f9232` (Test acqua).  
Only if you want to confirm enqueue. Don’t use production URL.

## Next

Email Makr Shakr support: load the 12 Insert Coin Olympia drinks on test, or send test admin portal access.

Then map Toast GUID → recipe ID.
