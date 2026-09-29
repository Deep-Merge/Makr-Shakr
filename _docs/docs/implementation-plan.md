# Toast × Makr Shakr — Implementation Plan

**Project:** Toast POS ↔ Makr Shakr robot bartender integration  
**Budget:** $4,000 USD (fixed)  
**Timeline:** about 3–5 weeks (depends on API access and vendor response times)  
**Scope:** one Toast location + one Makr Shakr bar  

---

## What we’re building

Toast stays the ordering and payment system. Makr Shakr stays the drink preparation system. I build the middle layer that connects them:

```
Toast order
    → integration service
    → confirm order is ready / not voided
    → identify robot drinks
    → map Toast item GUID → Makr Shakr recipe ID
    → send drink to Makr Shakr
    → record the result
```

Staff should not re-enter the same drink twice.

That’s the whole project.

---

## Project scope

This project covers one live venue setup:

- **One** Toast restaurant / location
- **One** Makr Shakr bar / controller
- **One** primary Toast order connection method  
  (webhook preferred where available; polling only if Toast’s setup requires it)
- Mapping of **existing** Makr Shakr recipes — recipe programming inside the robot is handled on the Makr Shakr side
- Standard Toast menu items mapped to standard Makr Shakr recipes  
  (ingredient-level modifier translation can be discussed separately if needed after API validation)
- A simple mapping / status screen so new drinks can be linked later without code changes
- Practical live-operation setup: secure config, logging, duplicate protection, and basic recovery

If something beyond this list is needed later, we can scope it as a follow-on change.

---

## Budget and timeline overview

| Milestone | Focus | Budget | Calendar |
|---|---|---:|---|
| **M1** | API validation + integration foundation | $1,500 | Week 1 – ~1.5 |
| **M2** | Complete Toast → robot workflow + reliability | $2,000 | Week ~1.5 – 3.5 |
| **M3** | Mapping maintenance + deployment + handover | $500 | Week ~3.5 – 5 |
| | **Total** | **$4,000** | **~3–5 weeks** |

**Best case (~3 weeks):** APIs and credentials are ready early, trigger event is clear, test orders are easy to place.

**Typical (~4 weeks):** a bit of vendor lag or one integration surprise (event shape, quantity behavior, prep-station config).

**Longer side (~5 weeks):** waiting on Toast access, production credentials, or menu decisions.

**Estimated timeline:** approximately 3–5 weeks, depending on Toast and Makr Shakr API access, vendor response times, test environment availability, and production credentials.

---

# Milestone 1 — API Validation & Integration Foundation

**Budget:** $1,500  
**Timing:** roughly Week 1 to Week 1.5  

### Goal

Confirm both systems connect cleanly, and build the backbone of the integration. The mapping screen comes later in Milestone 3.

### What’s included

1. **Toast access review**
   - Confirm Client ID / API secret / Location GUID
   - Confirm available scopes (Orders Read; Kitchen Read if needed)
   - Confirm restaurant / location identity

2. **Makr Shakr access review**
   - Validate test API base URL, bar ID, and auth
   - Confirm recipe list retrieval
   - Confirm drink-creation endpoint behavior

3. **Trigger decision**
   - Prefer `ORDER_PAID` or `ORDER_SENT` (whichever fits the venue workflow)
   - If webhook isn’t available for the account, fall back to the Toast-supported retrieval / polling approach
   - Document the chosen path as the **one** primary ingestion method

4. **Middleware foundation**
   - Backend integration service
   - Secure environment / secret configuration
   - Small database for orders, mappings, and request records
   - Toast order receive / retrieve path
   - Order / check parsing
   - Identify candidate robot drink lines
   - Pull or configure Makr Shakr recipe identifiers
   - Create the first Toast GUID → Makr Shakr recipe mappings
   - Basic operational logging

---

# Milestone 2 — Complete Toast → Robot Workflow

**Budget:** $2,000  
**Timing:** roughly Week 1.5 to Week 3.5  

### Goal

Take a ready Toast drink order all the way to Makr Shakr — correctly, once, with a recorded result. This is the main deliverable of the project.

### What’s included

1. **Order workflow**
   - Handle the selected Toast trigger / retrieval path
   - Validate payment / readiness state for the chosen workflow
   - Ignore voided / cancelled items **before** dispatch
   - Filter robot-enabled drinks only
   - Handle quantities correctly
   - Map Toast items to Makr Shakr recipe IDs
   - Submit drink requests to Makr Shakr
   - Store request / response details

2. **Reliability**
   - Prevent duplicate robot submissions when Toast retries or updates the same order
   - Controlled retry for temporary API / network failures
   - Configurable max retry count
   - Before retrying, check whether the robot already accepted the job
   - Keep failed jobs visible for recovery
   - Manual retry option for failed items

3. **Status tracking**

Simple status model:

- Pending  
- Processing  
- Submitted  
- Accepted  
- Failed  
- Cancelled  
- Unmapped  

4. **Testing**
   - End-to-end staging tests
   - Fix integration issues found during testing

### How robot drinks are identified

We’ll use whatever is cleanest for the final Toast setup. In practice, one of these:

1. Toast item GUID exists in an **active mapping**, and/or  
2. a designated Toast category / prep-station identifier (for example “Robot Bar”)

Default rule:

> If the Toast item has an active mapping → treat it as a robot drink.  
> If not → do not send it.

That way food and normal bar items never reach the robot by accident.

### Drink options / modifiers

The integration maps configured Toast menu items to existing Makr Shakr recipes.

If the venue needs different versions of a drink, the clean approach is separate Toast items and separate robot recipes — for example:

- Margarita  
- Spicy Margarita  
- Skinny Margarita  

