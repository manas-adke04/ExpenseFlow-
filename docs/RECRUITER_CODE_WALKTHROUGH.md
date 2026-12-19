# ExpenseFlow: Recruiter Code Walkthrough

This document explains how ExpenseFlow works, file by file and layer by layer. It is designed both for a technical interview and for a quick project presentation.

## 1. Project in one sentence

ExpenseFlow is a full-stack personal finance application for recording income and expenses, browsing monthly activity, viewing category summaries, and setting monthly budgets. It uses React for the user interface, Express and Mongoose for the REST API, and MongoDB for persistence.

## 2. How to explain the project to a recruiter

A strong short explanation is:

> I built a MERN-stack personal finance tracker with a React single-page application and a layered Express REST API. Users can add, edit, filter, and delete transactions; switch between calendar months; calculate monthly income, expenses, balance, savings rate, and category breakdowns; and create category budgets. The backend validates all input at the HTTP edge and again through Mongoose models, stores calendar dates as UTC midnight, and uses MongoDB aggregations for dashboard totals and live budget status. I also added isolated Jest and Supertest coverage using an in-memory MongoDB database.

The result is not only a UI demo. It demonstrates:

- Full-stack application design
- REST API structure
- MongoDB schema and indexing
- Request validation
- Data aggregation
- Separation of concerns
- State management in React
- Accessible interactions
- Responsive UI
- Automated integration testing

## 3. Technology overview

| Area | Technology | Purpose |
| --- | --- | --- |
| Frontend | React 18 | Component-based SPA |
| Routing | React Router 6 | Browser routes and URL query parameters |
| Build tool | Vite 6 | Fast development server and production build |
| Icons | Lucide React | Accessible SVG icons |
| Styling | Custom CSS | Responsive design without a UI framework |
| Backend | Node.js and Express 4 | HTTP REST API |
| Database | MongoDB with Mongoose 8 | Document storage and schema validation |
| API validation | express-validator | Field-level request validation |
| API logging | Morgan | Development request logging |
| Testing | Jest, Supertest, mongodb-memory-server | API integration tests with an isolated database |

## 4. End-to-end architecture

```text
Browser
  -> React page/component
  -> src/api/client.js
  -> /api route (Vite proxy in development)
  -> Express middleware
  -> Validator
  -> Route
  -> Controller
  -> Service or Mongoose model
  -> MongoDB
  -> JSON response
  -> React state update and UI rendering
```

The backend is intentionally split into layers:

1. **Routes** choose the endpoint and middleware order.
2. **Validators** reject malformed or unsafe input early.
3. **Controllers** convert HTTP requests into model/service operations.
4. **Services** calculate values that combine multiple pieces of data.
5. **Models** define database fields, defaults, validation, serialization, and indexes.
6. **Error middleware** converts all failures into one JSON response format.

This separation keeps each file focused. A route does not contain database aggregation logic, and a model does not decide HTTP status codes.

## 5. Important data flows

### Creating a transaction

1. The user opens the transaction form.
2. React validates the amount, category, date, and note.
3. The API wrapper sends a `POST /api/transactions`.
4. The Express route runs transaction validators.
5. `validate.js` converts validation failures into structured field errors.
6. The transaction controller converts the date into UTC midnight.
7. The Mongoose model performs additional validation.
8. MongoDB stores the document.
9. The controller returns `201` and the saved transaction.
10. React navigates back to the transaction list for the saved month and displays a success banner.

### Loading the dashboard

1. `DashboardPage` reads or initializes a `YYYY-MM` month value.
2. It calls `GET /api/transactions/summary?month=...`.
3. The summary service creates a MongoDB half-open month range.
4. One `$facet` aggregation calculates totals and category breakdowns.
5. Budget and transaction queries run in parallel.
6. The budget service adds spending, remaining amount, percentage, and status.
7. React renders KPI cards, category bars, budget watch cards, and recent activity.

### Creating a budget

1. The budget page obtains existing budgets for the selected month.
2. It excludes already-budgeted categories from the create form.
3. React validates the limit.
4. `POST /api/budgets` reaches the budget validator and controller.
5. The controller checks for an existing category-and-month budget.
6. Mongoose creates the budget and the unique compound index also prevents duplicates.
7. React refreshes the page data and shows a success banner.

### Deleting a transaction or budget

