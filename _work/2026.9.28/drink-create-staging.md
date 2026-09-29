# Staging drink/create test — 2026-09-28

Staging only: `https://test-api.makrshakr.app`  
Not production: do not use `ws-door.makrshakr.app`

## Result (we ran this)

| Field | Value |
|---|---|
| HTTP | **201 Created** |
| Drink ID | `6abafc6213252f97e208f417` |
| Recipe | Test acqua (`66a3aaa295a718e40a2f9232`) |
| Order name | M1 staging test - Test acqua |
| Status | `open` |
| Bar | `669787a5813676690d503eaf` |

`GET /drink` after create returned the queue (count 2). **Create works on staging.**

Check **Drink Queue** / **Production** in test-console — you should see this job.

## Postman

1. Method: **POST**
2. URL: `https://test-api.makrshakr.app/drink/create`
3. Headers:
   - `Authorization` = `Bearer` + staging JWT (from MST021 PDF)
   - `bar` = `669787a5813676690d503eaf`
   - `Content-Type` = `application/json`
4. Body → raw → JSON:

```json
{
  "recipeId": "66a3aaa295a718e40a2f9232",
  "orderName": "M1 staging test - Test acqua"
}
```

5. Send → expect **201** and an `id` + `"status": "open"`

To list the queue:

**GET** `https://test-api.makrshakr.app/drink`  
Same two headers (`Authorization`, `bar`).

## curl

```bash
curl -X POST "https://test-api.makrshakr.app/drink/create" ^
  -H "Authorization: Bearer YOUR_STAGING_JWT" ^
  -H "bar: 669787a5813676690d503eaf" ^
  -H "Content-Type: application/json" ^
  -d "{\"recipeId\":\"66a3aaa295a718e40a2f9232\",\"orderName\":\"M1 staging test - Test acqua\"}"
```

## Do not

- Use production base URL or production JWT
- Click ORDER on the 12 venue drinks
- Expect the live Olympia robot to move (this is the test bar)