Custom ingredient-level modifier translation (for example double tequila / no salt / extra lime rewriting the recipe on the fly) is not included unless we agree it separately after API validation and Makr Shakr clearly supports it.

### Cancellation

- Voided / cancelled **before** the drink is sent to the robot → not submitted  
- After the drink has already been sent → depends on what Makr Shakr’s API supports  

Once the robot has started preparing a drink, stopping it may not always be possible from Toast alone. We’ll confirm the practical process with you during setup.

---

# Milestone 3 — Mapping Maintenance, Deployment & Handover

**Budget:** $500  
**Timing:** roughly Week 3.5 to Week 5  

### Goal

Make the integration easy to run day to day, and leave your team able to add new drinks later without needing a developer for every menu change.

### What’s included

1. **Simple mapping / status screen**

- View current mappings  
- View unmapped Toast drinks  
- Assign a Makr Shakr recipe  
- Change an existing mapping  
- Enable / disable a mapping  
- Save changes  
- Review recent failures / statuses  

Example:

| Toast Item | Makr Shakr Recipe | Status |
|---|---|---|
| Mojito | Mojito | Mapped |
| Old Fashioned | Old Fashioned | Mapped |
| Espresso Martini | — | Unmapped |

2. **Deployment & configuration**
   - Environment configuration
   - Secure credentials setup
   - Deploy the integration service
   - Final smoke testing on the agreed live path

3. **Handover package**
   - How the integration works  
   - How to add / edit a drink mapping  
   - What the statuses mean  
   - How to retry a failed drink  
   - Basic troubleshooting notes  
   - Credential / environment notes for whoever hosts it  

---

## What you get for live use

- Secure configuration (credentials kept out of source code)  
- HTTPS endpoint  
- Database records for orders and robot requests  
- Duplicate protection  
- Controlled retries  
- Clear status tracking  
- Deployment to the agreed environment  
- A simple recovery path when something fails  
- Operating notes for your team  

This is a focused live integration for one venue.

---

## What gets logged

For support and troubleshooting, the system stores:

- Toast order ID  
- Toast item GUID  
- Makr Shakr recipe ID  
- Timestamp  
- Processing status  
- Attempt count  
- Robot request / reference ID (when available)  
- Error details when something fails  

API tokens and secrets are never written into logs.

---

## Recipe mapping

As part of setup, I will pull the available Makr Shakr recipe identifiers and map them to your Toast robot drinks.

This does **not** include creating or programming recipes inside Makr Shakr. Recipes stay managed in the Makr Shakr system; the integration uses those existing recipe IDs.

I’ll configure the current robotic-drink menu you provide for this Toast location and Makr Shakr bar. After handover, new drinks can be linked through the Milestone 3 mapping screen.

---

## What I need from you to start

### Toast

- Developer / Toast access invitation as needed  
- Client ID + API secret  
- Location GUID  
- Orders Read access (and Kitchen Read if we use that path)  
- Sandbox / test access if available  
- Preferred trigger: after paid, or after sent  
- Current robot drink menu list  
- Prep-station / category setup if used (for example “Robot Bar”)

### Makr Shakr

- API documentation for the relevant endpoints  
- Test bar credentials  
- Recipe list for the robotic drinks  
- Notes on drink creation / status behavior  
- Production credential process  
- Any known rate limits or token expiry rules  

### A few quick decisions

- Should the robot start after the order is paid, or after it is sent?  
- Should different drink options be separate menu items for v1?  
- What should staff do if a drink is voided after the robot has already started?

Clear answers here help Weeks 1–2 move faster.

---

## Outside this project

Not included in the $4,000 fixed scope:

- Creating / programming Makr Shakr drink recipes  
- Makr Shakr firmware or controller software changes  
- Hardware work or robot repair  
- Ingredient / inventory synchronization  
- Advanced Toast menu management beyond mapping needs  
- Custom ingredient-level modifier translation (unless agreed separately)  
- Multiple Toast restaurant locations  
- Multiple Makr Shakr robot locations  
- Mobile or customer-facing apps  
- Advanced reporting / analytics  
- Multi-user enterprise admin / RBAC  
- 24/7 support retainer  
- Ongoing hosting fees  
- Toast / Makr Shakr licensing or vendor fees  

If any of these become important later, we can price them as a separate follow-on.

---

## Milestone summaries

### Milestone 1 — API Validation & Integration Foundation — $1,500

Validate Toast and Makr Shakr API access, confirm the Toast order trigger, build the core integration service, receive and process Toast order data, and establish the initial Toast menu-item to Makr Shakr recipe mapping.

**Deliverable:** Working API connectivity, and Toast orders successfully processed and mapped to the correct robot recipe.

### Milestone 2 — End-to-End Robot Order Integration — $2,000

Complete the Toast-to-Makr Shakr workflow, including robot-drink filtering, order validation, quantities, recipe mapping, Makr Shakr drink submission, duplicate protection, basic retry/error handling, status tracking, and end-to-end testing.

**Deliverable:** Eligible Toast drink orders automatically create the correct Makr Shakr drink requests without duplicate submission.

### Milestone 3 — Mapping Management, Deployment & Handover — $500

Provide a simple mapping/status screen for maintaining new drinks, deploy and configure the integration, complete final production validation, and provide operating / handover notes.

**Deliverable:** Live integration deployed, and new Toast drinks can be mapped to Makr Shakr recipes without changing application code.

---

## When the project is complete

1. One configured Toast robot drink produces exactly one correct Makr Shakr request.  
2. Quantities, duplicates, non-robot items, unmapped items, and pre-dispatch voids behave as described above.  
3. Temporary Makr Shakr failures can be retried safely.  
4. Mappings can be maintained through the screen without code changes.  
5. The service is deployed in the agreed environment with credentials configured.  
6. Operating / handover notes are delivered.

That’s the finish line.