1. React opens an accessible confirmation dialog.
2. Focus moves to Cancel and Escape/backdrop can cancel.
3. Confirmation calls the delete API.
4. The server validates the MongoDB ObjectId.
5. The matching document is removed.
6. React removes it from local state or refreshes the derived data.
7. A success banner confirms the mutation.

The delete confirmation does not delete transactions when a budget is deleted, because budgets and transactions are independent collections.

## 6. Root and configuration files

### [README.md](../README.md)

The project manual. It explains the features, architecture, data model, API endpoints, setup, testing, screenshots, design decisions, limitations, and future improvements.

Recruiter talking point: the README demonstrates clear technical communication and project documentation.

### [client/package.json](../client/package.json)

Defines the React client dependencies and npm scripts:

- `npm run dev` starts Vite on port 5173.
- `npm run build` creates a production bundle.
- `npm run preview` serves the built application.

### [client/package-lock.json](../client/package-lock.json)

Locks exact frontend dependency versions for reproducible installs. It is generated by npm and should not be edited manually.

### [client/index.html](../client/index.html)

The Vite HTML entry point. It provides the `#root` mount element, page metadata, favicon, Google font loading, and loads `src/main.jsx`.

### [client/vite.config.js](../client/vite.config.js)

Configures Vite's React plugin and development proxy. Browser requests to `/api` are forwarded to `http://localhost:5000`, allowing the frontend and backend to share the same origin in development.

### [client/public/favicon.svg](../client/public/favicon.svg)

The ExpenseFlow favicon. It uses a green-to-blue gradient and a rupee symbol.

### [server/package.json](../server/package.json)

Defines backend dependencies and scripts:

- `npm start` runs the API.
- `npm run dev` runs it through Nodemon.
- `npm run seed` populates sample records.
- `npm test` executes Jest serially.

It also configures Jest's Node environment and test timeout.

### [server/package-lock.json](../server/package-lock.json)

Locks exact backend dependency versions for reproducible installs.

### [server/scripts/seed.js](../server/scripts/seed.js)

A database seeding utility. It:

- Loads environment variables.
- Connects to MongoDB.
- Creates transaction and budget fixture data for the current month and two previous months.
- Uses UTC calendar dates and clamps current-month sample dates so they do not contain future dates.
- Deletes existing transaction and budget documents.
- Inserts the sample records.
- Prints the current month for viewing the seeded dashboard.
- Closes the Mongoose connection on success or failure.

Recruiter talking point: the seed script makes the application immediately demonstrable and reproducible.

### [.vscode/extensions.json](../.vscode/extensions.json)

Workspace extension recommendations for the development environment.

### [client/src/styles.css](../client/src/styles.css)

The complete responsive design system. It contains:

- CSS variables for colors, radius, shadows, and typography
- Dark sidebar and navigation layout
- Cards, buttons, pills, badges, forms, tables, banners, and dialogs
- Dashboard statistics and category breakdown styles
- Budget cards and progress bars
- Loading, empty, and error states
- Desktop, tablet, and phone breakpoints
- Focus and accessibility styling

Recruiter talking point: no CSS framework is used, so the layout and design system are implemented explicitly.

## 7. Frontend entry and routing

### [client/src/main.jsx](../client/src/main.jsx)

The browser entry point. It imports the React DOM renderer, strict mode, the root `App` component, and global CSS, then mounts the application into `<div id="root">`.

Strict Mode helps expose state and lifecycle bugs during development.

### [client/src/App.jsx](../client/src/App.jsx)

Defines application routes:

- `/` — Dashboard
- `/transactions` — transaction list
- `/transactions/new` — create transaction
- `/transactions/:id/edit` — edit transaction
- `/budgets` — budget management
- `*` — not-found page

All normal pages are rendered inside the shared `Layout` route element.

## 8. Frontend API and domain files

### [client/src/api/client.js](../client/src/api/client.js)

A single fetch wrapper for the application. It:

- Uses `VITE_API_URL` if configured or `/api` by default.
- Builds URL query parameters without sending empty values.
- Sets JSON headers for request bodies.
- Returns `null` for `204 No Content`.
- Converts network errors into `ApiError`.
- Converts API JSON validation errors into field-aware errors.
- Provides typed feature helpers for transaction and budget endpoints.

Recruiter talking point: pages do not duplicate fetch and error-handling code.

### [client/src/constants.js](../client/src/constants.js)

Mirrors backend categories and payment methods. It also maps categories and payment methods to Lucide icons and category colors.

