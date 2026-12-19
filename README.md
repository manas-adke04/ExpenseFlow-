# ExpenseFlow — Personal Finance Tracker

**A MERN-stack personal finance tracker to log income and expenses, see where your money goes each month, and keep category budgets in check.**

Built for the Frigga Cloud Labs Software Developer Intern take-home assessment.

![ExpenseFlow dashboard showing December 2026 totals, spending breakdown, budget watch and recent transactions](docs/screenshots/01-dashboard.png)

## Table of contents

- [Why ExpenseFlow](#why-expenseflow)
- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [API reference](#api-reference)
- [Getting started](#getting-started)
- [Testing & debugging](#testing--debugging)
- [Limitations & trade-offs](#limitations--trade-offs)
- [AI-assisted development with Code0 (CodeZero)](#ai-assisted-development-with-code0-codezero)
- [Future improvements](#future-improvements)
- [Author](#author)

## Why ExpenseFlow

Students and early-career professionals usually know roughly what they earn, but not exactly where it goes. Spreadsheets go stale and banking apps do not let you set your own category limits. ExpenseFlow keeps the workflow small and focused:

1. **Log a transaction in seconds** — expense or income, amount, category, date, payment method, optional note.
2. **Open the Dashboard for the month** — income, expenses, net balance, savings rate, category breakdown, budget status and recent activity, all computed from real transactions.
3. **Set a monthly limit for any expense category** and watch it move from **On track → Near limit → Over budget** as you spend.

## Features

### Dashboard (`/`)

- Month switcher (previous/next arrows and a dropdown of recent months)
- Four live KPI cards: Total Income, Total Expenses, Net Balance (with savings rate), Budgets to Watch
- Spending breakdown by category (toggle **Expenses / Income**) with transaction counts, amounts, share % and proportional bars
- Budget watch panel showing the four budgets with the highest utilisation and their status pills
- Recent 5 transactions for the selected month, plus links into the matching Transactions and Budgets views

### Transactions (`/transactions`)

- Month-scoped list, newest first
- Debounced search (350 ms) across **notes and categories** — literal text match, regex characters are escaped
- Filters by type (All / Expenses / Income) and by category (category options adapt to the selected type)
- Live totals for the visible list (Income / Expenses / Net)
- Loading, error-with-retry, empty-month and empty-filter states
- Delete with an accessible confirmation dialog; success banners after every mutation

### Add / Edit transaction (`/transactions/new`, `/transactions/:id/edit`)

- Expense / Income toggle that swaps the category vocabulary and clears an incompatible category
- Client-side validation mirrors the server rules for instant feedback; server-side field errors are mapped back onto the inputs
- Character counter on the note (200 max)
- Edit form loads the existing transaction and handles an unknown/deleted id gracefully with a retry state
- After saving, returns to the month the transaction belongs to with a success message

### Budgets (`/budgets`)

- Create a monthly limit per expense category (only categories without a budget for that month are offered)
- Inline **Edit limit** on each budget card
- Delete with confirmation — transactions are not affected
- Summary strip: Total budgeted, Total spent, Remaining (or Over budget by)
- Per-category card: spent vs limit, progress bar, `% used`, remaining/over amount and a status pill
- Status thresholds: **On track** below 80%, **Near limit** at 80% or more, **Over budget** only when spending is **greater than** the limit

### Robustness, UX & accessibility

- Consistent loading / empty / error-with-retry states on every page
- Accessible controls: labels, `aria-label`s, `aria-invalid`, `role="alertdialog"` with `aria-modal`; focus moves to **Cancel** when the confirm dialog opens, returns to the trigger when it closes, and `Escape` or a backdrop click cancels
- Fully responsive: collapsible top bar and stacked cards on phones, horizontally scrollable data table and navigation only where needed
- Currency formatted as INR with `Intl.NumberFormat("en-IN")`; dates are handled as UTC calendar dates so they never shift by a day
- No UI kit dependency — a small custom CSS design system with tokens, cards, pills, segmented controls and progress bars

## Screenshots

| Dashboard — KPIs, category breakdown, budget watch | Transactions — search, filters, totals |
| --- | --- |
| ![Dashboard](docs/screenshots/01-dashboard.png) | ![Transactions](docs/screenshots/02-transactions.png) |
| **Add transaction** — expense/income toggle, validation | **Budgets** — limits vs real spending |
| ![Add transaction](docs/screenshots/03-add-transaction.png) | ![Budgets](docs/screenshots/04-budgets.png) |
| **Delete confirmation** — accessible modal | **Mobile** — 390 px viewport |
| ![Delete confirmation](docs/screenshots/05-delete-confirm.png) | ![Mobile dashboard](docs/screenshots/06-mobile-dashboard.png) |

All screenshots were captured from the running app with the seeded sample data (December 2026).

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite 6, React Router 6, Lucide icons, custom CSS |
| Backend | Node.js, Express 4, Mongoose 8, express-validator, morgan, cors, dotenv |
| Database | MongoDB 8 (local or Atlas) |
| Testing | Jest 29, Supertest 7, mongodb-memory-server 10 |
| Tooling | npm, nodemon, Git, VS Code + Code0 (CodeZero AI IDE) |

## Architecture

```mermaid
flowchart LR
  subgraph Browser["React SPA — Vite dev server :5173"]
    UI["Pages & components"] --> APIClient["src/api/client.js<br/>fetch wrapper + ApiError"]
  end

  APIClient -->|"/api (proxied in dev)"| Express

  subgraph Server["Express API — :5000"]
    Express["app.js<br/>cors · express.json · morgan"] --> Routes["routes/<br/>/health · /transactions · /budgets"]
    Routes --> Validators["validators + middleware<br/>express-validator · ObjectId check"]
    Validators --> Controllers["controllers/<br/>HTTP in → JSON out"]
    Controllers --> Services["services/<br/>budget status · monthly summary"]
    Controllers --> Models["models/<br/>Transaction · Budget"]
    Services --> Models
    Controllers -. errors .-> ErrorHandler["errorHandler.js<br/>one JSON error shape"]
    Services -. errors .-> ErrorHandler
    Models --> Mongo[("MongoDB<br/>transactions · budgets")]
  end
```

### Backend layering (and why)

| Layer | Files | Responsibility |
| --- | --- | --- |
| Entry | `server.js`, `app.js` | `server.js` loads env, connects the DB and starts listening. `app.js` builds and exports the Express app without opening a port, so Supertest can mount it directly. |
| Routes | `src/routes/*.js` | URL design and middleware order. `/transactions/summary` is registered before `/transactions/:id`. |
| Validators | `src/validators/*.js` | Declarative request rules (`express-validator`) that mirror the Mongoose schema and produce field-level errors. |
| Middleware | `src/middleware/*.js` | `validate` turns validation results into a 400, `validateObjectId` rejects bad ids early, `errorHandler` normalizes every error. |
| Controllers | `src/controllers/*.js` | Translate HTTP ⇄ domain: build filters, call models/services, shape JSON responses. |
| Services | `src/services/*.js` | Reusable read logic: budget status calculation and the dashboard's `$facet` aggregation. |
| Models | `src/models/*.js` | Mongoose schemas, validation and indexes; JSON transforms strip `__v` and expose dates as `YYYY-MM-DD`. |
| Utils / Config | `src/utils/*`, `src/config/*` | `AppError`, `asyncHandler`, date helpers, number rounding, regex escaping, shared domain constants. |

Request lifecycle: **route → validator chain → `validate` middleware → controller → service / model → JSON**, and any thrown or forwarded error goes to **`errorHandler`** which returns the single error envelope.

### Data model

**Transaction**

| Field | Type | Rules |
| --- | --- | --- |
| `type` | String | `income` or `expense` (required) |
| `amount` | Number | required, `0 < amount ≤ 1,000,000,000`, at most 2 decimals |
| `category` | String | required; must belong to the vocabulary of the chosen `type` |
| `date` | Date | required; a calendar date stored at UTC midnight, exposed as `YYYY-MM-DD` |
| `method` | String | `upi`, `card`, `cash`, `bank`, `other` (defaults to `other`) |
| `note` | String | optional, trimmed, max 200 characters |
| `createdAt` / `updatedAt` | Date | automatic timestamps |

Indexes: `{ date: -1, createdAt: -1 }` and `{ type: 1, category: 1, date: -1 }`.

**Budget**

| Field | Type | Rules |
| --- | --- | --- |
| `category` | String | required; one of the 9 expense categories |
| `month` | String | required; `YYYY-MM` |
| `limit` | Number | required; `0 < limit ≤ 1,000,000,000`, at most 2 decimals |
| `createdAt` / `updatedAt` | Date | automatic timestamps |

Unique compound index `{ category: 1, month: 1 }` — one budget per category per month, enforced by the database as well as the controller.

**Category vocabularies**

- Expenses (9): Food & Dining, Rent, Transport, Shopping, Bills & Utilities, Entertainment, Health, Education, Other
- Income (6): Salary / Stipend, Freelance, Pocket Money, Interest, Refund, Other
- Payment methods (5): `upi`, `card`, `cash`, `bank`, `other`

### Key design decisions

1. **Dates are calendar dates, not instants.** Every transaction date is parsed explicitly to UTC midnight and serialized back to `YYYY-MM-DD`; month filters use half-open UTC ranges `[start, nextMonthStart)`. This avoids timezone drift (for example an IST evening turning into the previous UTC day) and makes month boundaries deterministic. Impossible dates such as `2026-02-31` are rejected instead of silently rolling over.
2. **Insights are computed, never stored.** Budget `spent`, `remaining`, `percentUsed` and `status` are derived from transactions on every read in one aggregation, so adding, editing or deleting a transaction can never leave a budget stale.
3. **Aggregation instead of N+1 queries.** The dashboard payload is built by a single `$facet` aggregation (totals + category breakdowns) over the month's documents, plus one parallel pair for budgets and the five most recent transactions. `getBudgetsWithStatus` sums spending for all categories of a month in one `$group`.
4. **Validate at the edge, enforce in the model.** express-validator gives precise, user-facing field errors early; the Mongoose schema and the unique index still enforce the same rules at the data layer.
5. **One response contract.** Success: `{ success: true, data, … }`. Errors: `{ success: false, message, errors?: [{ field, message }] }`. Deletes return `204 No Content`.
6. **Search is literal.** User input is escaped with `escapeRegex()` before building the case-insensitive pattern, so typing `(` or `.*` searches for those characters instead of throwing or matching everything.
7. **Limit vs warning.** A budget becomes `warning` at 80% used and `over` only when `spent > limit`; spending exactly equal to the limit is still `warning`, not `over`.

### Frontend structure (and why)

| File / folder | Responsibility |
| --- | --- |
| `src/api/client.js` | Single `fetch` wrapper; converts failures into `ApiError` carrying HTTP status and field errors; empty `VITE_API_URL` means same-origin `/api` (proxied to the API in development) |
| `src/pages/*` | One component per route; pages own data fetching, loading/error/empty states and mutations |
| `src/components/*` | Layout, page header, month switcher, category icon/badge, method pill, status pill, confirm dialog, state views |
| `src/constants.js` | Mirrors the server vocabularies plus icon/colour mapping (the server stays the source of truth) |
| `src/utils/format.js` | INR formatting, signed amounts, UTC-safe date/month formatting, month arithmetic |
| `src/styles.css` | Design tokens and the whole responsive design system |
| `vite.config.js` | `server.proxy` forwards `/api` → `http://localhost:5000` |

## API reference

Base URL: `http://localhost:5000/api`

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/health` | Liveness check |
| GET | `/transactions` | List transactions. Optional query: `month=YYYY-MM`, `type=income\|expense`, `category`, `search`, `limit=1..100` |
| POST | `/transactions` | Create a transaction (`201`) |
| GET | `/transactions/summary` | Dashboard payload for a month (`month=YYYY-MM`, defaults to the current month) |
| GET | `/transactions/:id` | Fetch one transaction |
| PUT | `/transactions/:id` | Full update of the editable fields |
| DELETE | `/transactions/:id` | Delete (`204 No Content`) |
| GET | `/budgets` | Budgets with spent / remaining / percent / status (`month=YYYY-MM`, defaults to the current month) |
| POST | `/budgets` | Create a budget (`201`; `409` if one already exists for that category + month) |
| PUT | `/budgets/:id` | Update only the `limit` |
| DELETE | `/budgets/:id` | Delete (`204 No Content`) |

### Request and response examples

**Create an expense**

```http
POST /api/transactions
Content-Type: application/json

{
  "type": "expense",
  "amount": 245,
  "category": "Food & Dining",
  "date": "2026-12-19",
  "method": "upi",
  "note": "Snacks"
}
```

`201 Created`

```json
{
  "success": true,
  "data": {
    "_id": "6b2698acabdf756ff3c22ebe",
    "type": "expense",
    "amount": 245,
    "category": "Food & Dining",
    "date": "2026-12-19",
    "method": "upi",
    "note": "Snacks",
    "createdAt": "2026-12-19T10:15:00.000Z",
    "updatedAt": "2026-12-19T10:15:00.000Z"
  }
}
```

**Validation error**

```http
POST /api/transactions
Content-Type: application/json

{ "type": "expense", "amount": -5, "category": "Freelance", "date": "2026-02-31" }
```

`400 Bad Request`

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "amount", "message": "Amount must be greater than 0" },
    { "field": "category", "message": "Category must be a valid expense category" },
    { "field": "date", "message": "Date must be a valid calendar date in YYYY-MM-DD format" }
  ]
}
```

**Dashboard summary** — `GET /api/transactions/summary?month=2026-12`

```json
{
  "success": true,
  "data": {
    "month": "2026-12",
    "income": 32399,
    "expense": 21256,
    "balance": 11143,
    "savingsRate": 34.4,
    "transactionCount": 32,
    "expenseByCategory": [
      { "category": "Rent", "total": 6500, "count": 1, "percent": 30.6 }
    ],
    "incomeByCategory": [
      { "category": "Salary / Stipend", "total": 25000, "count": 1, "percent": 77.2 }
    ],
    "budgets": [
      {
        "_id": "6b269a6610c5960573c56370",
        "category": "Food & Dining",
        "month": "2026-12",
        "limit": 5000,
        "spent": 5370,
        "remaining": -370,
        "percentUsed": 107.4,
        "status": "over"
      }
    ],
    "recentTransactions": ["…up to 5 newest transactions for the month…"]
  }
}
```

**Budget statuses** — `GET /api/budgets?month=2026-12`

- `ok` — spent below 80% of the limit
- `warning` — spent at 80% or more, but not more than the limit
- `over` — spent greater than the limit

### Status codes

| Code | Meaning |
| --- | --- |
| 200 | OK |
| 201 | Resource created |
| 204 | Deleted (no body) |
| 400 | Validation failed, malformed ObjectId, invalid JSON or invalid query parameter |
| 404 | Unknown route or resource not found |
| 409 | Duplicate budget for the same category + month |
| 413 | JSON body larger than 10 kb |
| 500 | Unexpected server error (details hidden in production) |

### Error handling rules

- `AppError` carries a status code; `asyncHandler` forwards rejected promises to the central handler.
- `errorHandler` normalizes Mongoose `ValidationError` (400 with field errors), `CastError` (400), duplicate key `11000` (409), malformed JSON and oversized bodies, and hides internal messages when `NODE_ENV=production`.
- Unknown routes get a structured 404, e.g. `{ "success": false, "message": "Route GET /api/nope not found" }`.

## Getting started

### Prerequisites

- Node.js 18+ (developed on Node 22) and npm
- MongoDB 7/8 running locally, or a MongoDB Atlas connection string
- Git

### 1. Start MongoDB

Run a local server, for example:

```bash
mongod --dbpath /path/to/data
```

or use a free MongoDB Atlas cluster and copy its connection string.

### 2. Backend

```bash
cd server
npm install
cp .env.example .env      # Windows: copy .env.example .env
# edit .env if your MongoDB URI differs
npm run seed              # optional: load three months of realistic sample data
npm run dev               # or: npm start — API on http://localhost:5000
```

Health check: <http://localhost:5000/api/health>

### 3. Frontend

```bash
cd client
npm install
npm run dev               # http://localhost:5173
```

The Vite dev server proxies `/api` to `http://localhost:5000`, so the browser talks to one origin.

### Environment variables

**`server/.env`**

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `5000` | API port |
| `NODE_ENV` | `development` | Enables request logging; hides 500 details in production |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/expenseflow` | MongoDB connection string |
| `MONGOMS_SYSTEM_BINARY` | _(optional)_ | Path to a local `mongod` so tests use it instead of downloading a binary |

**`client/.env`**

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | _(empty → `/api`)_ | Set when the API is hosted elsewhere, e.g. `https://expenseflow-api.onrender.com/api` |

### 4. Open the app

Open <http://localhost:5173>. The seed script inserts 59 transactions and 18 budgets across the current month and the two previous months. The current month deliberately contains budgets in all three states (Over budget, Near limit, On track).

### Production build

```bash
cd client && npm run build     # outputs client/dist
cd server && npm start         # API; serve client/dist from any static host or CDN
```

## Testing & debugging

### Automated tests — 80 tests, 3 suites

```bash
cd server
npm test
```

| Suite | Tests | Focus |
| --- | --- | --- |
| `tests/transactions.test.js` | 45 | Transaction CRUD, validation rules, month/type/category filters, search (case-insensitive, regex-safe), `limit`, malformed JSON, malformed ids, unknown routes, health check |
| `tests/budgets.test.js` | 28 | Creation, duplicate 409, same category in another month, invalid/income categories, live spent/remaining/percent/status, 80% warning and over-only-above-limit thresholds, limit-only updates, deletes, 404s |
| `tests/summary.test.js` | 7 | Monthly `$facet` totals, category breakdowns, savings rate, budgets, recent five, month isolation, empty month, default month, invalid month, route-order (`/summary` not treated as `:id`) |

- Every run boots an isolated in-memory MongoDB via `mongodb-memory-server`; your development database is never touched.
- If a local `mongod` is available (or `MONGOMS_SYSTEM_BINARY` is set), `tests/helpers.js` reuses it and passes its detected version, so the suite runs offline and without version-conflict warnings. Otherwise mongodb-memory-server downloads a binary automatically.
- Tests run sequentially (`jest --runInBand`) because they share one in-memory database per test file.

### Real issues hit and fixed while building

1. **`/transactions/summary` was being captured as `/transactions/:id`.** Express matches routes in registration order, so `summary` would have been rejected as an invalid ObjectId. **Fix:** register `/summary` before `/:id`; a test now locks the order in.
2. **Dates could shift by a day.** Building `Date` objects from local-time strings or relying on implicit parsing can move a calendar date across midnight depending on timezone. **Fix:** parse `YYYY-MM-DD` explicitly to UTC midnight, reject impossible calendar dates such as `2026-02-31`, serialize back to `YYYY-MM-DD`, and query months with `[start, nextMonthStart)`.
3. **Numeric validation loopholes.** `Number("") === 0`, `Number(true) === 1`, and arbitrarily long decimal fractions are easy to let through. **Fix:** explicit numeric-string checks, a positive range with a 1,000,000,000 cap, at most two decimals, and matching rules in express-validator and Mongoose.
4. **Search input treated as a regular expression.** A typed `(` could throw and `.*` could match everything. **Fix:** `escapeRegex()` before building the case-insensitive pattern (covered by a test with regex metacharacters).
5. **Duplicate budgets from double submits.** **Fix:** a unique compound index `{ category, month }`, a friendly pre-check returning 409, and duplicate-key handling in the central error handler.
6. **Raw database errors leaking to clients.** Mongoose validation, cast, duplicate-key and body-parser errors were mapped into the single JSON error envelope; 500 internals are hidden in production.
7. **React data-fetch races.** Switching months quickly could let an older response overwrite a newer one. **Fix:** cancellation flags in every fetch effect, a 350 ms debounce on search, and loading/error resets on each dependency change.
8. **Confirm dialog accessibility.** The destructive modal initially left keyboard focus behind the overlay. **Fix:** focus moves to **Cancel** on open and returns to the trigger on close; `Escape` and backdrop clicks cancel; a failed confirmation keeps the dialog open and shows the error.
9. **Narrow-screen overflow.** Grid children without `min-width: 0` pushed dashboard cards wider than the viewport and the mobile nav could cut off "Budgets". **Fix:** `min-width: 0` on dashboard grid children, `overflow-x: clip` on the app shell, and compact nav items. Verified at a 390 px viewport with no page-level horizontal scroll.
10. **Test-runner noise.** `mongodb-memory-server` expected a different default MongoDB version than the local binary and logged a conflict warning. **Fix:** `helpers.js` detects the local `mongod`, reads its version and passes both to the runner, which also lets the suite run offline.
11. **Console audit issues.** React Router v6 future-flag warnings and "form field should have an id or name" notices were showing up in the browser console. **Fix:** enabled `v7_startTransition` and `v7_relativeSplatPath` on `BrowserRouter`, and added `id`/`name` attributes to the month, search, filter and budget inputs. The console is clean on every screen.

### Manual QA checklist (performed in a real browser)

- [x] Dashboard loads the current month with KPIs, breakdown toggle, budget watch and recent transactions
- [x] Switching to a month with no data shows clean empty states; switching back restores the data
- [x] Transactions: type filter, category filter, search, combined filters, empty search state, clear filters
- [x] Add transaction: empty submit shows field errors; valid submit lands on the right month with a success banner and updated totals
- [x] Edit transaction: loads values; switching type swaps categories; saving updates totals
- [x] Delete transaction: dialog names the item; Cancel and Escape close it; Delete removes the row and restores totals
- [x] Budgets: empty-limit and non-numeric validation; create; the used category disappears from the form; inline edit validation and save; delete restores the category
- [x] Opening the edit page for an unknown/deleted id shows a friendly retry state
- [x] Unknown client route shows the 404 page
- [x] Mobile 390 px: navigation fits, cards stack, dashboard has no horizontal page overflow
- [x] Browser console is free of errors and warnings on all screens

## Limitations & trade-offs

- **No authentication or multi-user support.** This is a single-user app by design for the assessment scope; anyone who can reach the API can read and write. Adding a `userId` to both models plus JWT/session auth is the first production step.
- **No pagination in the UI.** `GET /api/transactions` accepts `limit` (1–100) but returns all matches by default and the table renders every row; large datasets would need cursor/offset pagination and virtualised rows.
- **Search is a case-insensitive regex scan**, not a text index. Fine for personal volumes; an Atlas Search or text index would scale better.
- **Fixed category vocabularies.** Categories and payment methods are shared constants; users cannot create custom categories yet.
- **No recurring transactions or budget rollover.** Budgets apply to a single month and every transaction is entered manually.
- **Budget edits and deletes are hard deletes.** There is no history of previous limits beyond `createdAt` / `updatedAt`.
- **Race on budget creation has a less friendly fallback.** The unique index is the real guard; if two requests race past the pre-check, the second receives the generic duplicate-key 409 message instead of the category-specific one.
- **Savings rate is income-based.** A month with zero income shows "No income recorded" rather than a misleading percentage.
- **In-memory test database** reuses the local `mongod` when present; on a machine without one, the first test run needs internet access to download a MongoDB binary.
- **No deployment or CI included.** The API and client are separate apps intended to run locally; there is no Dockerfile or pipeline in this submission.
- **INR only.** Currency and digit grouping are formatted for India; the formatter can be swapped for other locales easily.

## AI-assisted development with Code0 (CodeZero)

<!-- CODE0_SECTION_START -->
This section is completed from genuine Code0 (CodeZero AI IDE, `frigga.code0`) sessions run in VS Code against this repository. The full activity log lives in [`docs/code0-log.md`](docs/code0-log.md).
<!-- CODE0_SECTION_END -->

## Future improvements

- Authentication and per-user workspaces with monthly budget templates and rollover
- Recurring transactions and CSV/JSON import-export
- Income vs expense trend charts across months
- Pagination plus a text index for large transaction histories
- Optimistic UI updates and Playwright end-to-end tests
- Docker Compose, GitHub Actions CI and a deployment guide (Atlas + Render/Railway)

## Author

**Manas Adke** — built for the Frigga Cloud Labs Software Developer Intern assessment, December 2026.
