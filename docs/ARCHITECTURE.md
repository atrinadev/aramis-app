# Architecture

## Goals

- Ship a polished Persian (RTL) clinic admin panel that runs today without a
  backend, and connects to one later by configuration rather than a rewrite.
- Keep the design system independent from business domains so screens stay thin
  and reusable pieces live in one place.
- Make each domain (patients, finance, rooms, …) a self-contained feature folder
  that owns its API calls, routes and screens.

## Runtime shape

```
Next App Router
  app/layout.tsx              fonts, <html lang="fa" dir="rtl">, theme bootstrap
  app/(admin)/layout.tsx      session gate + AppShell (sidebar, topbar)
  app/(admin)/[[...slug]]     path → lib/routes.tsx → feature screen
  app/login, app/choose-role  public auth screens (AuthShell)
```

The admin area uses a catch-all route on purpose: routes are declared by features
as patterns (`patients/:id/financial`) and resolved in `lib/routes.tsx`. This
keeps navigation and screen ownership next to the feature code instead of spread
across the filesystem. It also means a new screen is one entry in a feature's
`routes.tsx`, and the App Router never changes.

## Layers

```
app/            composition only (layouts, providers, entry pages)
  ↓
features/       screens, forms, domain APIs, route registries
  ↓
components/     ui design system + charts (domain-agnostic)
  ↓
lib/            transport, models, hooks, formatting, providers
```

Rules that keep the layering honest:

- `components/ui` and `components/charts` never import from `features` or
  `lib/api`.
- `lib` never imports from `features`; feature-specific logic belongs in the
  feature folder.
- Screens never call `fetch`, never import mock handlers, and never format raw
  domain values inline — they call a feature `api.ts` and `lib/format`.

Cross-feature UI lives in `features/shared` (`ListCard`, `EntityForm`,
`FormPage`, status badges, table cells, `useDeleteAction`).

## Data flow

```
Screen
  useQuery("patients:list", patientsApi.list)
        ↓
  feature api.ts  ──►  apiClient  ──►  transport
                                      ├─ mock: lib/api/mock/handlers.ts
                                      └─ http: createHttpTransport(baseUrl)
```

- `apiClient` (`lib/api/client.ts`) is the single entry point. It picks the
  transport from `appConfig.apiMode` and returns typed results.
- Collections return `ListResult<T> = { items, total }`; detail endpoints return
  the entity; writes return the created/updated entity.
- Domain models (`lib/api/types.ts`) use raw integers for money (Toman) and ISO
  strings for timestamps. Persian digits, Jalali dates and thousands separators
  are applied at render time only.

### Query cache

`lib/hooks` contains a deliberately small data layer:

- `useQuery(key, fetcher, { enabled, staleTime })` returns
  `{ data, error, isLoading, isRefreshing, refetch }`, keeps an in-memory cache
  and revalidates stale entries.
- `useMutation(fn, { invalidate })` returns `{ run, isPending, error, reset }`
  and invalidates cache entries by key prefix on success.
- Keys are namespaced and prefix-invalidated, e.g. `patients:list`,
  `patients:p1`, `finance:summary:patient:p1`, `finance:report`, `dashboard:summary`.
  A mutation that touches a patient invalidates `patients` and any derived
  finance/dashboard keys it lists.

The interface is intentionally narrow so replacing the hooks with TanStack Query
or server components later is contained to `lib/hooks` and call sites.

## State and providers

`components/layout/app-providers.tsx` composes:

| Provider          | Responsibility                                                    |
| ----------------- | ----------------------------------------------------------------- |
| `ThemeProvider`   | `light` / `dark` / `system`, persisted, CSS variables on `<html>` |
| `SessionProvider` | sign-in, clinic/role selection, session persistence               |
| `ConfirmProvider` | promise-based `useConfirm()` dialog                               |
| `ToastProvider`   | module-level toast store rendered once                            |

Theme is applied before paint by an inline script in `app/layout.tsx` to avoid a
flash of the wrong theme. All colors, including the chart palette, come from CSS
variables in `app/globals.css`, so dark mode is a variable swap rather than
per-component branching.

Auth currently lives client-side behind `lib/auth/api.ts` (`authApi.signIn`,
`authApi.createSession`), with storage keys `aramis.session.v2` /
`aramis.pending.v2`. Replacing it with real endpoints means changing that file
and `SessionProvider`, not the screens.

### Roles and access

The signed-in `Session` carries a role plus the profile it acts as
(`specialistId` for doctors, `patientId` for portal users). `lib/navigation.ts`
filters the sidebar and `lib/rbac.ts` defines capabilities and route prefixes.
`AdminShell` blocks forbidden paths with an access-denied card. Doctor and
patient screens must query with their session profile ID; server-side
authorization is still required for real tenant isolation.