The backend remains authoritative. Frontend constants improve UI behavior, while the API rejects unsupported values.

### [client/src/utils/format.js](../client/src/utils/format.js)

Frontend formatting and date utilities:

- Formats INR currency with the Indian locale
- Formats positive and negative transaction amounts
- Formats UTC-safe calendar dates
- Formats month keys for display
- Calculates the local current month and today's date
- Shifts month keys
- Validates month keys
- Pluralizes labels

Using UTC explicitly for stored calendar dates prevents timezone-dependent day shifts.

## 9. Frontend shared components

### [client/src/components/Layout.jsx](../client/src/components/Layout.jsx)

Creates the persistent desktop sidebar, mobile layout behavior, brand, add-transaction shortcut, navigation links, and tip card. It renders the active route with `<Outlet />` and scrolls to the top when the pathname changes.

### [client/src/components/PageHeader.jsx](../client/src/components/PageHeader.jsx)

A reusable title/subtitle header with an action slot for month controls or buttons.

### [client/src/components/MonthSwitcher.jsx](../client/src/components/MonthSwitcher.jsx)

A controlled month picker. It creates approximately a twelve-month history plus the next month, supports previous/next arrows, and keeps an out-of-range URL month selectable.

The parent page owns the month state and the component only reports changes.

### [client/src/components/CategoryIcon.jsx](../client/src/components/CategoryIcon.jsx)

Returns a category icon in a tinted colored square. `CategoryBadge` combines the icon with the category name for tables.

### [client/src/components/MethodPill.jsx](../client/src/components/MethodPill.jsx)

Displays a payment method label and icon in a compact pill.

### [client/src/components/StatusPill.jsx](../client/src/components/StatusPill.jsx)

Maps budget status values:

- `ok` → On track
- `warning` → Near limit
- `over` → Over budget

### [client/src/components/ConfirmDialog.jsx](../client/src/components/ConfirmDialog.jsx)

An accessible destructive-action modal. It:

- Uses `role="alertdialog"` and `aria-modal`
- Gives focus to Cancel when opened
- Returns focus to the triggering element when closed
- Supports Escape and backdrop cancellation
- Shows busy and error states
- Prevents duplicate confirmation while a delete is running

### [client/src/components/StateViews.jsx](../client/src/components/StateViews.jsx)

Contains consistent loading, error, and empty components. All major pages use these to provide reliable feedback instead of blank screens.

## 10. Frontend pages

### [client/src/pages/DashboardPage.jsx](../client/src/pages/DashboardPage.jsx)

The monthly overview page. It:

- Holds the selected month and summary state.
- Cancels stale async responses with a `cancelled` flag.
- Fetches the monthly summary.
- Shows loading, error/retry, and empty states.
- Renders income, expense, balance, savings rate, and budget-watch cards.
- Allows expenses/income breakdown switching.
- Displays category bars, the highest-usage budgets, and five recent transactions.

The server performs calculations; React is responsible for presentation and interaction.

### [client/src/pages/TransactionsPage.jsx](../client/src/pages/TransactionsPage.jsx)

The transaction management page. It:

- Reads the month from the URL.
- Maintains type, category, search, loading, error, delete, and success state.
- Debounces search input by 350 ms.
- Resets incompatible categories when switching transaction type.
- Calculates visible income, expense, and net totals.
- Renders loading, error, empty, and filtered-empty states.
- Uses a table with edit and delete actions.
- Opens `ConfirmDialog` before deletion.
- Preserves mutation success messages through navigation state once.

The search is sent to the backend, not implemented by filtering a previously loaded array.

### [client/src/pages/TransactionFormPage.jsx](../client/src/pages/TransactionFormPage.jsx)

A create/edit form at the same route. It:

- Detects edit mode from the `id` route parameter.
- Loads and populates existing transactions in edit mode.
- Supplies today's local date for a new transaction.
- Validates amount, category/type compatibility, date shape, method, and note length.
- Changes the category list and clears incompatible values when expense/income changes.
- Maps structured API field errors back to inputs.
- Sends create or update requests.
- Navigates back to the transaction list in the saved transaction's month.

### [client/src/pages/BudgetsPage.jsx](../client/src/pages/BudgetsPage.jsx)

The budget management page. It:

