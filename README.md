# آرامیس (Aramis) — Clinical Admin Panel

**Backend implementation guide for the Laravel team.**

This repository is a complete Persian (RTL) clinic administration panel built with
Next.js 16, React 19 and Tailwind CSS v4. It currently runs against an in-memory
mock REST backend, but every screen already talks to a real HTTP client contract.
The only thing missing for production is a server that implements that contract.

This document is the single, detailed reference for doing that in Laravel. It
covers:

- how the frontend selects mock vs HTTP mode,
- the exact JSON conventions it expects,
- every domain model and every endpoint,
- the business rules behind dashboard and finance projections,
- roles, multi-clinic scoping, and auth,
- a concrete Laravel schema, route and resource blueprint,
- known contract gaps that should be agreed with the frontend team.

The shorter endpoint list lives in [docs/BACKEND.md](docs/BACKEND.md). The
architectural rationale lives in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
When this README and the code disagree, **the TypeScript types in
`src/lib/api/types.ts` and the feature `api.ts` files are the source of truth.**

---

## Table of contents

1. [How the frontend connects to a backend](#1-how-the-frontend-connects-to-a-backend)
2. [Non-negotiable response conventions](#2-non-negotiable-response-conventions)
3. [Domain model](#3-domain-model)
4. [Endpoints](#4-endpoints)
5. [Derived data and business rules](#5-derived-data-and-business-rules)
6. [Roles, clinics and access control](#6-roles-clinics-and-access-control)
7. [Laravel implementation blueprint](#7-laravel-implementation-blueprint)
8. [Known gaps and decisions needed](#8-known-gaps-and-decisions-needed)
9. [Backend migration checklist](#9-backend-migration-checklist)
10. [Source-of-truth file map](#10-source-of-truth-file-map)

---

## 1. How the frontend connects to a backend

All traffic goes through one entry point:

```
Screen → feature api.ts → apiClient → transport
                                     ├─ mock: lib/api/mock/handlers.ts
                                     └─ http: createHttpTransport(baseUrl)
```

`src/lib/api/client.ts` chooses the transport **once at module load** based on
environment variables. Feature code never changes.

| Variable                       | Default | Purpose                                            |
| ------------------------------ | ------- | -------------------------------------------------- |
| `NEXT_PUBLIC_API_MODE`         | `mock`  | `mock` = in-memory adapter, `http` = real REST API |
| `NEXT_PUBLIC_API_BASE_URL`     | `/api`  | Prefix for every request in `http` mode            |
| `NEXT_PUBLIC_MOCK_LATENCY`     | `220`   | Simulated latency in mock mode (ms)                |
| `NEXT_PUBLIC_QUERY_STALE_TIME` | `30000` | Default client cache freshness (ms)                |

To connect a Laravel backend:

```bash
NEXT_PUBLIC_API_MODE=http
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api
```

If your Laravel routes live in `routes/api.php`, they are already prefixed with
`/api`. Do **not** add a second `/api` or a version prefix unless you also change
`NEXT_PUBLIC_API_BASE_URL`.

### Transport details

`src/lib/api/http.ts` is intentionally thin:

- Sends JSON with `Accept: application/json` and, when there is a body,
  `Content-Type: application/json`.
- Uses `PATCH` for partial updates (not `PUT`).
- Treats any non-2xx response as an error and reads the JSON body.
- Returns `undefined` for `204 No Content`.
- **Does not yet send an `Authorization` header** (marked
  `TODO(backend)`), does not refresh tokens, and does not send cookies.
  Authentication must be bearer-token based unless the frontend transport is
  extended.

### CORS and auth mode

Because `fetch` is called without `credentials: "include"`, cookies are only
sent for same-origin requests, so cookie-based Sanctum SPA authentication will
not work across origins (for example `localhost:3000` → `localhost:8000`).
Recommended setup:

- Laravel Sanctum **personal access tokens** (or Passport tokens) sent as
  `Authorization: Bearer <token>`.
- CORS allowing the frontend origin (`http://localhost:3000` in development),
  headers `Accept`, `Authorization`, `Content-Type`, and methods
  `GET, POST, PATCH, PUT, DELETE, OPTIONS`.
- No CSRF token handling is needed for bearer-token APIs.

See [section 4.12](#412-auth-proposed-not-yet-wired) for the auth payloads.

---

## 2. Non-negotiable response conventions

The UI reads response fields directly. These rules are not stylistic; breaking
them breaks screens.

| Concern         | Requirement                                                                  |
| --------------- | ---------------------------------------------------------------------------- |
| Key casing      | **camelCase** everywhere (`patientName`, `clinicSharePct`, `createdAt`, …)   |
| IDs             | **Strings** in JSON (`"p1"`, `"12"`, ULIDs, UUIDs — all fine as strings)     |
| Money           | **Integer Toman**, no decimals, no currency symbol (`900000`)                |
| Other numbers   | Plain JSON numbers (`clinicSharePct` is a percent, 0–100)                    |
| Timestamps      | ISO-8601 strings (`2026-11-21T10:30:00+03:30` or `...Z`)                     |
| Collections     | `{ "items": T[], "total": number }` — no `data`/`meta` pagination wrapper    |
| Single entity   | The object itself, **not** wrapped in `data`                                 |
| Writes          | Return the created or updated entity in full                                 |
| Deletes         | `204 No Content` (preferred) or `200 { "ok": true }` — both are tolerated    |
| Errors          | Non-2xx with a JSON body; `422` should include `errors` for future field UI  |
| Nullable values | Send `null` explicitly rather than omitting the key                          |
| Filtering       | `?q=` substring search, `?status=` exact match, `?sort=` as documented below |
| Pagination      | Optional `?limit=` / `?offset=`; `total` stays the unpaged filtered count    |

### Examples

Patient list:

```json
{
  "items": [
    {
      "id": "p1",
      "name": "سارا احمدی",
      "phone": "09154689821",
      "birthDate": "1993-07-03T12:00:00+03:30",
      "gender": "female",
      "address": "تهران، میدان ونک",
      "job": "کارشناس بازاریابی",
      "createdAt": "2026-03-26T09:00:00+03:30"
    }
  ],
  "total": 1
}
```

Create/update response: the patient object itself (same shape).

Delete: `204` with an empty body.

Validation error:

```json
{
  "message": "شماره تماس معتبر نیست.",
  "errors": {
    "phone": ["شماره تماس معتبر نیست."]
  }
}
```

### Laravel gotchas that will break the contract

1. **Resource wrapping.** Laravel API Resources wrap single objects in
   `{ "data": … }` by default. Disable wrapping globally
   (`JsonResource::withoutWrapping()` in `AppServiceProvider`) or return plain
   arrays/`response()->json()`.
2. **Pagination.** Do not return Laravel's paginator envelope
   (`data`, `links`, `meta`). The contract is `{ items, total }`; when the client
   sends `limit`/`offset`, slice `items` but keep `total` as the full match count.
3. **Snake_case attributes.** Eloquent model attributes are snake_case. Map them
   explicitly to camelCase keys in API Resources (or use PHP arrays).
4. **Timestamps.** Eloquent serializes UTC ISO with microseconds and `Z`. That is
   accepted by the UI, but set the app timezone to `Asia/Tehran` so business-day
   calculations (`today`, `upcoming`, month buckets) are correct.
5. **Error messages.** The current HTTP transport throws a fixed Persian message
   (`"درخواست به سرور ناموفق بود."`) and keeps the JSON body in
   `ApiError.details`. So today, server validation messages are **not** displayed
   verbatim. The frontend can surface them later by reading
   `details.message` / `details.errors`. Still return meaningful Persian
   messages; this is a small frontend change away from working.

---

## 3. Domain model

All entity types live in `src/lib/api/types.ts`. Every entity has:

| Field       | Type   | Notes                   |
| ----------- | ------ | ----------------------- |
| `id`        | string | Stable identifier       |
| `createdAt` | string | ISO timestamp; required |

### Enumerations (exact wire values)

| Enum                   | Values                                               |
| ---------------------- | ---------------------------------------------------- |
| `UserRole`             | `clinic-admin`, `specialist`, `reception`, `finance` |
| Auth `Role`            | `UserRole` + `patient` (patient portal)              |
| `Gender`               | `female`, `male`                                     |
| `AppointmentStatus`    | `scheduled`, `done`, `canceled`                      |
| `PaymentStatus`        | `paid`, `partial`, `unpaid`                          |
| `PlanStatus`           | `active`, `paused`, `canceled`, `completed`          |
| `ActiveStatus`         | `active`, `inactive`                                 |
| `RoomStatus`           | `free`, `in-use`                                     |
| `SmsStatus`            | `sent`, `queued`                                     |
| `TransactionMethod`    | `cash`, `pos`, `online`                              |
| `TransactionDirection` | `in`, `out`                                          |
| `InvoiceStatus`        | `paid`, `partial`, `unpaid`                          |

Persian labels are **client-side only** (`src/features/shared/status.tsx`). Never
send labels instead of enum values.

### 3.1 Patient

```json
{
  "id": "p1",
  "name": "سارا احمدی",
  "phone": "09154689821",
  "birthDate": "1993-07-03T12:00:00+03:30",
  "gender": "female",
  "address": "تهران، میدان ونک",
  "job": "کارشناس بازاریابی",
  "createdAt": "2026-03-26T09:00:00+03:30"
}
```

| Field       | Type       | Null | Notes                                             |
| ----------- | ---------- | ---- | ------------------------------------------------- |
| `name`      | string     | no   | Required                                          |
| `phone`     | string     | no   | May arrive with Persian/Arabic digits; normalize  |
| `birthDate` | ISO string | yes  | Picker sends noon local time; date-only semantics |
| `gender`    | `Gender`   | no   | Required, defaults to `female` in the UI          |
| `address`   | string     | no   | Empty string allowed                              |
| `job`       | string     | no   | Empty string allowed                              |

**Important:** the demo data deliberately contains duplicate phone numbers.
Do not add a unique constraint on patient phones unless the product team asks.

### 3.2 Specialist

| Field            | Type           | Null | Notes                                 |
| ---------------- | -------------- | ---- | ------------------------------------- |
| `name`           | string         | no   |                                       |
| `specialty`      | string         | no   | Free text; UI offers common values    |
| `phone`          | string         | no   |                                       |
| `licenseNo`      | string         | no   | "شماره نظام روانشناسی"; empty allowed |
| `clinicSharePct` | number         | no   | 0–100 integer                         |
| `sessionsCount`  | number         | no   | Displayed as "جلسات برگزارشده"        |
| `status`         | `ActiveStatus` | no   |                                       |
| `createdAt`      | ISO string     | no   |                                       |

`specialty` values suggested by the form: `روانشناس بالینی`, `روانپزشک`,
`مشاور خانواده`, `روانشناس کودک`, `زوج‌درمانگر`.

`sessionsCount` should be treated as **derived** from completed appointments
(`status = done`) rather than a hand-maintained counter. See
[gaps](#8-known-gaps-and-decisions-needed).

### 3.3 StaffMember

| Field         | Type           | Null | Notes                             |
| ------------- | -------------- | ---- | --------------------------------- |
| `name`        | string         | no   |                                   |
| `jobTitle`    | string         | no   | e.g. "مسئول پذیرش"                |
| `phone`       | string         | no   |                                   |
| `accessLevel` | `UserRole`     | no   | Any of the four roles             |
| `status`      | `ActiveStatus` | no   |                                   |
| `joinedAt`    | ISO string     | yes  | Date picker sends noon local time |
| `createdAt`   | ISO string     | no   |                                   |

### 3.4 ClinicAdmin

| Field       | Type                        | Null | Notes                |
| ----------- | --------------------------- | ---- | -------------------- |
| `name`      | string                      | no   |                      |
| `phone`     | string                      | no   |                      |
| `role`      | `clinic-admin` \| `finance` | no   | Subset of `UserRole` |
| `status`    | `ActiveStatus`              | no   |                      |
| `createdAt` | ISO string                  | no   |                      |

### 3.5 Room

| Field       | Type         | Null | Notes                                       |
| ----------- | ------------ | ---- | ------------------------------------------- |
| `name`      | string       | no   |                                             |
| `capacity`  | number       | no   | People; minimum 1                           |
| `usage`     | string       | no   | e.g. "مشاوره فردی", "جلسه گروهی", "ارزیابی" |
| `status`    | `RoomStatus` | no   | `free` / `in-use` / `disabled`              |
| `createdAt` | ISO string   | no   |                                             |

### 3.6 Service

| Field          | Type           | Null | Notes             |
| -------------- | -------------- | ---- | ----------------- |
| `specialistId` | string         | no   | Parent specialist |
| `title`        | string         | no   |                   |
| `durationMin`  | number         | no   | Minutes           |
| `price`        | integer        | no   | Toman             |
| `status`       | `ActiveStatus` | no   |                   |
| `createdAt`    | ISO string     | no   |                   |

### 3.7 Appointment

| Field            | Type                | Null | Notes                                         |
| ---------------- | ------------------- | ---- | --------------------------------------------- |
| `patientId`      | string              | no   | FK to patient                                 |
| `patientName`    | string              | no   | **Denormalized for display** — derive from FK |
| `specialistId`   | string              | no   | FK to specialist                              |
| `specialistName` | string              | no   | Derive from FK                                |
| `serviceId`      | string              | yes  | Catalogue service chosen for this session     |
| `serviceTitle`   | string              | no   | Service name snapshot                         |
| `startsAt`       | ISO string          | no   | Session start; date + time                    |
| `durationMin`    | number              | no   | Minutes                                       |
| `roomId`         | string              | yes  | FK to room                                    |
| `roomName`       | string              | yes  | Derive from FK                                |
| `status`         | `AppointmentStatus` | no   |                                               |
| `paymentStatus`  | `PaymentStatus`     | no   | Per-session payment state                     |
| `amount`         | integer             | no   | Toman for this session                        |
| `planId`         | string              | yes  | Optional treatment-plan link                  |
| `invoiceId`      | string              | yes  | Invoice assigned to this session              |
| `invoiceNumber`  | string              | yes  | Denormalized invoice display number           |
| `createdAt`      | ISO string          | no   |                                               |

The client sends `patientName`, `specialistName` and `roomName` on create/update,
but the backend should **ignore those values and resolve them from the IDs** so
the data cannot drift.

### 3.8 Assessment

| Field            | Type                | Null | Notes                                |
| ---------------- | ------------------- | ---- | ------------------------------------ |
| `patientName`    | string              | no   | Free text; no patient FK today       |
| `phone`          | string              | no   |                                      |
| `specialistId`   | string              | no   | FK to specialist                     |
| `specialistName` | string              | no   | Derive from FK                       |
| `type`           | string              | no   | e.g. `MMPI`, `MBTI`, `بالینی`, `هوش` |
| `startsAt`       | ISO string          | no   | Date + time                          |
| `status`         | `AppointmentStatus` | no   | Reuses appointment status values     |
| `paymentStatus`  | `PaymentStatus`     | no   |                                      |
| `amount`         | integer             | no   | Toman                                |
| `createdAt`      | ISO string          | no   |                                      |

An assessment is **not** linked to a patient record; it only stores a name and
phone. See [gaps](#8-known-gaps-and-decisions-needed).

### 3.9 TreatmentPlan

| Field               | Type         | Null | Notes                                |
| ------------------- | ------------ | ---- | ------------------------------------ |
| `title`             | string       | no   |                                      |
| `patientId`         | string       | no   | FK to patient                        |
| `patientName`       | string       | no   | Derive from FK                       |
| `specialistId`      | string       | no   | FK to specialist                     |
| `specialistName`    | string       | no   | Derive from FK                       |
| `status`            | `PlanStatus` | no   |                                      |
| `sessionsCount`     | number       | no   | Planned sessions; minimum 1          |
| `completedSessions` | number       | no   | Progress; server-controlled          |
| `startsAt`          | ISO string   | no   | Start date (picker sends noon local) |
| `notes`             | string       | no   | Empty string allowed                 |
| `createdAt`         | ISO string   | no   |                                      |

`completedSessions` should ideally be derived from appointments linked by
`planId` with `status = done`, or updated transactionally when a session is
completed.

### 3.10 Invoice

| Field                 | Type            | Null | Notes                                       |
| --------------------- | --------------- | ---- | ------------------------------------------- |
| `number`              | string          | no   | Display number (may contain Persian digits) |
| `patientId`           | string          | no   | FK to patient                               |
| `patientName`         | string          | no   | Derive from FK                              |
| `issuedAt`            | ISO string      | no   | Date + time                                 |
| `sessions`            | number          | no   | Number of sessions on the invoice           |
| `total`               | integer         | no   | Toman                                       |
| `paid`                | integer         | no   | Toman already paid                          |
| `status`              | `InvoiceStatus` | no   | Must agree with `total` / `paid`            |
| `appointmentId`       | string          | yes  | Optional session this invoice settles       |
| `appointmentStartsAt` | ISO string      | yes  | Read-only convenience for list UIs          |
| `createdAt`           | ISO string      | no   |                                             |

Invoices support create, update and delete (`POST/PATCH/DELETE /invoices`). The
create body is `patientId`, `issuedAt`, `sessions`, `total`, `paid` and optional
`appointmentId`; the backend derives `status`. Linking an appointment should
mirror `invoiceId` / `invoiceNumber` and the payment status onto it.

### 3.11 Transaction

| Field           | Type                   | Null | Notes                                  |
| --------------- | ---------------------- | ---- | -------------------------------------- |
| `patientId`     | string                 | yes  | Null for clinic-level expenses         |
| `patientName`   | string                 | yes  | Derive from FK                         |
| `occurredAt`    | ISO string             | no   | Business date + time                   |
| `title`         | string                 | no   | Description                            |
| `amount`        | integer                | no   | Positive Toman; direction carries sign |
| `method`        | `TransactionMethod`    | no   |                                        |
| `invoiceNumber` | string                 | yes  | Display number, not an FK today        |
| `direction`     | `TransactionDirection` | no   | `in` = received, `out` = paid          |
| `createdAt`     | ISO string             | no   | Registration timestamp                 |

### 3.12 SmsMessage

| Field             | Type        | Null | Notes                                    |
| ----------------- | ----------- | ---- | ---------------------------------------- |
| `recipient`       | string      | no   | Display label ("همه مراجعان", a name, …) |
| `text`            | string      | no   | Message body                             |
| `sentAt`          | ISO string  | no   | Displayed as the send date/time          |
| `recipientsCount` | number      | no   | Number of recipients                     |
| `status`          | `SmsStatus` | no   | New messages start as `queued`           |
| `createdAt`       | ISO string  | no   |                                          |

### 3.13 Notification

| Field         | Type       | Null | Notes                                         |
| ------------- | ---------- | ---- | --------------------------------------------- |
| `title`       | string     | no   |                                               |
| `description` | string     | no   |                                               |
| `readAt`      | ISO string | yes  | `null` = unread                               |
| `href`        | string     | yes  | Internal frontend route, e.g. `/appointments` |
| `createdAt`   | ISO string | no   |                                               |

The current UI shows notifications in the top bar and marks them read, but does
not navigate using `href` yet.

---

## 4. Endpoints

All paths are relative to `NEXT_PUBLIC_API_BASE_URL`. Unless marked public, they
should require authentication and be scoped to the active clinic.

Status codes: `200` for reads/writes, `201` is acceptable for creates (the client
only checks 2xx and parses the body), `204` for deletes.

### 4.1 Dashboard and notifications

| Method | Path                      | Body | Returns                    | Notes                       |
| ------ | ------------------------- | ---- | -------------------------- | --------------------------- |
| GET    | `/dashboard/summary`      | —    | `DashboardSummary`         | Heavy read; see section 5.1 |
| GET    | `/notifications`          | —    | `ListResult<Notification>` | For the current user/clinic |
| PATCH  | `/notifications/:id/read` | —    | `Notification`             | Sets `readAt` to now        |

### 4.2 Patients

| Method | Path            | Query                                   | Returns               |
| ------ | --------------- | --------------------------------------- | --------------------- |
| GET    | `/patients`     | `q`, `sort` = `name-asc` \| `name-desc` | `ListResult<Patient>` |
| GET    | `/patients/:id` | —                                       | `Patient`             |
| POST   | `/patients`     | patient fields                          | `Patient`             |
| PATCH  | `/patients/:id` | partial patient fields                  | `Patient`             |
| DELETE | `/patients/:id` | —                                       | `204`                 |

- `q` searches **name + phone** (substring; normalize Persian digits).
- Default sort: name ascending, Persian-aware. The UI explicitly sends
  `name-asc` or `name-desc`.
- Create body: `name`, `phone`, `birthDate?`, `gender`, `address?`, `job?`.
- `id` and `createdAt` are server-controlled.

### 4.3 Specialists and services

| Method | Path                                  | Query             | Returns                  |
| ------ | ------------------------------------- | ----------------- | ------------------------ |
| GET    | `/specialists`                        | `q`, `status`     | `ListResult<Specialist>` |
| GET    | `/specialists/:id`                    | —                 | `Specialist`             |
| POST   | `/specialists`                        | specialist fields | `Specialist`             |
| PATCH  | `/specialists/:id`                    | partial fields    | `Specialist`             |
| DELETE | `/specialists/:id`                    | —                 | `204`                    |
| GET    | `/specialists/:specialistId/services` | —                 | `ListResult<Service>`    |
| POST   | `/specialists/:specialistId/services` | service fields    | `Service`                |
| PATCH  | `/services/:id`                       | partial fields    | `Service`                |
| DELETE | `/services/:id`                       | —                 | `204`                    |

- `q` searches **name + specialty**.
- `status` is `active` \| `inactive`. Note: the current screen filters status
  client-side, but the documented contract supports it; implement it.
- Create specialist body: `name`, `specialty`, `phone`, `licenseNo?`,
  `clinicSharePct?`, `status?`.
- Create service body: `title`, `durationMin`, `price`, `status?`.
- A service belongs to a specialist and cannot be moved between specialists
  through the UI.

### 4.4 Staff

| Method | Path         | Query          | Returns                   |
| ------ | ------------ | -------------- | ------------------------- |
| GET    | `/staff`     | `q`, `status`  | `ListResult<StaffMember>` |
| GET    | `/staff/:id` | —              | `StaffMember`             |
| POST   | `/staff`     | staff fields   | `StaffMember`             |
| PATCH  | `/staff/:id` | partial fields | `StaffMember`             |
| DELETE | `/staff/:id` | —              | `204`                     |

- `q` searches **name + jobTitle**.
- Create/update body: `name`, `jobTitle`, `phone`, `accessLevel`, `status?`,
  `joinedAt?` (`null` allowed).

### 4.5 Admins

| Method | Path          | Query          | Returns                   |
| ------ | ------------- | -------------- | ------------------------- |
| GET    | `/admins`     | `q`, `status`  | `ListResult<ClinicAdmin>` |
| GET    | `/admins/:id` | —              | `ClinicAdmin`             |
| POST   | `/admins`     | admin fields   | `ClinicAdmin`             |
| PATCH  | `/admins/:id` | partial fields | `ClinicAdmin`             |
| DELETE | `/admins/:id` | —              | `204`                     |

- `q` searches **name + phone** (implement even though the current UI does not
  send it yet).
- Create/update body: `name`, `phone`, `role` (`clinic-admin` \| `finance`),
  `status?`.

### 4.6 Rooms

| Method | Path           | Query         | Returns                 |
| ------ | -------------- | ------------- | ----------------------- |
| GET    | `/rooms`       | `q`, `status` | `ListResult<Room>`      |
| GET    | `/rooms/:id`   | —             | `Room`                  |
| GET    | `/rooms/usage` | —             | `ListResult<RoomUsage>` |
| POST   | `/rooms`       | room fields   | `Room`                  |
| PATCH  | `/rooms/:id`   | partial       | `Room`                  |
| DELETE | `/rooms/:id`   | —             | `204`                   |

- `q` searches **name + usage**. The current screen filters client-side.
- Create/update body: `name`, `capacity`, `usage`, `status?`.
- `status` is `free`, `in-use` or `disabled`; disabled rooms are hidden from the
  appointment room picker.
- `GET /rooms/usage` returns `{ roomId, roomName, sessions, minutes, status }`
  per room, aggregated from linked appointments. The UI renders it as a
  horizontal bar chart.
- Room status is manual; appointments do not automatically flip it.

### 4.7 Appointments

| Method | Path                | Query                                                                                                                      | Returns                   |
| ------ | ------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| GET    | `/appointments`     | `q`, `status`, `period` = `today` \| `upcoming`, `patientId`, `specialistId`, `planId`, `sort` = `date-asc` \| `date-desc` | `ListResult<Appointment>` |
| GET    | `/appointments/:id` | —                                                                                                                          | `Appointment`             |
| POST   | `/appointments`     | appointment fields                                                                                                         | `Appointment`             |
| PATCH  | `/appointments/:id` | partial                                                                                                                    | `Appointment`             |
| DELETE | `/appointments/:id` | —                                                                                                                          | `204`                     |

- `q` searches **patientName + specialistName**.
- `period=today`: appointments on the clinic's current calendar day.
- `period=upcoming`: `startsAt >= now` (includes later today).
- Default sort is **newest first**; `sort=date-asc` flips it.
- Filters combine (all are AND).
- Create/update body: `patientId`, `specialistId`, `serviceId?`, `serviceTitle`,
  `startsAt`, `durationMin`, `roomId?`, `status?`, `paymentStatus?`, `amount`,
  `planId?`, `invoiceId?`, `invoiceNumber?`. The client also sends
  `patientName`, `specialistName`, `roomName`; ignore them and derive from IDs.
- The UI creates the plan first (when requested) and then submits the appointment
  with the returned `planId`.
- See [section 5.3](#53-today-and-upcoming) for the exact day-boundary rules.

### 4.8 Assessments

| Method | Path               | Query         | Returns                  |
| ------ | ------------------ | ------------- | ------------------------ |
| GET    | `/assessments`     | `q`, `status` | `ListResult<Assessment>` |
| GET    | `/assessments/:id` | —             | `Assessment`             |
| POST   | `/assessments`     | fields        | `Assessment`             |
| PATCH  | `/assessments/:id` | partial       | `Assessment`             |
| DELETE | `/assessments/:id` | —             | `204`                    |

- `q` searches **patientName + phone**.
- `status` uses `AppointmentStatus` values.
- Create body: `patientName`, `phone`, `specialistId`, `type`, `startsAt`,
  `amount`, `status?`, `paymentStatus?`.
- The client also sends `specialistName`; derive it.

### 4.9 Treatment plans

| Method | Path                   | Query                                      | Returns                     |
| ------ | ---------------------- | ------------------------------------------ | --------------------------- |
| GET    | `/treatment-plans`     | `q`, `status`, `patientId`, `specialistId` | `ListResult<TreatmentPlan>` |
| GET    | `/treatment-plans/:id` | —                                          | `TreatmentPlan`             |
| POST   | `/treatment-plans`     | fields                                     | `TreatmentPlan`             |
| PATCH  | `/treatment-plans/:id` | partial                                    | `TreatmentPlan`             |
| DELETE | `/treatment-plans/:id` | —                                          | `204`                       |

- `q` searches **title + patientName + specialistName**.
- Create/update body: `title`, `patientId`, `specialistId`, `status?`,
  `sessionsCount`, `startsAt`, `notes?`.
- The client also sends names; derive them.
- `completedSessions` must not be set from the create body; it starts at 0 and
  is managed server-side.

### 4.10 Finance

| Method | Path                 | Query                                                         | Returns                           |
| ------ | -------------------- | ------------------------------------------------------------- | --------------------------------- |
| GET    | `/invoices`          | `q`, `status`, `patientId`                                    | `ListResult<Invoice>`             |
| GET    | `/invoices/:id`      | —                                                             | `Invoice`                         |
| POST   | `/invoices`          | invoice fields + `appointmentIds`, `discount*`, `allocations` | `Invoice`                         |
| PATCH  | `/invoices/:id`      | same fields (partial)                                         | `Invoice`                         |
| DELETE | `/invoices/:id`      | —                                                             | `Invoice` (soft-cancelled)        |
| GET    | `/transactions`      | `direction`, `patientId`, `specialistId`, `q`                 | `ListResult<Transaction>`         |
| GET    | `/transactions/:id`  | —                                                             | `Transaction`                     |
| POST   | `/transactions`      | transaction fields + `allocations`                            | `Transaction`                     |
| GET    | `/settlements`       | `specialistId`, `status`, `q`                                 | `ListResult<Settlement>`          |
| GET    | `/settlements/:id`   | —                                                             | `Settlement`                      |
| POST   | `/settlements`       | `specialistId`, `period*`, `appointmentIds`, `allocations`    | `Settlement`                      |
| PATCH  | `/settlements/:id`   | `status` (`approved`/`cancelled`), `notes`                    | `Settlement`                      |
| DELETE | `/settlements/:id`   | —                                                             | `Settlement` (soft-cancelled)     |
| GET    | `/financial/audit`   | `documentType`, `documentId`                                  | `ListResult<FinancialAuditEntry>` |
| GET    | `/financial/summary` | `scope` = `patient` \| `specialist`, `id`                     | `FinancialSummary`                |
| GET    | `/financial/report`  | —                                                             | `FinancialReport`                 |

- `GET /invoices/:id` accepts **either the invoice `id` or its display `number`**.
- **Invoice** keeps `items: InvoiceLine[]` (one entry per completed appointment),
  `subtotal`, `discountType` (`fixed`/`percent`), `discountValue`, `discount`,
  `total`, `paid`, `status` (`unpaid`/`partial`/`paid`/`cancelled`), `dueDate`,
  `notes`, `createdBy` and `cancelledAt`. The client displays items grouped by
  `serviceTitle`; only done, uninvoiced appointments are selectable.
- Create/update invoice body: `patientId`, `issuedAt`, `dueDate?`,
  `appointmentIds[]`, `discountType`, `discountValue`, `notes?`, optional new
  `allocations: [{ transactionId, amount }]`, optional `removeAllocationIds[]`,
  and optional `contextPatientId` when opened from a patient profile. Removing a
  session releases it from the invoice but never deletes the appointment.
  Removing an allocation reverses only the allocation row; the transaction stays
  intact and its unallocated balance rises again. Cancelling is a soft status
  change and preserves all history.
- **Transaction** is a single model for both directions; `allocations[]` is the
  explicit link to invoices or settlements. Number, counterparty, method
  (`cash`/`pos`/`online`/`transfer`/`card`/`other`), `createdBy` and `notes` are
  returned. Transactions are immutable; editing an invoice/settlement never edits
  them.
- Create transaction body: `direction`, `patientId?`, `specialistId?`,
  `counterpartyName?`, `occurredAt`, `title`, `amount`, `method`, `notes?`,
  `createdBy?`, `contextPatientId?` / `contextSpecialistId?` (locked profile
  context), `allocations: [{ documentType: "invoice"|"settlement", documentId, amount }]`.
  Validation rejects wrong direction or party for a supplied context, allocation
  beyond the transaction's unallocated amount or the document's outstanding
  balance, and totals above the transaction amount.
- **Settlement** is the specialist's entitlement statement. `lines` snapshot each
  appointment's `serviceAmount`, `commissionPct` and `share`; totals are
  `totalRevenue`, `totalEntitlement`, `paid` (from outgoing allocations) and the
  outstanding balance. `POST /settlements` accepts `contextSpecialistId` when
  opened from a specialist profile. Status flow: `pending` → `approved` →
  `partial`/`paid`, with soft `cancelled`. Approval and cancellation are
  separate from creation. Payments are ordinary outgoing transactions allocated
  to the settlement.
- `GET /financial/audit` returns creation, edit, allocation, allocation
  reversal, approval and cancellation entries with actor and timestamp.
  Financial calculations live in `src/lib/finance/calculations.ts` and are shared
  by UI and mock.

**Financial workspace UX**

- The sidebar exposes one **اسناد مالی** entry (`/financial-docs`) with primary
  tabs for Transactions (incoming/outgoing secondary tabs), Invoices and
  Settlements. Each tab keeps its own table, search, status/date filters, sorting
  and pagination state while switching tabs. `/invoices` and `/settlements`
  render the same unified workspace with the relevant tab preselected.
- New invoice and settlement forms start with an empty document and an **افزودن
  جلسه** action. Eligible sessions are fetched lazily and selected through a
  searchable grouped-service modal; the document displays only chosen sessions
  with direct Remove actions.
- Document transaction sections start empty with **تخصیص تراکنش موجود** and
  **ایجاد تراکنش جدید**. Existing transactions open in a searchable picker that
  supports partial allocation amounts; no eligible transactions shows the empty
  state and the create-new action.
- Creation forms opened from a patient/specialist profile lock the person and
  direction (or commission context) with a visible badge/disabled control and
  send the context ID for backend validation. The central workspace keeps the
  person selection editable.
- Transaction form includes **تسویه کل مانده**, which fills the amount from the
  selected patient's open invoice balances (incoming) or specialist's open
  settlement balances (outgoing), while leaving the field editable.
- See [section 5.4](#54-financial-projections) and
  [section 5.5](#55-invoice-allocations-and-settlements) for the rules.

### 4.11 SMS and health

| Method | Path                   | Query | Body                                              | Returns                       |
| ------ | ---------------------- | ----- | ------------------------------------------------- | ----------------------------- |
| GET    | `/sms-messages`        | `q`   | —                                                 | `ListResult<SmsMessage>`      |
| POST   | `/sms-messages`        | —     | `{ recipient, text, recipientsCount }`            | `SmsMessage`                  |
| GET    | `/contact-groups`      | `q`   | —                                                 | `ListResult<ContactGroup>`    |
| POST   | `/contact-groups`      | —     | `{ name, patientIds }`                            | `ContactGroup`                |
| DELETE | `/contact-groups/:id`  | —     | —                                                 | `{ ok: true }`                |
| GET    | `/sms-automations`     | —     | —                                                 | `ListResult<SmsAutomation>`   |
| POST   | `/sms-automations`     | —     | `{ title, text, category, audience, recurrence }` | `SmsAutomation`               |
| PATCH  | `/sms-automations/:id` | —     | any of the above plus `enabled`                   | `SmsAutomation`               |
| DELETE | `/sms-automations/:id` | —     | —                                                 | `{ ok: true }`                |
| GET    | `/ping`                | —     | —                                                 | `{ ok: true, date?: string }` |

- `q` searches **recipient + text**.
- New messages should be created with `status = "queued"` and `sentAt = now`.
  A queue worker can later flip them to `sent`.
- `recipient` is a **display label**, not a patient ID. See
  [gaps](#8-known-gaps-and-decisions-needed) before implementing bulk sending.
- Contact groups are the audience building block. Seeded groups are `system`
  and cannot be deleted; custom groups are created from the page-level modal.
  `GET /contact-groups` should include each group's `members` (id, name, phone)
  so the composer can expand a group into recipient chips without N extra calls.
- Automated SMS (`SmsAutomation`) covers both event-driven system flows
  (`system: true`, e.g. appointment reminders) and user-created recurring
  schedules. `recurrence` is `{ unit: daily | weekly | monthly, weekday?, monthDay?, time }`
  with `time` as `HH:MM`; `scheduleLabel` is the server-rendered Persian label.
- System automations may only be patched with `{ enabled }` — the backend must
  reject content/recurrence edits and deletes with `403`.
- `/ping` should be public and is useful for connectivity checks.

### 4.12 Auth (proposed, not yet wired)

`src/lib/auth/api.ts` is the only auth boundary. Today it is local-only:
`signIn` accepts any non-empty phone/secret and returns a fixed user, while
`createSession` validates the clinic/role pair. The frontend flow is:

1. `/login` — phone + password **or** one-time code → `signIn` → `AuthUser`
   (`id`, `name`, `phone`).
2. `/choose-role` — pick a clinic and a role → `createSession` → `Session`
   (`user`, `clinic`, `role`).
3. Session is persisted in `localStorage` under `aramis.session.v2`; the
   pre-session user is in `sessionStorage` under `aramis.pending.v2`.

Proposed endpoints (already listed in `docs/BACKEND.md`):

| Method | Path            | Body                                           | Returns                         |
| ------ | --------------- | ---------------------------------------------- | ------------------------------- |
| POST   | `/auth/login`   | `{ phone, secret, mode: "password" \| "otp" }` | `{ user, token, refreshToken }` |
| POST   | `/auth/otp`     | `{ phone }`                                    | `204`                           |
| GET    | `/auth/me`      | —                                              | `AuthUser`                      |
| GET    | `/clinics`      | —                                              | `Clinic[]`                      |
| POST   | `/auth/session` | `{ clinicId, role }`                           | `Session`                       |
| POST   | `/auth/logout`  | —                                              | `204`                           |

Shapes:

```json
// AuthUser
{ "id": "u1", "name": "دکتر علی محرابی", "phone": "09121234567" }

// Clinic
{ "id": "c1", "name": "کلینیک آویسا" }

// Session
{
  "user": { "id": "u1", "name": "دکتر علی محرابی", "phone": "09121234567" },
  "clinic": { "id": "c1", "name": "کلینیک آویسا" },
  "role": "clinic-admin"
}

// Doctor session also carries the specialist profile id
{ "role": "specialist", "specialistId": "s1", "...": "user/clinic" }

// Patient session carries the patient file id
{ "role": "patient", "patientId": "p1", "...": "user/clinic" }
```

The UI currently has no "send OTP" button; `/auth/otp` is future-facing. The
profile menu can switch between every role (`clinic-admin`, `specialist`,
`patient`, `reception`, `finance`) **locally** without a server call
(`switchRole` in `SessionProvider`). If the backend must authorize roles per
clinic, either:

- keep a server-side "active clinic/role" on the token/session, updated by
  `POST /auth/session` and a new role-switch endpoint, or
- issue a new token scoped to `{ clinicId, role }` on session selection and
  store it in the frontend transport (requires a small frontend change).

`GET /clinics` currently only needs `Clinic[]`; adding an optional `roles` array
per clinic would let the UI hide roles the user cannot use, but that is a
contract extension.

---

## 5. Derived data and business rules

### 5.1 Dashboard summary

`GET /dashboard/summary` returns a presentation-ready `DashboardSummary`:

```ts
interface DashboardSummary {
  generatedAt: string;
  kpis: Kpi[];
  appointmentTrend: TrendBlock;
  revenueTrend: TrendBlock;
  appointmentStatus: SegmentBlock;
  paymentStatus: SegmentBlock;
  specialistPerformance: SpecialistPerformance;
  newPatientRate: SegmentBlock;
  todayAppointments: Appointment[];
  recentPatients: Patient[];
}
```

Shared shapes:

```ts
interface Kpi {
  id: string; // stable key
  label: string; // Persian label, rendered as-is
  value: number; // raw value (Toman for money-compact)
  format: "number" | "money-compact" | "percent";
  deltaPct: number | null; // e.g. 9.4 means +9.4%
  note: string; // Persian helper text, rendered as-is
  tone: "brand" | "success" | "warning" | "violet" | "danger";
  icon: string; // must be a valid icon name (see below)
  sparkline: number[]; // 0 or 2+ points; UI hides it when length < 2
}

interface ChartSeries {
  id: string;
  label: string; // Persian, e.g. "همین سال"
  data: number[];
  color?: string; // CSS color, e.g. "var(--chart-1)"
}

interface TrendBlock {
  labels: string[]; // 12 Jalali month names
  current: ChartSeries;
  previous: ChartSeries;
}

interface SegmentBlock {
  total: number;
  centerLabel: string;
  segments: { id: string; label: string; value: number; color: string }[];
}
```

**KPI semantics** (the mock contains placeholder numbers for some of these; do
not copy them literally):

| KPI id           | Label                 | Recommended value                                       | Unit / format           |
| ---------------- | --------------------- | ------------------------------------------------------- | ----------------------- |
| `patients-today` | مراجعان امروز         | Distinct patients with an appointment today             | count / `number`        |
| `canceled-today` | نوبت‌های لغو شده امروز | Appointments today with `status = canceled`             | count / `number`        |
| `payments-today` | پرداخت‌های امروز       | Sum of `in` transactions today                          | Toman / `money-compact` |
| `outstanding`    | مطالبات معوق          | Sum of `invoice.total - invoice.paid` over all invoices | Toman / `money-compact` |

`note` should look like `"نسبت به دیروز"` or `"۷ فاکتور پرداخت نشده"`.
`deltaPct` can be `null` if no comparison window exists. `sparkline` can be a
daily series for the last 12 days or an empty array.

**Trend blocks:**

- `labels`: the 12 Persian month names (`فروردین` … `اسفند`).
- `appointmentTrend`: appointment counts per Jalali month, current year vs
  previous year.
- `revenueTrend`: incoming transaction totals per month, **in millions of
  Toman** (plain numbers, integer if possible), current year vs previous year.
  The UI appends `"میلیون تومان"`.

**Segments — pay attention to units:**

- `appointmentStatus` (today): values are **percentages**, e.g.
  `done = 83`, `pending = 17`, summing to 100. The UI's center label renders
  `segments[0].value` as a percent.
- `newPatientRate` (last 30 days): values are **percentages**, e.g.
  `returning = 66`, `new = 34`.
- `paymentStatus` (last 30 days): values are **counts**, e.g.
  `paid = 780`, `overdue = 180`, `pending = 260`, `canceled = 74`; `total`
  is the sum and is rendered as a number.
- `centerLabel` is Persian text shown in the donut center.
- `color` must be a valid CSS color. Use the chart palette variables:
  `var(--chart-1)`, `var(--chart-2)`, `var(--chart-3)`, `var(--chart-4)`,
  `var(--chart-5)`, `var(--chart-muted)`.

**Specialist performance:** top specialists (up to 10) with session counts for
the current month vs the previous month. `names[i]` corresponds to
`current.data[i]` and `previous.data[i]`.

**Tables:**

- `todayAppointments`: today's appointments, sorted by `startsAt` ascending.
- `recentPatients`: latest 5 patients by `createdAt` descending.

**KPI icons:** the frontend renders `kpi.icon` directly from its icon set and
will throw on an unknown name. Safe values used by dashboards:
`users`, `calendar`, `wallet`, `file`, `chart`, `info`. The full valid icon set
is defined in `src/components/icons.tsx` (e.g. `grid`, `door`, `clipboard`,
`user`, `steth`, `idcard`, `message`, `sliders`, `bell`, `shield`, `receipt`,
`creditCard`, `trendUp`, `trendDown`, `clock`, `phone`, `building`).

### 5.2 List search, filter and sort rules

| Resource        | `q` searches                       | `status` filter               | Extra filters                                   | Sort                              |
| --------------- | ---------------------------------- | ----------------------------- | ----------------------------------------------- | --------------------------------- |
| Patients        | name, phone                        | —                             | —                                               | name asc/desc (Persian)           |
| Specialists     | name, specialty                    | `active`/`inactive`           | —                                               | stable (UI does not depend on it) |
| Staff           | name, jobTitle                     | `active`/`inactive`           | —                                               | stable                            |
| Admins          | name, phone                        | `active`/`inactive`           | —                                               | stable                            |
| Rooms           | name, usage                        | `free`/`in-use`               | —                                               | stable                            |
| Appointments    | patientName, specialistName        | `scheduled`/`done`/`canceled` | `period`, `patientId`, `specialistId`, `planId` | start date asc/desc               |
| Assessments     | patientName, phone                 | appointment statuses          | —                                               | stable                            |
| Treatment plans | title, patientName, specialistName | plan statuses                 | `patientId`, `specialistId`                     | stable                            |
| SMS messages    | recipient, text                    | —                             | —                                               | newest first recommended          |
| Transactions    | —                                  | —                             | `direction`, `patientId`                        | occurredAt descending             |

Search is substring-based (`LIKE '%q%'`), not prefix-only. For Persian names,
sorting is done with `localeCompare(..., "fa")` in the mock. A database collation
may not match that exactly; use a Persian-aware collation where available and
accept minor ordering differences, or verify against the demo dataset.

### 5.3 Today and upcoming

All "today" logic must use the **clinic's local calendar day**, i.e. the
`Asia/Tehran` timezone (Iran no longer observes daylight saving, fixed +03:30):

- `period=today`: `startsAt` within `[startOfDay, startOfNextDay)` in Tehran.
- `period=upcoming`: `startsAt >= now`.
- Dashboard "today" KPIs, today's revenue and `todayAppointments` use the same
  boundary.

The date picker sends naive local timestamps like `2026-11-21T10:30:00`
(no offset). Laravel should interpret them in the app timezone and store UTC;
return timestamps with an explicit offset or `Z`. The browser parses either form
correctly and displays Tehran time.

### 5.4 Financial projections

#### `GET /financial/report`

```ts
interface FinancialReport {
  kpis: Kpi[];
  monthlyRevenue: TrendBlock;
  bySpecialist: {
    specialistId: string;
    name: string;
    sessions: number;
    revenue: number; // Toman
    clinicShare: number; // Toman
  }[];
}
```

Recommended KPI definitions:

| KPI id       | Label              | Value                                                     | Format          |
| ------------ | ------------------ | --------------------------------------------------------- | --------------- |
| `income`     | درآمد ثبت‌شده       | Sum of `in` transaction amounts                           | `money-compact` |
| `expenses`   | هزینه‌ها            | Sum of `out` transaction amounts                          | `money-compact` |
| `receivable` | مطالبات از مراجعان | Sum of non-cancelled invoice `total - paid`               | `money-compact` |
| `payable`    | بدهی به متخصصان    | Sum of non-cancelled settlement `totalEntitlement - paid` | `money-compact` |

- `monthlyRevenue`: 12 Jalali months, values in **millions of Toman**.
- `bySpecialist`: grouped from settlements; `revenue` is sum of settlement
  `totalRevenue`, `clinicShare = revenue - totalEntitlement`, and `sessions` is
  the number of settlement lines. The mock no longer multiplies `sessionsCount`
  by a flat rate.

#### `GET /financial/summary?scope=patient|specialist&id=...`

```ts
interface FinancialSummary {
  kpis: Kpi[];
  invoices: Invoice[];
  transactions: Transaction[];
  settlements?: Settlement[];
}
```

For `scope=patient`:

- `invoices`: all invoices of the patient, newest first.
- `transactions`: all transactions of the patient, newest first.
- KPIs: `sessions` (sum of `invoice.items.length`), `total` (sum of invoice
  totals), `paid` (sum of invoice paid), `owed` (`total - paid`).

For `scope=specialist`:

- `settlements`: the specialist's settlements.
- `transactions`: outgoing transactions with `specialistId`.
- KPIs: `sessions` (settlement lines), `total` (sum of specialist entitlement),
  `paid` (sum of settlement payments), `owed` (`total - paid`).

### 5.5 Invoice, allocations and settlements

**Invoice calculations**

- `subtotal = Σ selected session amounts`
- `discount = fixed value | percentage of subtotal` (never a negative payment)
- `total = subtotal - discount`
- `paid = Σ transaction allocations where documentType = invoice`
- `balance = total - paid`
- `status`: `cancelled` if cancelled; else `paid` when `paid >= total`, `partial`
  when `paid > 0`, otherwise `unpaid`.

**Integrity rules**

- A transaction is an actual money movement. Allocations are explicit rows with
  `{ documentType, documentId, amount }`; editing an invoice or settlement never
  changes transaction amounts.
- A transaction's `Σ allocations <= amount`; an invoice's
  `Σ invoice allocations <= total`; a settlement's
  `Σ settlement allocations <= totalEntitlement`.
- Removing a session from an invoice/settlement releases the link only; the
  appointment record is preserved.
- Only completed appointments can be invoiced or settled. `invoiceable` filters
  `status = done` and no `invoiceId`; `settleable` filters `status = done` and
  no `settlementId`.
- Cancellation is soft: status, `cancelledAt` and audit history remain.
- Settlement lines snapshot `commissionPct = 100 - specialist.clinicSharePct`
  and the calculated share, so later commission changes never rewrite finalized
  settlements.
- Creation/allocation writes must be transactional in a real backend. The mock
  validates allocations before applying mutations.
- All financial calculations live in `src/lib/finance/calculations.ts`; the UI
  and mock both import them.

### 5.6 Treatment plan progress

- On create, `completedSessions` starts at 0.
- Recommended: derive it from appointments where `planId = plan.id` and
  `status = done`, or increment it when a linked appointment is marked done.
- The UI clamps nothing; returning `completedSessions > sessionsCount` would
  render a progress bar over 100%.

### 5.7 SMS

- New message: store the display `recipient`, the text, `recipientsCount`
  (server should recompute rather than trust the client), `sentAt = now`, and
  `status = "queued"`.
- Bulk recipients in the UI are contact-group labels, or a single patient label
  `"Name · Phone"`, or `"First و N نفر دیگر"` for mixed selections. There is no
  recipient ID array in the request yet; a production backend should accept
  `patientIds: string[]` / `phoneNumbers: string[]` instead of a display label.
- Message variables (`[نام مخاطب]`, `[تاریخ نوبت]`, …) are resolved **client side**
  before sending; the outgoing `text` contains no tokens. Automated SMS keeps
  tokens and resolves them per recipient at send time.
- Group membership is stored as `patientIds`; a backend should also allow raw
  phone numbers for contacts that are not registered patients.
- Recurring schedules use the Persian week (Saturday = `0`) for `weekday`, and
  `monthDay` is 1–31. Compute the next run server-side and persist it so missed
  runs can be replayed.

### 5.8 Notifications

- List unread and read notifications together; the UI computes the unread count.
- `PATCH /notifications/:id/read` sets `readAt` to now and returns the item.
- `href` holds an internal frontend route (e.g. `/appointments`,
  `/financial-docs`, `/assessments`). Validate it against an allow-list if the
  frontend later navigates from it.
- Real-time delivery is not implemented; polling by the query cache is the
  current behavior.

---

## 6. Roles, clinics and access control

### 6.1 Role matrix

Navigation and route access come from one RBAC source:
`src/lib/navigation.ts` (menus) and `src/lib/rbac.ts` (capabilities, route
prefixes and role homes). The shell renders a 403 card for forbidden routes.
Enforce the same matrix server-side:

| Module / resource           | clinic-admin | specialist | patient | reception | finance |
| --------------------------- | :----------: | :--------: | :-----: | :-------: | :-----: |
| Role dashboard              |      ✓       |     ✓      |    ✓    |     ✓     |    ✓    |
| Doctor panel (own data)     |              |     ✓      |         |           |         |
| Patient portal (own data)   |              |            |    ✓    |           |         |
| Appointments (clinic-wide)  |      ✓       |            |         |     ✓     |         |
| Rooms                       |      ✓       |            |         |     ✓     |         |
| Assessments (clinic-wide)   |      ✓       |            |         |           |         |
| Treatment plans (clinic)    |      ✓       |            |         |           |         |
| Patients (clinic-wide)      |      ✓       |            |         |     ✓     |    ✓    |
| Specialists                 |      ✓       |            |         |     ✓     |         |
| Staff                       |      ✓       |            |         |           |         |
| Admins                      |      ✓       |            |         |           |         |
| Financial documents/reports |      ✓       |            |         |           |    ✓    |
| Invoices + allocations      |      ✓       |            |         |           |    ✓    |
| Specialist settlements      |      ✓       |            |         |           |    ✓    |
| Own earnings/settlements    |              |     ✓      |         |           |         |
| SMS                         |      ✓       |            |         |     ✓     |         |
| Settings                    |      ✓       |     ✓      |    ✓    |     ✓     |    ✓    |

The finance role is the **Accountant** panel; the manager (`clinic-admin`) keeps
the same financial pages plus all clinic-wide operations. The receptionist can
view patient balances and record incoming payments from the patient financial
tab but cannot open clinic-wide invoices, settlements or reports. Doctors see
only their own settlements/earnings under `/doctor/finance`.

The doctor panel requests only the signed-in doctor's appointments, patients,
plans and assessments (`specialistId` query param). The patient portal requests
only the signed-in patient's rows (`patientId`). The backend must derive those
IDs from the token and reject client-supplied IDs that do not belong to the
caller; UI filtering alone is not authorization.

`src/lib/rbac.ts` exposes `can(role, capability)` for UI affordances and
`canAccessPath(role, path)` for route guards. `AdminShell` uses the latter to
show an access-denied card instead of rendering a forbidden screen.

### 6.2 Clinic scoping

The auth flow selects a clinic, and `Session.clinic` is displayed throughout the
UI. The mock dataset is single-clinic, but the backend should:

- Attach every tenant row (`patients`, `specialists`, `staff`, `admins`, `rooms`,
  `services`, `appointments`, `assessments`, `treatment_plans`, `invoices`,
  `transactions`, `sms_messages`, `notifications`) to a `clinic_id`.
- Derive the active clinic from the authenticated token/session, never from a
  request body.
- Apply a global clinic scope to all queries and route-model binding.
- Make cross-clinic IDs return `404`, not `403`, to avoid leaking existence.

### 6.3 Auth identity vs staff records

`AuthUser` is separate from `/admins`, `/staff` and `/specialists`. In the demo,
the fixed signed-in user "دکتر علی محرابی" matches the first admin row. It is
recommended to link real users to their staff/admin/specialist profiles with a
nullable `user_id`, and to resolve the active profile from the session. This is
not required by the wire contract but avoids duplicate identity data.

---

## 7. Laravel implementation blueprint

This section is a recommendation, not a contract. Any schema that produces the
JSON above is valid.

### 7.1 Project setup

```bash
composer create-project laravel/laravel aramis-api
php artisan install:api          # Laravel 11/12: adds Sanctum + routes/api.php
```

Configuration:

- `APP_TIMEZONE=Asia/Tehran` in `.env` (and `config/app.php`).
- `config/cors.php`: allow the frontend origin, `Authorization` header, and the
  methods used here.
- Database: MySQL 8+ / MariaDB 10.6+ / PostgreSQL 15+, `utf8mb4`.
- Money columns: unsigned big integers (Toman). No decimals.
- IDs: big integers is fine; cast them to strings in JSON resources, or use
  ULIDs/UUIDs.

### 7.2 Suggested tables

| Table                     | Key columns                                                                                                                                                                                                                                                                                                                        |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `clinics`                 | `id`, `name`, timestamps                                                                                                                                                                                                                                                                                                           |
| `users`                   | `id`, `name`, `phone` unique, `password` nullable, timestamps                                                                                                                                                                                                                                                                      |
| `clinic_user`             | `clinic_id`, `user_id`, `role` enum; unique (`clinic_id`, `user_id`, `role`)                                                                                                                                                                                                                                                       |
| `patients`                | `clinic_id`, `name`, `phone`, `birth_date` nullable, `gender` enum, `address`, `job`, timestamps                                                                                                                                                                                                                                   |
| `specialists`             | `clinic_id`, `user_id` nullable, `name`, `specialty`, `phone`, `license_no`, `clinic_share_pct`, `status`, timestamps                                                                                                                                                                                                              |
| `staff`                   | `clinic_id`, `user_id` nullable, `name`, `job_title`, `phone`, `access_level` enum, `status`, `joined_at` nullable, timestamps                                                                                                                                                                                                     |
| `clinic_admins`           | `clinic_id`, `user_id` nullable, `name`, `phone`, `role` enum (`clinic-admin`/`finance`), `status`, timestamps                                                                                                                                                                                                                     |
| `rooms`                   | `clinic_id`, `name`, `capacity`, `usage`, `status` enum, timestamps                                                                                                                                                                                                                                                                |
| `services`                | `specialist_id`, `title`, `duration_min`, `price`, `status` enum, timestamps                                                                                                                                                                                                                                                       |
| `treatment_plans`         | `clinic_id`, `title`, `patient_id`, `specialist_id`, `status` enum, `sessions_count`, `starts_at`, `notes`, timestamps                                                                                                                                                                                                             |
| `appointments`            | `clinic_id`, `patient_id`, `specialist_id`, `service_title`, `starts_at`, `duration_min`, `room_id` nullable, `plan_id` nullable, `status` enum, `payment_status` enum, `amount`, timestamps                                                                                                                                       |
| `assessments`             | `clinic_id`, `patient_id` nullable (recommended), `patient_name`, `phone`, `specialist_id`, `type`, `starts_at`, `status` enum, `payment_status` enum, `amount`, timestamps                                                                                                                                                        |
| `invoices`                | `clinic_id`, `number`, `patient_id`, `issued_at`, `due_date` nullable, `subtotal`, `discount_type` enum, `discount_value`, `discount`, `total`, `paid` (derived/cached), `status` enum incl. `cancelled`, `notes`, `created_by`, `cancelled_at` nullable, timestamps; unique (`clinic_id`, `number`)                               |
| `invoice_items`           | `invoice_id`, `appointment_id`, `service_title`, `specialist_id`, `specialist_name`, `starts_at`, `amount`; unique (`invoice_id`, `appointment_id`) and appointment cannot be in two active invoices                                                                                                                               |
| `transactions`            | `clinic_id`, `number`, `direction` enum (`in`/`out`), `patient_id` nullable, `specialist_id` nullable, `counterparty_name`, `occurred_at`, `title`, `amount`, `method` enum (`cash`,`pos`,`online`,`transfer`,`card`,`other`), `notes`, `created_by`, timestamps                                                                   |
| `transaction_allocations` | `transaction_id`, `document_type` enum (`invoice`/`settlement`), `document_id`, `amount`, timestamps; `Σ amount` per transaction <= transaction amount, per document <= document outstanding                                                                                                                                       |
| `settlements`             | `clinic_id`, `number`, `specialist_id`, `period_start`, `period_end`, `total_revenue`, `total_entitlement`, `paid` (derived/cached), `status` enum (`draft`,`pending`,`approved`,`partial`,`paid`,`cancelled`), `notes`, `created_by`, `approved_at` nullable, `cancelled_at` nullable, timestamps; unique (`clinic_id`, `number`) |
| `settlement_items`        | `settlement_id`, `appointment_id`, `patient_id`, `patient_name`, `service_title`, `starts_at`, `service_amount`, `commission_pct`, `share`; snapshots prevent commission changes from rewriting history                                                                                                                            |
| `financial_audits`        | `document_type` enum (`invoice`,`settlement`,`transaction`), `document_id`, `document_number`, `action`, `description`, `actor`, `created_at`                                                                                                                                                                                      |
| `sms_messages`            | `clinic_id`, `recipient`, `text`, `sent_at`, `recipients_count`, `status` enum, timestamps                                                                                                                                                                                                                                         |
| `contact_groups`          | `clinic_id`, `name`, `is_system` bool, timestamps; pivot `contact_group_patient` (`group_id`, `patient_id`)                                                                                                                                                                                                                        |
| `sms_automations`         | `clinic_id`, `title`, `text`, `category` enum, `audience`, `schedule_label`, `recurrence` json nullable (`unit`, `weekday`, `month_day`, `time`), `enabled` bool, `is_system` bool, timestamps                                                                                                                                     |
| `notifications`           | `clinic_id`, `user_id` nullable, `title`, `description`, `read_at` nullable, `href` nullable, timestamps                                                                                                                                                                                                                           |

Notes:

- Do **not** store `patientName`, `specialistName`, `roomName` on appointments or
  plans; produce them from relations in API Resources.
- `specialists.sessions_count` and `treatment_plans.completed_sessions` should
  ideally be derived. If you keep cached counters, update them transactionally
  and provide a rebuild command.
- Use `transaction_allocations` for invoice/settlement links; do **not** store
  `invoice_id` on transactions (a transaction can cover multiple documents). The
  legacy `invoiceNumber` field is only kept as a display hint.
- Add indexes for `clinic_id`, `status`, `starts_at`, `occurred_at`,
  `patient_id`, `specialist_id`, `plan_id`, and search columns.
- No unique constraint on patient/staff/admin phone numbers: the demo data
  contains duplicates on purpose.

### 7.3 Models and relations (sketch)

```
Clinic
  hasMany users (belongsToMany), patients, specialists, staff,
          clinicAdmins, rooms, appointments, assessments, plans,
          invoices, transactions, smsMessages, notifications

Specialist
  belongsTo clinic, user?
  hasMany services, appointments, assessments, plans

Patient
  belongsTo clinic
  hasMany appointments, plans, invoices, transactions, assessments?

TreatmentPlan
  belongsTo patient, specialist
  hasMany appointments (plan_id)

Invoice
  belongsTo patient
  hasMany transactions (invoice_id)

Transaction
  belongsTo patient?, specialist?, invoice?
```

### 7.4 API Resources and casing

Disable wrapping once:

```php
// app/Providers/AppServiceProvider.php
use Illuminate\Http\Resources\Json\JsonResource;

public function boot(): void
{
    JsonResource::withoutWrapping();
}
```

Example resource:

```php
class AppointmentResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id' => (string) $this->id,
            'patientId' => (string) $this->patient_id,
            'patientName' => $this->patient->name,
            'specialistId' => (string) $this->specialist_id,
            'specialistName' => $this->specialist->name,
            'serviceTitle' => $this->service_title,
            'startsAt' => $this->starts_at->toIso8601String(),
            'durationMin' => $this->duration_min,
            'roomId' => $this->room_id ? (string) $this->room_id : null,
            'roomName' => $this->room?->name,
            'status' => $this->status,
            'paymentStatus' => $this->payment_status,
            'amount' => $this->amount,
            'planId' => $this->plan_id ? (string) $this->plan_id : null,
            'createdAt' => $this->created_at->toIso8601String(),
        ];
    }
}
```

List controller pattern:

```php
return response()->json([
    'items' => PatientResource::collection($query->get()),
    'total' => $query->count(),
]);
```

Delete pattern:

```php
return response()->noContent();
```

### 7.5 Route skeleton

```php
// routes/api.php
use Illuminate\Support\Facades\Route;

Route::get('/ping', fn () => ['ok' => true]);

Route::post('/auth/login', [AuthController::class, 'login']);
Route::post('/auth/otp', [AuthController::class, 'sendOtp']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::get('/clinics', [ClinicController::class, 'index']);
    Route::post('/auth/session', [AuthController::class, 'session']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    Route::get('/dashboard/summary', DashboardController::class);

    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::patch('/notifications/{notification}/read', [NotificationController::class, 'read']);

    Route::apiResource('patients', PatientController::class);

    Route::apiResource('specialists', SpecialistController::class);
    Route::get('/specialists/{specialist}/services', [ServiceController::class, 'index']);
    Route::post('/specialists/{specialist}/services', [ServiceController::class, 'store']);
    Route::patch('/services/{service}', [ServiceController::class, 'update']);
    Route::delete('/services/{service}', [ServiceController::class, 'destroy']);

    Route::apiResource('staff', StaffController::class);
    Route::apiResource('admins', AdminController::class);
    Route::apiResource('rooms', RoomController::class);
    Route::apiResource('appointments', AppointmentController::class);
    Route::apiResource('assessments', AssessmentController::class);
    Route::apiResource('treatment-plans', TreatmentPlanController::class);

    Route::apiResource('invoices', InvoiceController::class);

    Route::get('/transactions', [TransactionController::class, 'index']);
    Route::get('/transactions/{transaction}', [TransactionController::class, 'show']);
    Route::post('/transactions', [TransactionController::class, 'store']);

    Route::get('/financial/summary', FinancialController::class . '@summary');
    Route::get('/financial/report', FinancialController::class . '@report');

    Route::get('/sms-messages', [SmsController::class, 'index']);
    Route::post('/sms-messages', [SmsController::class, 'store']);
});
```

If you use `/invoices/{invoice}` route-model binding and want numeric invoice
numbers to work, resolve `id` first and fall back to `number` in the controller.

### 7.6 Validation rules (recommended)

| Resource    | Rules                                                                                                                                                                                                                                               |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Patient     | `name` required string max 255; `phone` required string max 20; `birthDate` nullable date; `gender` in `female,male`; `address`/`job` nullable string                                                                                               |
| Specialist  | `name`/`specialty`/`phone` required; `licenseNo` nullable string; `clinicSharePct` integer 0–100; `status` in `active,inactive`                                                                                                                     |
| Service     | `title` required; `durationMin` integer min 1; `price` integer min 0; `status` in `active,inactive`                                                                                                                                                 |
| Staff       | `name`/`jobTitle`/`phone` required; `accessLevel` in the four roles; `status` in `active,inactive`; `joinedAt` nullable date                                                                                                                        |
| Admin       | `name`/`phone` required; `role` in `clinic-admin,finance`; `status` in `active,inactive`                                                                                                                                                            |
| Room        | `name` required; `capacity` integer min 1; `usage` required; `status` in `free,in-use`                                                                                                                                                              |
| Appointment | `patientId` required exists in clinic; `specialistId` required exists; `serviceTitle` required; `startsAt` required date; `durationMin` integer min 1; `roomId` nullable exists; `planId` nullable exists; statuses in enum; `amount` integer min 1 |
| Assessment  | `patientName`/`phone`/`specialistId`/`type`/`startsAt` required; `amount` integer min 1; statuses in enum                                                                                                                                           |
| Plan        | `title`/`patientId`/`specialistId`/`startsAt` required; `sessionsCount` integer min 1; `status` in plan statuses; `notes` nullable string                                                                                                           |
| Transaction | `title` required; `amount` integer min 1; `method` in `cash,pos,online`; `direction` in `in,out`; `occurredAt` required date; `patientId` nullable exists                                                                                           |
| SMS         | `recipient`/`text` required; `recipientsCount` integer min 1                                                                                                                                                                                        |

Use `sometimes` for PATCH validation and whitelist fields via
`$request->validated()`. Never mass-assign `id`, `createdAt`, or status fields
that are server-controlled (`completedSessions`, `sessionsCount`).

### 7.7 Persian digits and phones

The UI converts amounts and numeric inputs to Latin digits before sending, but
**phone numbers are sent as typed** and may contain Persian or Arabic-Indic
digits (`۰۹۱۲…`, `٠٩١٢…`). Normalize on input:

```php
$phone = strtr($phone, [
    '۰'=>'0','۱'=>'1','۲'=>'2','۳'=>'3','۴'=>'4',
    '۵'=>'5','۶'=>'6','۷'=>'7','۸'=>'8','۹'=>'9',
    '٠'=>'0','١'=>'1','٢'=>'2','٣'=>'3','٤'=>'4',
    '٥'=>'5','٦'=>'6','٧'=>'7','٨'=>'8','٩'=>'9',
]);
```

Apply the same normalization to `q` before searching phone columns. Decide
whether to store phones canonically as Latin digits (`0912…`) or with
`+98`; the UI displays the stored value as-is.

### 7.8 Seeding

`src/lib/api/mock/db.ts` contains a realistic Persian dataset (9 patients,
5 specialists, 4 staff, 3 admins, 5 rooms, 8 services, 12 appointments,
6 assessments, 8 plans, 6 invoices, 8 transactions, 3 SMS, 4 notifications).
Port it into seeders to get a demo-identical UI. Two warnings:

- The file also contains **presentation projections with placeholder numbers**
  (dashboard KPIs, trend series, financial report). Do not seed those literally;
  compute them from the seeded rows.
- Seed dates are relative to "today" in the mock (`-240` days, today, tomorrow,
  etc.). Convert them to fixed or relative dates in your seeder so the "today"
  screens have data.

### 7.9 Testing

Feature tests worth writing first:

1. Response shape: list endpoints return `items` + `total`; single endpoints are
   unwrapped; keys are camelCase.
2. Filters and sorts for patients and appointments, including `period=today`
   around midnight in Tehran.
3. PATCH returns the full updated entity and cannot change `id`/`createdAt`.
4. Deletes return 204 and later reads return 404.
5. Invoice/transaction consistency (`paid`, `status`) and the summary projection.
6. Clinic isolation: an ID from another clinic returns 404.
7. Role authorization for the matrix in section 6.1.
8. Persian digit normalization and substring search.
9. Dashboard/report endpoints return every required key with correct units
   (percent vs count vs Toman vs millions).

---

## 8. Known gaps and decisions needed

These are places where the frontend contract is incomplete, inconsistent, or
demo-only. Agree on each with the frontend/product owner before coding.

1. **Auth is not wired into the API client.** The transport sends no token and
   has no refresh logic. Decide token storage, header attachment, refresh, and
   401 behavior. The current generic error message also hides server messages.
2. **Financial writes need real DB transactions.** The mock validates allocations
   before writing, but a production backend must wrap invoice/settlement creation
   and transaction allocations in a database transaction, lock the affected
   documents, and derive actor/role from the session token.
3. **Assessments have no patient FK.** They store `patientName` + `phone` only,
   so the same person can exist twice. Consider an optional `patient_id` linked
   by phone, while keeping the name/phone fields for the response.
4. **Demo historical sessions and report trend.** Seeded invoices/settlements
   attach synthetic completed appointments so grouping and allocation demos have
   real IDs; a production migration should link historical lines to real
   appointments. The monthly report chart is still a visual demo series while
   KPIs and per-specialist totals are calculated from records.
5. **SMS sends carry a display label, not IDs.** The `POST /sms-messages` body is
   `{ recipient, text, recipientsCount }`, where `recipient` is a group name or a
   `"Name · Phone"` / `"First و N نفر دیگر"` label and the count is computed on
   the client. Contact groups (including custom ones) and recurring automations
   are stored, but the send call must be extended with
   `patientIds` / `phoneNumbers` (or `contactGroupId`) so the backend can resolve
   the audience and recompute the count.
6. **Plan progress and specialist session counts are stored in the mock.**
   Decide whether to derive them from appointments (`status = done`) or keep
   counters updated transactionally.
7. **Staff permission checkboxes are local-only.** The account tab lets users
   toggle permissions and shows a success toast without an API call. Add a
   permissions model/endpoint only if this must persist.
8. **Settings are local-only.** Password change, verification code, backups and
   notification preferences render toasts only. No endpoints exist.
9. **Notifications are static.** `href` is stored but not used for navigation;
   no real-time or push mechanism exists. Decide polling vs websockets later.
10. **Room occupancy is manual.** `free` / `in-use` / `disabled` is independent
    of appointments; the usage chart is derived. Decide whether booking an
    appointment should flip the room state.
11. **Deletes are hard deletes** and cascade behavior is undefined (e.g. deleting
    a patient with invoices/appointments). Prefer soft deletes or explicit
    restrict/cascade rules; the UI treats deletes as irreversible.
12. **Create defaults in the mock are forgiving** (unknown patient falls back to
    the first patient, invalid IDs default to `s1`, etc.). Do not reproduce
    that; validate and return `422`.
13. **Some create payload fields are ignored by the mock** (`staff.joinedAt`,
    `admin.status`, `room.status`). The UI sends them; the real backend should
    honor them.
14. **`GET /invoices/:id` accepts ID or number** in the mock. Confirm whether
    the production API should support both.
15. **Lists still return everything by default.** Table screens fetch full
    result sets; API-backed selectors (patients, specialists, services, rooms,
    plans, invoices, groups) request `limit=100` with debounced `q` search. A
    production API should paginate all collections before large clinics use it.
16. **Timezones.** The picker sends naive local timestamps without an offset.
    The backend must treat them as `Asia/Tehran`. If the browser, server, and
    database disagree, appointment times will shift.
17. **Role availability per user/clinic is not modeled in auth.** `GET /clinics`
    returns only IDs and names, while `/choose-role` offers all four roles.
    Decide whether to return allowed roles per clinic or let `POST
    /auth/session` reject unauthorized pairs.
18. **Dashboard values are partly placeholders.** Labels, units and segment
    semantics are fixed by the UI; the underlying numbers must be defined as in
    section 5.1.

---

## 9. Backend migration checklist

1. Stand up Laravel with `Asia/Tehran`, CORS for the frontend origin, and
   Sanctum token auth.
2. Implement the tables/resources with camelCase JSON and unwrapped responses.
3. Implement CRUD for patients, specialists, services, staff, admins, rooms,
   appointments, assessments, treatment plans and invoices.
4. Implement read endpoints for transactions plus transaction creation, and
   `GET /rooms/usage` for the room utilisation chart.
5. Implement `GET /dashboard/summary`, `GET /financial/report` and
   `GET /financial/summary` with the units and aggregation rules in section 5.
6. Implement notifications, SMS history/send, and `/ping`.
7. Wire auth (`/auth/login`, `/auth/me`, `/clinics`, `/auth/session`,
   `/auth/logout`) and clinic/role scoping.
8. Attach `Authorization: Bearer <token>` in `src/lib/api/http.ts` (frontend
   change) and map 401 to the login flow.
9. Optionally surface `details.message` / `details.errors` from the error body
   instead of the fixed transport message.
10. Switch `NEXT_PUBLIC_API_MODE=http` and `NEXT_PUBLIC_API_BASE_URL` to the
    Laravel instance; verify every screen against the seeded data.
11. Keep or remove `src/lib/api/mock` — keeping it for local development and
    tests is recommended.

### Quick smoke test

```bash
# Public
curl http://localhost:8000/api/ping

# Authenticated (replace with the token from /auth/login)
TOKEN="paste-token-here"
curl -H "Authorization: Bearer $TOKEN" http://localhost:8000/api/patients
curl -X POST http://localhost:8000/api/patients \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"name":"مراجع آزمایشی","phone":"09120000000","gender":"female","address":"","job":""}'
curl -H "Authorization: Bearer $TOKEN" http://localhost:8000/api/dashboard/summary

curl -X POST http://localhost:8000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"09121234567","secret":"secret","mode":"password"}'
```

---

## 10. Source-of-truth file map

| Concern                                | File(s)                                                       |
| -------------------------------------- | ------------------------------------------------------------- |
| Domain types and projections           | `src/lib/api/types.ts`                                        |
| HTTP transport and error shape         | `src/lib/api/http.ts`, `src/lib/api/client.ts`                |
| Mock routes and business behavior      | `src/lib/api/mock/handlers.ts`                                |
| Seed data and projection builders      | `src/lib/api/mock/db.ts`                                      |
| Per-domain request shapes              | `src/features/*/api.ts`                                       |
| Auth boundary and types                | `src/lib/auth/api.ts`, `src/lib/auth/types.ts`                |
| Session persistence and role switching | `src/lib/providers/session-provider.tsx`                      |
| Role-based navigation matrix           | `src/lib/navigation.ts`                                       |
| Status labels and enums                | `src/features/shared/status.tsx`                              |
| Date/clock behavior (Jalali, ISO)      | `src/lib/format/dates.ts`, `src/components/ui/date-field.tsx` |
| Number/money formatting                | `src/lib/format/numbers.ts`                                   |
| Short endpoint reference               | `docs/BACKEND.md`                                             |
| Frontend architecture rationale        | `docs/ARCHITECTURE.md`                                        |

---

### Final note for the Laravel developer

The fastest safe path is:

1. Mirror the JSON shapes in section 3 exactly (camelCase, strings for IDs,
   integer Toman, unwrapped entities, `{ items, total }`).
2. Port the seed data from `src/lib/api/mock/db.ts` so the UI looks identical.
3. Implement filters/sorts and the three projection endpoints last — they are
   the only parts with presentation logic.

Everything else is straightforward CRUD. If a field is ever unclear, read the
matching `src/features/<domain>/api.ts` and `src/lib/api/types.ts`; they are the
contract the UI actually compiles against.