## Financial model

Financial documents are separate but linked through explicit allocations:

- `Invoice` = patient obligation; lines reference completed appointments and are
  grouped by service in the UI. This is the only place discount is applied.
- `Transaction` = actual money movement in either direction. It is immutable and
  carries `allocations` to invoices/settlements; editing a document never edits
  transactions.
- `Settlement` = specialist entitlement statement with snapshotted commission
  per line. `pending → approved → partial/paid` is separate from payments, which
  are outgoing transactions allocated to the settlement.

`lib/finance/calculations.ts` is the single calculation layer (discount, totals,
balances, statuses, service grouping, specialist share). Both the UI and the
mock backend import it. `financialAudits` records creation, edits, allocation,
allocation reversal, approval and cancellation; `transactions`/`settlements` are
never hard-deleted.

The financial workspace is unified at `/financial-docs`: Transactions (in/out)
/ Invoices / Settlements tabs stay mounted with independent filters, sorting,
date ranges and pagination. New documents start empty; sessions and existing
transactions are added through searchable picker modals so drafts only contain
explicitly chosen lines/allocations. Profile-based creation forms lock the
counterparty and direction with visible context badges and backend-validated
context IDs.

## Design system

`components/ui/index.ts` is the only import surface for screens:

- primitives: `Button`, `IconButton`, `Badge`, `Avatar`, `Card`, `CardHeader`
- forms: `Field`, `Input`, `Textarea`, `Select`, `Combobox`, `Switch`, `DateField`
- structure: `PageHeader`, `Tabs`, `DataTable`, `Modal`, `Dropdown`
- feedback: `EmptyState`, `ErrorState`, `Skeleton`, `Spinner`, `toast`

Tokens (in `app/globals.css`): surfaces `bg-page`, `bg-card`, `bg-elevated`,
`bg-sec`, `bg-field`; text `text-fg`, `text-fg2`, `text-mute`, `text-soft`,
`text-brand`; borders `border-line`, `border-line-strong`; brand `bg-brand`,
`bg-brand-strong`, `bg-brand-soft`; status `ok` / `warn` / `bad` / `info` with
`-soft` variants; chart colors `chart-1 … chart-5` plus `chart-muted`.

## Charts

`components/charts` is an in-house SVG library (no runtime dependency):

- `LineChart` — multi-series, area fill, grid, hover tooltip
- `BarChart` — grouped/single bars, rounded caps
- `DonutChart` — segment chart with center label
- `Sparkline` — compact trend for KPI cards
- `ChartLegend`, `ChartTooltip`, `geometry.ts` shared math

Charts are responsive via `useElementWidth` (ResizeObserver), RTL-aware and
theme-aware, and accept `ChartSeries` (`{ label, value[], color? }`). The
dashboard composes them into `KpiCard`, `TrendCard`, `SegmentCard`,
`SpecialistPerformanceCard` and summary tables.

## Formatting

`lib/format`:

- `numbers.ts` — Persian digits, grouping, compact (`۱۲٫۵ میلیون`), percent
- `jalali.ts` — deterministic Gregorian↔Jalali conversion (jalaali algorithm)
- `dates.ts` — `formatDate`, `formatDateNumeric`, `isSameDay`, `startOfToday`,
  `toISO`, `fromJalaliISO`, `addDays`, `atTime`
- `index.ts` — public re-exports

No date library is used, so server and client produce identical strings.

## Adding a feature

1. Add models to `lib/api/types.ts`.
2. Add a mock endpoint in `lib/api/mock/handlers.ts` (+ seed data in `db.ts`).
3. Create `features/<domain>/api.ts` calling `apiClient`.
4. Build screens; reuse `ListCard` / `EntityForm` / `FormPage` from
   `features/shared` and `components/ui`.
5. Export `routes.tsx` and spread it into `src/lib/routes.tsx`.
6. Add a sidebar entry in `lib/navigation.ts` if it is a top-level section.

## Decisions and trade-offs

- **Custom route resolver over file routes** — feature ownership and one place
  for path patterns; cost is no per-route Next.js metadata/segments, acceptable
  for an authenticated SPA-style panel.
- **In-memory mock over MSW** — zero dependencies, identical call signatures,
  easy to move to real HTTP.
- **Custom hooks over TanStack Query** — small surface, fewer moving parts; the
  interface matches the concepts so a swap stays local.
- **In-house Jalali over date-fns-jalali** — deterministic output and no extra
  bundle weight.