- Reads the selected month from the URL.
- Loads decorated budgets for that month.
- Shows summary totals for limit, spending, and remaining/over amount.
- Prevents duplicate budgets by filtering used categories.
- Validates and creates budgets.
- Supports inline limit editing.
- Deletes budgets through a confirmation dialog.
- Keeps transactions untouched when a budget is deleted.
- Maps server validation errors and network failures to UI feedback.

### [client/src/pages/NotFoundPage.jsx](../client/src/pages/NotFoundPage.jsx)

Returns a simple accessible 404 state for unmatched routes and a link back to the dashboard.

## 11. Backend entry and application setup

### [server/src/server.js](../server/src/server.js)

The real process entry point. It:

- Loads environment variables.
- Defaults the API port to 5000.
- Connects to MongoDB before listening.
- Starts the Express application.
- Handles `SIGINT` and `SIGTERM` with graceful HTTP and database shutdown.
- Exits with failure if startup fails.

### [server/src/app.js](../server/src/app.js)

Builds and exports the Express app. Keeping this separate from `server.js` allows Supertest to mount the app without opening a real network port.

It enables CORS, parses JSON with a 10 KB limit, enables development Morgan logging, mounts `/api`, creates a JSON 404 for unknown routes, and installs the central error handler last.

### [server/src/config/db.js](../server/src/config/db.js)

Connects Mongoose using `MONGODB_URI`. It fails clearly when the environment variable is missing.

### [server/src/config/constants.js](../server/src/config/constants.js)

The backend source of truth for:

- Transaction types
- Expense categories
- Income categories
- Payment methods
- Maximum amount and limit

Models and validators import these constants so the vocabulary cannot drift inside the API.

## 12. Backend routes

### [server/src/routes/index.js](../server/src/routes/index.js)

Creates the `/api` router and exposes:

- `GET /api/health`
- `/api/transactions`
- `/api/budgets`

The health endpoint is useful for deployment liveness checks.

### [server/src/routes/transaction.routes.js](../server/src/routes/transaction.routes.js)

Maps transaction HTTP methods to validators and controllers.

Important detail: `/summary` is registered before `/:id`; otherwise `"summary"` could be interpreted as an ObjectId route.

Routes use this order:

- Summary: query validation → controller
- List: query validation → controller
- Create: body validation → controller
- Read/update/delete: ObjectId validation → optional body validation → controller

### [server/src/routes/budget.routes.js](../server/src/routes/budget.routes.js)

Maps budget list/create/update/delete operations to validation and controllers.

Update deliberately accepts only `limit`; category and month remain identifiers.

## 13. Backend middleware

### [server/src/middleware/validate.js](../server/src/middleware/validate.js)

Runs `express-validator` results and creates a `400 AppError` containing one error per field. This keeps frontend field errors precise and predictable.

### [server/src/middleware/validateObjectId.js](../server/src/middleware/validateObjectId.js)

Checks route parameters with Mongoose's ObjectId validator. Invalid identifiers fail with a `400` before database querying.

### [server/src/middleware/errorHandler.js](../server/src/middleware/errorHandler.js)

The central error contract. It normalizes:

- Mongoose validation errors
- Mongoose cast errors
- Duplicate-key errors
- Malformed JSON
- Oversized bodies
- Application operational errors
- Unexpected server errors

Normal error output is:

```json
{
  "success": false,
  "message": "...",
  "errors": []
}
```

In production, unexpected `500` messages are hidden and logged only on the server.

## 14. Backend validators

### [server/src/validators/transaction.validators.js](../server/src/validators/transaction.validators.js)

Declares transaction body and query validation chains. It checks:

- Required type
- Supported type
- Numeric amount
- Positive amount
- Maximum amount
- At most two decimal places
- Type-compatible category
- Real calendar date
- Supported payment method
- Note length
- Valid month filters
- Valid category and search filters
- List limit between 1 and 100

It mirrors frontend validation but is still independently enforced because users can bypass the UI.

### [server/src/validators/budget.validators.js](../server/src/validators/budget.validators.js)

Validates budget category, month, and numeric limit. Updates accept only the limit rule. It prevents malformed `YYYY-MM` values and unsupported expense categories.

## 15. Backend models

### [server/src/models/Transaction.js](../server/src/models/Transaction.js)

Defines fields for:

- `type`
- `amount`
- `category`
- `date`
- `method`
- `note`

It also:

- Enforces type and category compatibility
- Limits amount and note length
- Provides defaults
- Enables timestamps
- Adds newest-first query indexes
- Serializes a stored Date as `YYYY-MM-DD`
- Removes MongoDB's `__v` field from JSON

