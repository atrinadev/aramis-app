# آرامیس — Clinical Admin Panel

Next.js 16 (App Router) + React 19 + Tailwind CSS v4 admin panel for a Persian
(RTL) clinic. The UI ships against an in-memory mock API so the app runs
standalone; switching `NEXT_PUBLIC_API_MODE` to `http` points it at a real REST
backend without touching feature code.

## Commands

```bash
npm run dev        # Next dev server (http://localhost:3000)
npm run build      # production build (also runs TypeScript)
npm run start      # serve the production build
npm run typecheck  # tsc --noEmit
npm run format     # oxfmt
```

There may already be a dev server running. Before starting one, check that the
port is free; if another app owns `3000`, pick a free port instead:

```bash
npm run dev -- -p 3100
```

## Project Structure

Canonical layout. Start with these paths; follow imports only when needed.

```
src/
  app/                        # Next App Router: layouts, entry pages, globals.css
    (admin)/[[...slug]]/      # authenticated shell; delegates to lib/routes.tsx
    login/  choose-role/      # public auth pages
  components/
    ui/                       # design system (button, card, table, field, modal, …)
    charts/                   # in-house SVG chart library (line, bar, donut, sparkline)
    layout/                   # app shell: sidebar, topbar, logo, providers
    icons.tsx                 # shared icon set
  features/<domain>/          # screen + API + routes for one domain
    api.ts                    # domain API functions (thin wrappers over apiClient)
    routes.tsx                # RouteDefinition[] for this domain
    components/               # feature-local components (dashboard only today)
  lib/
    api/                      # transport, types, client, mock backend
    auth/                     # auth types + authApi boundary
    format/                   # Persian numbers, Jalali dates, money/percent
    hooks/                    # useQuery, useMutation, cache, width observer
    providers/                # theme + session React contexts
    config.ts  navigation.ts  rbac.ts  routes.tsx  route-types.ts  toast-store.ts
```

Feature domains: `admins`, `appointments`, `assessments`, `auth`, `dashboard`,
`doctor`, `finance`, `notifications`, `patients`, `portal`, `rooms`, `settings`,
`sms`, `specialists`, `staff`, `treatment-plans`, plus `shared` scaffolding
(`ListCard`, `EntityForm`, `FormPage`, cells, delete action).

## Architecture Rules

- **Layers**: `components/ui` and `components/charts` know nothing about
  domains. Features import downwards; `lib` never imports from `features`.
  Cross-feature reuse goes in `features/shared` or `lib`.
- **Data**: screens call a feature `api.ts`, which calls `apiClient`. Never call
  `fetch` or the mock handlers from a screen. Domain models in
  `lib/api/types.ts` use raw numbers (Toman) and ISO timestamps; Persian
  formatting happens only at render time via `lib/format`.
- **Selecting API data**: use `Combobox` from `components/ui` for entity
  pickers. It fetches lazily, debounces typing and passes `limit: OPTIONS_LIMIT`
  (100). Native `Select` is only for static enumerations (status, role, …).
- **Roles / RBAC**: `lib/auth/types.ts` defines the five login roles
  (`clinic-admin`, `specialist`, `patient`, `reception`, `finance`) and the
  session profile IDs (`specialistId`, `patientId`). Menus live in
  `lib/navigation.ts`; capabilities, route prefixes and role homes live in
  `lib/rbac.ts`. `AdminShell` enforces `canAccessPath` with a 403 card. Doctor
  pages must scope queries with `specialistId`; portal pages with `patientId`.
  Never expose clinic-wide routes to those roles.
- **Financial model**: Invoice, Transaction and Settlement are separate
  entities; allocations are explicit `{ documentType, documentId, amount }` rows.
  Never recompute or mutate existing transactions when an invoice/settlement is
  edited. Use `lib/finance/calculations.ts` for all totals/balances/statuses and
  `Invoice.items` / `Settlement.lines` snapshots. Cancellation is soft and must
  write an audit entry. The single financial workspace is `/financial-docs`; new
  documents start empty and use searchable session/transaction picker modals.
  Profile-driven creation routes lock the patient/specialist and direction via
  `contextPatientId` / `contextSpecialistId`, which the mock backend validates.
- **Queries**: `useQuery(key, fn)` + `useMutation(fn, { invalidate })`. Cache
  keys are namespaced (`"patients:list"`, `"finance:summary:patient:p1"`) and
  invalidated by prefix.
- **Routes**: each feature exports `RouteDefinition[]` keyed by patterns such as
  `patients/:id/edit`; `lib/routes.tsx` merges them and resolves the path. Adding
  a screen means adding a route to the feature, not to the App Router.
- **Providers**: `app/providers` composes theme, session, confirm dialog and
  toasts. Screens use `useTheme`, `useSession`, `useConfirm`, `toast`.
- **Styling**: Tailwind v4 utilities in JSX; design tokens and theme variables
  live in `src/app/globals.css` (light/dark via `data-theme`). Use semantic
  tokens (`bg-page`, `bg-card`, `text-mute`, `border-line`, `text-brand`, chart
  palette) rather than raw colors. RTL is the default direction; use logical
  spacing and `text-right`-safe layouts.
- **Dates**: use `lib/format` Jalali helpers (`formatDate`, `toJalali`,
  `DateField`). Do not add a date library; the in-house conversion keeps
  server/client output deterministic.

## Conventions

- TypeScript strict; no `any` in new code, prefer `unknown` + narrowing.
- Components are function components with named exports and explicit prop types.
- Keep files small and single-purpose; one screen per file, shared pieces in
  `features/shared` or `components/ui`.
- Loading states use the skeleton primitives; empty and error states are
  part of every list screen.
- Money is stored as integer Toman; SMS credit, invoice totals and reports all
  follow that rule.

## Mock Backend

`lib/api/mock/{db,handlers}.ts` implement the REST contract used by the app
(`GET/POST/PATCH/DELETE` under `/patients`, `/appointments`, `/financial/…`, …).
When changing an endpoint, update the handler and the matching feature API
together. See `README.md` for the full Laravel-oriented backend guide,
`docs/BACKEND.md` for the endpoint list and env variables, and
`docs/ARCHITECTURE.md` for the full design rationale.
