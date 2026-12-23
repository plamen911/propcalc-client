# Home insurance at daike.eu/imushtestvo: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** live since 2026-12-23.

**Goal:** Clients open and stay on `https://daike.eu/imushtestvo/`.

**Architecture:** The calculator stays in the Cloudflare Pages project `propcalc`. The messenger (`../daike-router`, live for Каското since 2026-12-23) shows it on daike.eu. Here only the fixed `/` addresses change; there it is one more name in the list.

**Tech Stack:** React 18, Vite 6, `node --test` (new here, no packages), Wrangler 4.

**Spec:** the decisions below, and `kaskoto/docs/daike-eu-messenger-plan.md`.

## Decisions

- Main address: `imushtestvo`. It is the official spelling, and Teodor's choice.
- `daike.eu/dom` as a short address for print: only if Teodor confirms it.
- `propcalc-dy7.pages.dev` keeps working, so old links and quotes still open. It names daike.eu as the main address.

## Checked on 2026-12-23

- `daike.eu/imushtestvo` and `daike.eu/dom` are free (404).
- The API accepts `https://daike.eu`: login, initial data and the PDF offer. No API deploy is needed.
- `vite build --base=./` gives relative file addresses.
- **The quote link would break.** „Отвори същата оферта в Chrome“ builds it from the root of the site, so on daike.eu it would open Laravel's home page instead of the offer.
- The login is saved in the browser as `jwt_token` and `user`. On daike.eu all calculators and Laravel share that storage.
- `deploy.sh` publishes a **preview, not the live version**, when the git branch is not `main`. The project is now on `office-email-from-api`.
- One commit is not live yet: `6ec6384`, the office email from the API. The live API already sends that email, so it can go out with this.

## Global Constraints

- **[ASK]** marks a step that changes something live. Get a yes for that step first.
- Prices, forms, texts and the declarations do not change.
- Commit messages have no attribution lines. The repository is public: no secrets.
- Nobody sends a test order or an email except Plamen: both are real.

## Review Focus

1. A client opens an offer link made on daike.eu. Expected: the same offer opens at `/imushtestvo/`. (Task 1)
2. An offer link made earlier on pages.dev. Expected: still opens. (Task 2)
3. The link is made on an address with ad parameters. Expected: they are not copied into the link. (Task 1)
4. The phone's Back button on step 3. Expected: step 2, not another site. (Task 2)
5. The address is typed with capitals or without the last slash. Expected: the calculator opens. (Task 3)

---

### Task 1: The calculator works from a folder

**Files:** Modify `vite.config.js`, `public/manifest.webmanifest`, `index.html`, `src/utils/quote-transfer.js`, `src/components/QuotePdfActions.jsx`, `src/services/auth.js`, `src/config/company.js`, `deploy.sh`, `package.json`, `CLAUDE.md`, `DEPLOYMENT.md`. Create `tests/folder.test.js`, `src/assets/daike-logo.jpg`.

**Interfaces:** Produces `quoteUrl(encoded: string, page: string): string` in `quote-transfer.js`: the page's folder plus `#oferta=` and the offer.

- [x] **Step 1:** Add the script `"test": "node --test tests/"` and write the failing tests:

| Test | Expected |
|---|---|
| `quoteUrl('abc', 'https://daike.eu/imushtestvo/?fbclid=x#y')` | `https://daike.eu/imushtestvo/#oferta=abc` |
| `quoteUrl('abc', 'https://propcalc-dy7.pages.dev/')` | `https://propcalc-dy7.pages.dev/#oferta=abc` |
| `manifest.webmanifest` | `start_url` and `scope` are `./`, no `id`, no icon address begins with `/` |
| `index.html` | canonical and `og:url` are `https://daike.eu/imushtestvo/` |

- [x] **Step 2:** `npm test`. Expected: all fail.
- [x] **Step 3:** Implement `quoteUrl`, and use it in `QuotePdfActions` with `window.location.href`. Change the manifest and add `base: './'`.
- [x] **Step 4:** `index.html`: canonical, `og:url`, `og:type` `website`, and `og:title` with the present title. No picture yet: Teodor has to send one.
- [x] **Step 5:** `auth.js`: the keys become `imushtestvo_jwt_token` and `imushtestvo_user`. Nothing is lost, because every opening of the page logs in again.
- [x] **Step 6:** Save `https://daike.eu/c/assets/logo.jpg` as `src/assets/daike-logo.jpg` and import it in `company.js`, so the logo does not depend on the Laravel site.
- [x] **Step 7:** `deploy.sh`: refuse uncommitted changes, run `npm test`, stop unless `dist/index.html` has `src="./assets/`, add `--branch=main` and `--dry-run`. Update the notes.
- [x] **Step 8:** `npm test && npm run lint && ./deploy.sh --dry-run`, after committing `Let the calculator run from any folder`. Expected: all pass, nothing published.
- [x] **Step 9:** Run the build behind the messenger's code on this computer, with real prices but orders and emails blocked, in Chromium and WebKit: steps 1–3, the offer link opens the same offer, no errors.
- [x] **Step 10: [ASK]** `./deploy.sh`. Then check `propcalc-dy7.pages.dev`: it opens, a price is calculated, and the logo and office email are shown.

### Task 2: A test address

**Files:** in `daike-router`: `src/index.js`, `wrangler.jsonc`, `test/index.test.js`.

- [x] **Step 1:** Write the failing test: `/imushtestvo/assets/a.js` and `/imushtestvo-test/assets/a.js` come from `https://propcalc-dy7.pages.dev/assets/a.js`. Add both names to `calculators`. Only `daike.eu/imushtestvo-test*` gets a route.
- [x] **Step 2: [ASK]** Commit, `./deploy.sh`.
- [x] **Step 3:** Playwright at 375 and 1200px on `https://daike.eu/imushtestvo-test/`: steps 1–3 with real prices, the PDF offer loads, the offer link opens the same offer, Back returns one step, and no console errors. An offer link from pages.dev still opens there. No order and no email.
- [x] **Step 4:** Каското at `daike.eu/kaskoto/` still opens.
- [x] **Step 5:** Plamen, on a phone: a PDF offer, the offer by email to himself, one test order with its emails. Tell the office first.

### Task 3: Go live

- [x] **Step 1: [ASK]** In `daike-router`: add the route `daike.eu/imushtestvo*`, remove the test name and its route, publish, push. No redirect stands in front, so **this is the moment it goes live**.
- [x] **Step 2:** Repeat Task 2 steps 3 and 4 on `/imushtestvo/`. `/imushtestvo?fbclid=x` → `/imushtestvo/?fbclid=x`.
- [x] **Step 3: [ASK]** A Redirect Rule „Имущество: short links“ to `https://daike.eu/imushtestvo/` (302, query string kept), for capital letters and common misspellings:
  `(lower(http.request.uri.path) in {"/imushtestvo" "/imushtestvo/" "/imushestvo" "/imushestvo/" "/imustestvo" "/imustestvo/"} and http.request.uri.path ne "/imushtestvo" and http.request.uri.path ne "/imushtestvo/")`
  If Teodor confirms it, also `"/dom" "/dom/"`.
- [x] **Step 4:** `deploy.sh` here also checks that `https://daike.eu/imushtestvo/` serves the new version, as in Каското.

**To go back:** remove the route in `daike-router/wrangler.jsonc` and publish. `propcalc-dy7.pages.dev` works all the time.

## Answered on 2026-12-23

1. `daike.eu/dom`: not for now.
2. The picture for Facebook and Viber: `public/og-imushtestvo.jpg`, made from the calculator's own header.