Indexes support date-first and type/category/date queries.

### [server/src/models/Budget.js](../server/src/models/Budget.js)

Defines category, month, and limit. It:

- Restricts categories to expense categories
- Validates month format
- Validates positive limits
- Enables timestamps
- Removes `__v`
- Enforces a unique compound index on `{ category, month }`

The unique index is an important database-level defence against concurrent duplicate creation.

## 16. Backend controllers

### [server/src/controllers/transaction.controller.js](../server/src/controllers/transaction.controller.js)

Translates transaction HTTP operations into database operations.

It also:

- Builds MongoDB filters for month, type, category, and search
- Escapes search text as literal regular-expression content
- Converts a `YYYY-MM-DD` request into UTC midnight
- Sorts transactions newest first
- Supports an optional list limit
- Calls the summary service
- Performs full create/update fields
- Deletes documents and returns `204`

`PUT` is a full field replacement for the editable transaction fields, not a partial-patch implementation.

### [server/src/controllers/budget.controller.js](../server/src/controllers/budget.controller.js)

Coordinates budget operations. It:

- Defaults to the current month
- Uses the budget service to calculate spending status
- Checks duplicates before create
- Creates new budgets with derived `ok` status
- Updates only limits and re-composes live spending
- Deletes without changing transactions

## 17. Backend services

### [server/src/services/summary.service.js](../server/src/services/summary.service.js)

Builds the dashboard summary with efficient MongoDB work.

The single `$facet` aggregation:

- Matches only records in the requested month
- Groups totals by income or expense
- Groups each type/category combination
- Sorts category totals

The service then:

- Calculates balance
- Calculates transaction count
- Calculates savings rate
- Generates percentage shares
- Fetches the five newest transactions
- Fetches budgets with live status

The independent budget and recent-transaction queries run in parallel.

### [server/src/services/budget.service.js](../server/src/services/budget.service.js)

The source of live budget calculations.

For each budget it calculates:

- `spent`
- `remaining`
- `percentUsed`
- `status`

Status rules are:

- Below 80%: `ok`
- 80% through 100%: `warning`
- Above 100%: `over`

Exactly 100% is still `warning`, not `over`. Spending is aggregated for all budget categories in one MongoDB `$group` query, which avoids an N+1 query per category.

Budgets are sorted by usage percentage descending, with category name as a tie-breaker.

## 18. Backend utilities

### [server/src/utils/AppError.js](../server/src/utils/AppError.js)

An application error carrying an HTTP status and optional field errors. It is used for expected failures such as 404, 409, and validation 400 responses.

### [server/src/utils/asyncHandler.js](../server/src/utils/asyncHandler.js)

Wraps asynchronous Express handlers and forwards rejected promises to `next()`. This prevents unhandled promise failures and routes them through the central error handler.

### [server/src/utils/dates.js](../server/src/utils/dates.js)

The core date and month logic:

- Validates `YYYY-MM`
- Validates real `YYYY-MM-DD` values
- Rejects overflow dates
- Converts dates to UTC midnight
- Converts UTC dates back to strings
- Builds half-open month ranges `[monthStart, nextMonthStart)`
- Reads the current UTC month

This is the key implementation of timezone-safe calendar-date behavior.

### [server/src/utils/numbers.js](../server/src/utils/numbers.js)

Rounds derived values to two decimals. It reduces floating-point display artifacts and returns consistent dashboard/budget values.

### [server/src/utils/regex.js](../server/src/utils/regex.js)

Escapes regular-expression characters in search input. A search for `.*` or `(` stays literal and cannot turn into an unintended regex.

## 19. Tests

### [server/tests/helpers.js](../server/tests/helpers.js)

Creates and stops an isolated MongoDB test database.

It prefers a local MongoDB binary on Windows or Unix systems. If no local binary exists, `mongodb-memory-server` creates a temporary database. It also tries to detect the local MongoDB version to avoid binary mismatch warnings.

### [server/tests/transactions.test.js](../server/tests/transactions.test.js)

Integration tests for transaction endpoints. Coverage includes:

- Create income and expense records
- Default method and note values
- Trimming
- Required fields
- Amount limits and decimal precision
- Category/type validation
- Invalid and overflow dates
- Unsupported payment methods
- Note length
- Malformed JSON
- Listing and filtering
- Literal search behavior
- Month boundaries
- Sorting
- Get, update, and delete behavior
- Missing and invalid IDs

