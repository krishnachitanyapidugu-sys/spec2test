# Scope #5: make Spec2Test work on real web application repos

Status: draft for review (2026-12-16). Build after the Teamwork Graph task.

## Problem

Today the agent writes good tests for a simple app: no login, no database, no payments, no email.
Real web apps need test users, seeded data, fake external services and a running environment.
The agent cannot invent those, and it should not: the team already has (or should have) them.

## Idea

Spec2Test **uses the team's test setup, described once in the repo**, and never makes one up.
If a criterion needs something the setup does not provide, the criterion is **blocked** with the
exact thing to add, instead of a fake test.

## Part A: the setup file `.spec2test.yml` (in the repo root)

```yaml
app:
  start: docker compose up -d db mailpit && npm run start:test   # how CI starts the app
  baseUrl: http://localhost:3000        # or env PREVIEW_URL for per-PR preview deploys
  ready: /health
data:
  reset: npm run db:reset:test          # clean state between test files
  seed: npm run db:seed:test            # known users / products
  factories: tests/factories/           # createUser(), createOrder(), ...
auth:
  helper: tests/helpers/auth.js         # loginAs(page, role) / tokenFor(role)
  roles: [customer, admin]
  password_env: TEST_USER_PASSWORD      # names of CI variables only, never values
external:
  payments: { kind: stripe-test, key_env: STRIPE_TEST_KEY }
  email:    { kind: mailpit, api: http://localhost:8025 }
  mocks:    tests/mocks/                # MSW / route handlers for third-party APIs
```

- `get-code-context` reads it and returns it plus the full text of every helper it names
  (auth helper, factories, mocks, Playwright global setup).
- Validation: unknown keys and secret-looking values (keys, passwords) are rejected.

## Part B: rules the agent follows (prompt + skill)

| Need | Rule |
|---|---|
| Logged-in user | Playwright setup project logs in once per role with the auth helper and saves `storageState`; tests use `test.use({ storageState })`. API tests use `tokenFor(role)`. |
| Data | Each test creates its own data with the factories or the app API, with unique names (test id); never depends on another test. |
| Payments | Provider test mode with published test cards, or `page.route` to intercept the provider. |
| Email | Read the message from the fake mail server API (Mailpit); assert subject / link. |
| Third-party APIs | Only the mocks listed in `external.mocks`. |
| Time | `page.clock` / fixed dates, never the real date. |
| Missing setup | Status `blocked`: "AC3 needs an admin user; add `admin` to auth.roles". |

- New coverage status **blocked** (panel, report, gate). The gate treats blocked as failing.
- Also, from the QA review: **every clause of a criterion needs its own assertion**
  ("without reloading" → assert no navigation). Fixes the AC5 gap.

## Part C: one-time onboarding, "Set up Spec2Test for this repo"

1. The agent reads the repo: `package.json`, `docker-compose.yml`, `.env.example`, seed/migration
   scripts, existing test helpers, `bitbucket-pipelines.yml`.
2. It drafts `.spec2test.yml` and only the missing basics (auth helper, Playwright setup project,
   pipeline `services:` for the database / mail server).
3. Shows everything; commits on a branch `spec2test/setup` and opens a PR only after "yes".

## Part D: running in CI

- Pipeline step starts services (`services: postgres, mailpit` in Bitbucket Pipelines), runs
  migrations + seed, starts the app, then runs the tests. Template in the docs.
- Or point `baseUrl` at the PR's preview deployment if the team has one.
- Safety: Spec2Test refuses a `baseUrl` that is not localhost, a `*.test`/`staging`/`preview` host,
  or a host the admin allowed in settings. Never production.

## Part E: demo that proves it (shop-web upgrade)

- Login (session cookie) with seeded `customer` and `admin`.
- SQLite with `db:reset:test` / `db:seed:test`.
- Checkout calling a fake payment provider (small mock server, test card `4242 4242 4242 4242`).
- Order confirmation email captured by Mailpit (pipeline service).
- Story **SHOP-8**: "A logged-in customer can pay for the cart and gets an order email", 5 criteria
  (unit, API with auth, UI login + checkout, payment declined message, email received).
- Show one criterion **blocked** first ("needs admin"), add the role, then green.

## Not in scope

Other languages / CI systems, mobile apps, load and security testing, creating real cloud
environments, managing real secrets.

## Estimate

| Part | Effort |
|---|---|
| A + B (setup file, helpers in context, rules, blocked status, clause rule) | 0.5 day |
| C onboarding | 0.5 day |
| D pipeline template + baseUrl safety | 0.25 day |
| E demo upgrade + SHOP-8 end-to-end | 1 day |

If time is short before Dec 22: A + B + E with login and database only; payments and email
documented as supported patterns.
