# Felkings Super Admin Portal

The web app the Felkings team uses to run its bus booking platform in Ghana. Bus companies sell tickets through the Felkings mobile app; this portal is where the platform approves those companies, helps customers, and handles the money.

It is only for the platform's own staff. Bus companies get their own dashboard, in a separate project.

## What it does

| Area                  | What staff can do                                                                   |
| --------------------- | ----------------------------------------------------------------------------------- |
| **Home**              | See revenue, commission, bookings and new users, and what needs attention today     |
| **Bookings**          | Find a booking by reference, phone or name; cancel, move or correct it              |
| **Trips**             | Follow every trip: seats, bus, driver, delays and driver reports                    |
| **Customers**         | Look up a customer, pause or block an account                                       |
| **Companies**         | Invite, approve, suspend and edit bus companies and their users                     |
| **Buses and drivers** | Check papers, suspend a bus or a crew member                                        |
| **Reviews**           | Hide abusive reviews                                                                |
| **Money**             | Payments, refunds, payouts, commission and Paystack reconciliation, with downloads  |
| **Reports**           | Revenue, commission, top routes, full buses and new users, with downloads           |
| **Settings**          | Booking rules, terms and FAQs, locations, announcements, staff and the activity log |

There are two roles. **Super admins** can do everything. **Support agents** help customers, and see no money figures or settings. The server must enforce this too: hiding a button isn't security.

## Getting started

You need [Node.js](https://nodejs.org) 26 and [Bun](https://bun.sh) 1.4 or later.

```sh
bun install
bun run dev
```

Open http://localhost:5173 and choose a sample account on the login page. The two-factor code is `123456`.

### Sample data and the real API

Development runs on sample data. Most changes disappear when you reload the page.

To use the real server, copy `.env.example` to `.env.local`, fill in the server's address, and run:

```sh
bun run dev:live
```

You need a real staff login, and changes are real. The development server passes requests on, because the server doesn't allow browsers on other addresses yet (CORS). Tests always use sample data.

Never put secrets in `VITE_` settings: they end up in the browser.

A production build contains no sample data, so it needs `VITE_API_URL`.

**On Vercel.** `scripts/build-vercel.ts` builds the portal for the real server and passes `/v1` on to it. Set `API_PROXY_TARGET` (the server's address, without `/v1`) in the project's environment variables, or the build stops. For a demo with sample data, build with `VITE_DEMO=true` and no `VITE_API_URL`.

Sending announcements is turned off on the real server: see `canSendAnnouncements` in `src/api/announcements.ts`.

## Going live

The portal still needs these from outside this repository:

- **The backend.** Requests follow the backend's OpenAPI file, and section 8 of the plan lists what's still unclear in it. Run through every page once against the real server.
- **A secure login cookie**, so reloading the page doesn't log people out.
- **Hosting.** Build with `VITE_API_URL` set, serve `dist/` over HTTPS, and send unknown addresses to `index.html`. Add security headers there, including a content security policy and `frame-ancestors 'none'`.
- **The real logo**, terms, privacy policy and support contacts.

## Commands

| Command             | What it does                                                            |
| ------------------- | ----------------------------------------------------------------------- |
| `bun run dev`       | Starts the development server                                           |
| `bun run dev:live`  | The same, on the real server                                            |
| `bun run build`     | Makes the production build in `dist/`                                   |
| `bun run preview`   | Serves that build locally                                               |
| `bun run lint`      | Checks code style; `bun run format` fixes it                            |
| `bun run typecheck` | Checks types                                                            |
| `bun run test`      | Runs the unit tests                                                     |
| `bun run test:e2e`  | Runs the browser tests (first time: `bunx playwright install chromium`) |
| `bun run routes`    | Regenerates `src/routeTree.gen.ts`; don't edit that file by hand        |

GitHub runs all the checks on every push and pull request.

## How it's built

React 19, TypeScript and Vite, with TanStack Router and Query, Tailwind CSS 4 and shadcn/ui, React Hook Form with Zod, and Recharts. Tests use Vitest and Playwright, and MSW plays the server during development.

```
src/
  api/          Requests to the server, one file per area
  auth/         Login session and permissions
  components/
    dialogs/    Confirmation, form and reason dialogs
    filters/    Search, dates and list filters
    forms/      Fields, choices, validation messages and submit controls
    layout/     Portal shell, navigation, page layouts and cards
    lists/      Tables, pagination, row actions and exports
    status/     Status chips for bookings and users
    ui/         Base controls shared across the portal
  features/     Domain-specific screens, dialogs and business rules
  lib/          Shared helpers for dates, money, phone numbers and other utilities
  mocks/        Development API handlers and sample data
  routes/       File-based routes managed by TanStack Router
  test/         Shared Vitest setup
e2e/            Playwright browser tests
public/         Static files served as-is
```

Keep unit tests next to the code they exercise. Put a component in the relevant feature folder until multiple areas need it. Keep shared components in the folders above and import them directly.

A few rules worth knowing:

- **Money** is whole pesewas (`15000` is GH₵150.00). Show it with `formatMoney`.
- **Dates** are always Ghana's, whatever the computer is set to.
- **Permissions** go through `can(user, …)`, which refuses anything it doesn't know.
- **Actions that move money** send an `Idempotency-Key`, so trying again can't do them twice.
- **Logins stay in memory.** Reloading the page logs you out until the server supports a secure cookie.

## Documents

- The scope, plan and API documents are kept privately, outside this repository. Ask the project owner for them. Comments in the code that mention `docs/` mean those files.