### [server/tests/budgets.test.js](../server/tests/budgets.test.js)

Integration tests for budgets. Coverage includes:

- Creating budgets
- Duplicate category/month budgets
- Same category in different months
- Invalid categories and months
- Invalid limits
- Spending aggregation
- Income excluded from budget spending
- Month isolation
- 80% warning threshold
- Exactly 100% versus over 100%
- Sorting by usage
- Updating and deleting budgets

### [server/tests/summary.test.js](../server/tests/summary.test.js)

Integration tests for the dashboard summary. Coverage includes:

- Income, expense, balance, and savings rate
- Expense and income category breakdowns
- Recent transaction ordering
- Budget decoration
- Month isolation
- Empty-month zero values
- Defaulting to the current month
- Invalid month validation

These tests import the real Express app and real Mongoose models, but use an isolated in-memory database. They test the API contract, database behavior, and cross-service aggregation together.

## 20. Data model and key decisions

### Transaction model

| Field | Meaning |
| --- | --- |
| `type` | `income` or `expense` |
| `amount` | Positive monetary amount |
| `category` | Category compatible with the selected type |
| `date` | UTC midnight representing a calendar date |
| `method` | UPI, card, cash, bank, or other |
| `note` | Optional text up to 200 characters |

### Budget model

| Field | Meaning |
| --- | --- |
| `category` | Expense category |
| `month` | `YYYY-MM` |
| `limit` | Positive monthly spending limit |

The compound unique budget index prevents duplicate category/month records.

### Key implementation decisions

1. **Calendar dates are not timestamps.** They are stored at UTC midnight and serialized as `YYYY-MM-DD`.
2. **Month filtering uses `[start, end)`.** This avoids timezone drift and excludes the next month.
3. **Derived data is not stored.** Budget status and dashboard totals are calculated from transactions.
4. **Database aggregations avoid N+1 reads.** Dashboard totals and budget spending are grouped in MongoDB.
5. **Validation exists at two levels.** express-validator gives field-level HTTP errors; Mongoose validates the database layer.
6. **Search is literal.** Regex characters are escaped.
7. **Error responses are consistent.** The API uses a success flag, message, and optional field errors.
8. **Exactly 100% is warning, not over.** Over requires spending above the limit.
9. **Delete semantics are isolated.** Deleting a budget never deletes transactions.

## 21. Screenshots and visual assets

The [docs/screenshots](screenshots) folder contains application evidence:

- `01-dashboard.png` — dashboard with monthly KPIs and insights
- `02-transactions.png` — filtered transaction table
- `03-add-transaction.png` — create/edit form
- `04-budgets.png` — monthly budget cards
- `05-delete-confirm.png` — accessible confirmation dialog
- `06-mobile-dashboard.png` — responsive phone layout

These are useful for interviews because they show that the project was run and verified, not only described.

## 22. A feature-by-file interview map

| Recruiter feature question | Main files |
| --- | --- |
| How does routing work? | `App.jsx`, `Layout.jsx` |
| How are API calls structured? | `api/client.js` |
| How does search work? | `TransactionsPage.jsx`, `transaction.controller.js`, `regex.js` |
| How does month filtering work? | `MonthSwitcher.jsx`, `dates.js`, transaction and budget services |
| How are totals calculated? | `summary.service.js` |
| How are budgets calculated? | `budget.service.js`, `budgets.test.js` |
| How are forms validated? | `TransactionFormPage.jsx`, `BudgetsPage.jsx`, transaction/budget validators |
| How do schema models enforce data rules? | `Transaction.js`, `Budget.js` |
| How is duplicate budget prevention handled? | `Budget.js`, `budget.controller.js`, duplicate-key middleware |
| How are errors handled consistently? | `validate.js`, `AppError.js`, `errorHandler.js` |
| How is the UI responsive? | `styles.css`, `Layout.jsx` |
| How are delete interactions made accessible? | `ConfirmDialog.jsx` |
| How is backend behavior tested? | `server/tests/*.test.js`, `helpers.js` |

## 23. How to run and explain the project

### Backend

```bash
cd server
npm install
# Create server/.env with MONGODB_URI and optional PORT
npm run seed
npm run dev
```

### Frontend

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`. The Vite proxy forwards `/api` to port 5000.

### Tests

```bash
cd server
npm test
```

This creates an isolated MongoDB database and exercises the real Express routes and Mongoose models.
