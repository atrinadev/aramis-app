# Backend Integration Guide

The UI is built against a mock REST contract. Everything the backend must
implement (or adapt to) is listed here, together with the exact switches that
connect it.

## Configuration

| Variable                       | Default | Purpose                                            |
| ------------------------------ | ------- | -------------------------------------------------- |
| `NEXT_PUBLIC_API_MODE`         | `mock`  | `mock` = in-memory adapter, `http` = real REST API |
| `NEXT_PUBLIC_API_BASE_URL`     | `/api`  | Prefix for every request in `http` mode            |
| `NEXT_PUBLIC_MOCK_LATENCY`     | `220`   | Simulated latency in mock mode (ms)                |
| `NEXT_PUBLIC_QUERY_STALE_TIME` | `30000` | Default cache freshness (ms)                       |

Values are read in `src/lib/config.ts`. To connect a backend:

```bash
NEXT_PUBLIC_API_MODE=http
NEXT_PUBLIC_API_BASE_URL=https://api.example.com/v1
```

No feature code changes. `apiClient` (`src/lib/api/client.ts`) picks the
transport once at module load; `createHttpTransport` (`src/lib/api/http.ts`)
sends JSON with `Accept`/`Content-Type` headers.

### What to add on the real transport

`src/lib/api/http.ts` is the single place for cross-cutting HTTP concerns:

- `Authorization: Bearer <token>` (marked `TODO(backend)`).
- 401 handling + refresh-token retry.
- Mapping backend error payloads to `ApiError(status, message, details)`.

The UI reads `error.message`; return a Persian, user-facing message in the error
body (`{ "message": "…" }`) to surface it directly.

## Response conventions

- Collections: `{ "items": T[], "total": number }` (see `ListResult<T>`).
- Single entity: the object itself.
- Writes: return the created/updated entity.
- Deletes: `204 No Content` (the transport maps it to `undefined`).
- Errors: non-2xx with a JSON body; the client throws `ApiError`.
- Money: integer Toman. Timestamps: ISO-8601 strings. IDs: strings.
- Filtering: `?q=` free text, `?status=` exact status, `?sort=` as named below.
- Paging: optional `?limit=` / `?offset=`; slice `items` but keep `total` as the
  full filtered count. Form selectors request `limit=100` and debounce `q`.

Types are the source of truth: `src/lib/api/types.ts`.

## Endpoints

### Dashboard & notifications

| Method | Path                      | Query | Returns                    |
| ------ | ------------------------- | ----- | -------------------------- |
| GET    | `/dashboard/summary`      | —     | `DashboardSummary`         |
| GET    | `/notifications`          | —     | `ListResult<Notification>` |
| PATCH  | `/notifications/:id/read` | —     | `Notification`             |

### Patients

| Method | Path            | Query                                             | Returns               |
| ------ | --------------- | ------------------------------------------------- | --------------------- |
| GET    | `/patients`     | `q`, `sort` (`name-desc`; default name ascending) | `ListResult<Patient>` |
| GET    | `/patients/:id` | —                                                 | `Patient`             |
| POST   | `/patients`     | body: patient fields                              | `Patient`             |
| PATCH  | `/patients/:id` | body: partial fields                              | `Patient`             |
| DELETE | `/patients/:id` | —                                                 | `204`                 |

### Specialists & services

| Method | Path                                  | Query         | Returns                  |
| ------ | ------------------------------------- | ------------- | ------------------------ |
| GET    | `/specialists`                        | `q`, `status` | `ListResult<Specialist>` |
| GET    | `/specialists/:id`                    | —             | `Specialist`             |
| POST   | `/specialists`                        | body          | `Specialist`             |
| PATCH  | `/specialists/:id`                    | body          | `Specialist`             |
| DELETE | `/specialists/:id`                    | —             | `204`                    |
| GET    | `/specialists/:specialistId/services` | —             | `ListResult<Service>`    |
| POST   | `/specialists/:specialistId/services` | body          | `Service`                |
| PATCH  | `/services/:id`                       | body          | `Service`                |
| DELETE | `/services/:id`                       | —             | `204`                    |

### Staff & admins

| Method | Path          | Query         | Returns                   |
| ------ | ------------- | ------------- | ------------------------- |
| GET    | `/staff`      | `q`, `status` | `ListResult<StaffMember>` |
| GET    | `/staff/:id`  | —             | `StaffMember`             |
| POST   | `/staff`      | body          | `StaffMember`             |
| PATCH  | `/staff/:id`  | body          | `StaffMember`             |
| DELETE | `/staff/:id`  | —             | `204`                     |
| GET    | `/admins`     | `q`, `status` | `ListResult<ClinicAdmin>` |
| GET    | `/admins/:id` | —             | `ClinicAdmin`             |
| POST   | `/admins`     | body          | `ClinicAdmin`             |
| PATCH  | `/admins/:id` | body          | `ClinicAdmin`             |
| DELETE | `/admins/:id` | —             | `204`                     |

### Rooms

| Method | Path           | Query         | Returns                 |
| ------ | -------------- | ------------- | ----------------------- |
| GET    | `/rooms`       | `q`, `status` | `ListResult<Room>`      |
| GET    | `/rooms/:id`   | —             | `Room`                  |
| GET    | `/rooms/usage` | —             | `ListResult<RoomUsage>` |
| POST   | `/rooms`       | body          | `Room`                  |
| PATCH  | `/rooms/:id`   | body          | `Room`                  |
| DELETE | `/rooms/:id`   | —             | `204`                   |

`Room.status` is `free`, `in-use` or `disabled`. `GET /rooms/usage` projects
`{ roomId, roomName, sessions, minutes, status }` per room from the appointments
linked to it; the UI renders it as a horizontal bar chart. Disabled rooms are
filtered out of the appointment room picker but stay visible in the rooms list.

### Appointments

| Method | Path                | Query                                                                                                    | Returns                   |
| ------ | ------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------- |
| GET    | `/appointments`     | `q`, `status`, `period` (`today`/`upcoming`), `patientId`, `specialistId`, `planId`, `sort` (`date-asc`) | `ListResult<Appointment>` |
| GET    | `/appointments/:id` | —                                                                                                        | `Appointment`             |
| POST   | `/appointments`     | body                                                                                                     | `Appointment`             |
| PATCH  | `/appointments/:id` | body                                                                                                     | `Appointment`             |
| DELETE | `/appointments/:id` | —                                                                                                        | `204`                     |

Appointment writes accept `serviceId?` (catalogue service) and `invoiceId?` /
`invoiceNumber?` in addition to the usual fields.

### Assessments

| Method | Path               | Query         | Returns                  |
| ------ | ------------------ | ------------- | ------------------------ |
| GET    | `/assessments`     | `q`, `status` | `ListResult<Assessment>` |
| GET    | `/assessments/:id` | —             | `Assessment`             |
| POST   | `/assessments`     | body          | `Assessment`             |
| PATCH  | `/assessments/:id` | body          | `Assessment`             |
| DELETE | `/assessments/:id` | —             | `204`                    |

### Treatment plans

| Method | Path                   | Query                                      | Returns                     |
| ------ | ---------------------- | ------------------------------------------ | --------------------------- |
| GET    | `/treatment-plans`     | `q`, `status`, `patientId`, `specialistId` | `ListResult<TreatmentPlan>` |
| GET    | `/treatment-plans/:id` | —                                          | `TreatmentPlan`             |
| POST   | `/treatment-plans`     | body                                       | `TreatmentPlan`             |
| PATCH  | `/treatment-plans/:id` | body                                       | `TreatmentPlan`             |
| DELETE | `/treatment-plans/:id` | —                                          | `204`                       |

### Finance

| Method | Path                 | Query                                          | Returns                           |
| ------ | -------------------- | ---------------------------------------------- | --------------------------------- |
| GET    | `/invoices`          | `q`, `status`, `patientId`                     | `ListResult<Invoice>`             |
| GET    | `/invoices/:id`      | —                                              | `Invoice`                         |
| POST   | `/invoices`          | body                                           | `Invoice`                         |
| PATCH  | `/invoices/:id`      | body                                           | `Invoice`                         |
| DELETE | `/invoices/:id`      | —                                              | `Invoice` (soft-cancelled)        |
| GET    | `/transactions`      | `direction`, `patientId`, `specialistId`, `q`  | `ListResult<Transaction>`         |
| GET    | `/transactions/:id`  | —                                              | `Transaction`                     |
| POST   | `/transactions`      | body                                           | `Transaction`                     |
| GET    | `/settlements`       | `specialistId`, `status`, `q`                  | `ListResult<Settlement>`          |
| GET    | `/settlements/:id`   | —                                              | `Settlement`                      |
| POST   | `/settlements`       | body                                           | `Settlement`                      |
| PATCH  | `/settlements/:id`   | `{ status?: "approved"\|"cancelled", notes? }` | `Settlement`                      |
| DELETE | `/settlements/:id`   | —                                              | `Settlement` (soft-cancelled)     |
| GET    | `/financial/audit`   | `documentType`, `documentId`                   | `ListResult<FinancialAuditEntry>` |
| GET    | `/financial/summary` | `scope` (`patient`/`specialist`), `id`         | `FinancialSummary`                |
| GET    | `/financial/report`  | —                                              | `FinancialReport`                 |

Invoice, Transaction and Settlement are separate entities:

- **Invoice writes** accept `patientId`, `contextPatientId?`, `issuedAt`, `dueDate?`,
  `appointmentIds[]`, `discountType` (`fixed`/`percent`), `discountValue`,
  `notes?`, optional new `allocations: [{ transactionId, amount }]` and optional
  `removeAllocationIds[]`. Lines are derived from completed appointments;
  `subtotal`, `discount`, `total`, `paid` and `status` are derived server-side.
  Removing a session releases it from the invoice without deleting the
  appointment. Removing an allocation only deletes the association; the
  transaction and its unallocated balance are preserved. `DELETE` only cancels
  the invoice and preserves history.
- **Transaction writes** are immutable money movements. Body:
  `direction` (`in`/`out`), `patientId?`, `specialistId?`,
  `contextPatientId?` / `contextSpecialistId?`, `counterpartyName?`, `occurredAt`,
  `title`, `amount`, `method` (`cash`/`pos`/`online`/`transfer`/`card`/`other`),
  `notes?`, `createdBy?`, `allocations: [{ documentType: "invoice"|"settlement",
  documentId, amount }]`. The server must validate context lock direction/party,
  derive document totals from allocations and reject any allocation exceeding
  the transaction's unallocated amount or the document's outstanding balance.
- **Settlement writes** accept `specialistId`, `contextSpecialistId?`,
  `periodStart`, `periodEnd`, `appointmentIds[]`, `notes?`, `createdBy?` and
  optional outgoing `allocations`. The server snapshots `commissionPct` and
  `share` per line. Creation starts in `pending`; approval/cancellation are
  separate `PATCH` transitions. Payments are ordinary outgoing transactions
  allocated to the settlement.

The UI surface is a single unified `/financial-docs` workspace with independent
Transactions / Invoices / Settlements tabs. Creation forms start empty and send
eligible `appointmentIds` only after the modal picker; transaction allocations
are also explicit drafts and never imply full allocation.

Reads may include line arrays and allocation arrays so list/detail screens do
not need extra requests. All totals and balances must be recomputed from the
stored lines and allocations; never trust client-calculated totals.

### SMS

| Method | Path                   | Query | Body                                              | Returns                     |
| ------ | ---------------------- | ----- | ------------------------------------------------- | --------------------------- |
| GET    | `/sms-messages`        | `q`   | —                                                 | `ListResult<SmsMessage>`    |
| POST   | `/sms-messages`        | —     | `{ recipient, text, recipientsCount }`            | `SmsMessage`                |
| GET    | `/contact-groups`      | `q`   | —                                                 | `ListResult<ContactGroup>`  |
| POST   | `/contact-groups`      | —     | `{ name, patientIds }`                            | `ContactGroup`              |
| DELETE | `/contact-groups/:id`  | —     | —                                                 | `{ ok: true }`              |
| GET    | `/sms-automations`     | —     | —                                                 | `ListResult<SmsAutomation>` |
| POST   | `/sms-automations`     | —     | `{ title, text, category, audience, recurrence }` | `SmsAutomation`             |
| PATCH  | `/sms-automations/:id` | —     | partial automation fields + `enabled`             | `SmsAutomation`             |
| DELETE | `/sms-automations/:id` | —     | —                                                 | `{ ok: true }`              |

System automations (`system: true`) accept only `PATCH { enabled }`; reject
content edits and deletes with `403`. Recurrence is stored as JSON
(`unit`, `weekday` 0–6 with Saturday = 0, `monthDay` 1–31, `time` `HH:MM`) and
`scheduleLabel` is the Persian label the list renders. Automation text keeps
`[variable]` tokens and resolves them per recipient at send time.

### Health

| Method | Path    | Returns          |
| ------ | ------- | ---------------- |
| GET    | `/ping` | `{ "ok": true }` |

## Auth (not yet on the API client)

`src/lib/auth/api.ts` is the auth boundary. Today it is local-only: `signIn`
accepts any non-empty phone/secret and returns a fixed user; `createSession`
validates the clinic/role pair.

When the backend exposes auth, implement and call:

| Method | Path            | Body                                           | Returns                         |
| ------ | --------------- | ---------------------------------------------- | ------------------------------- |
| POST   | `/auth/login`   | `{ phone, secret, mode: "password" \| "otp" }` | `{ user, token, refreshToken }` |
| POST   | `/auth/otp`     | `{ phone }`                                    | `204`                           |
| GET    | `/auth/me`      | —                                              | `AuthUser`                      |
| GET    | `/clinics`      | —                                              | `Clinic[]`                      |
| POST   | `/auth/session` | `{ clinicId, role }`                           | `Session`                       |
| POST   | `/auth/logout`  | —                                              | `204`                           |

`Session = { user: { id, name, phone }, clinic: { id, name }, role,
specialistId?, patientId? }`. Roles are
`clinic-admin | specialist | patient | reception | finance`; `specialistId` is
present for doctor sessions and `patientId` for patient sessions. Persisted keys
are `aramis.session.v2` / `aramis.pending.v2`; keep the shapes identical so the
`SessionProvider` needs only the request calls. Derive the doctor/patient ID
from the authenticated user on the server, not from the client.

## Migration checklist

1. Set the two `NEXT_PUBLIC_*` variables.
2. Implement the endpoints above (or add an adapter layer server-side).
3. Add auth headers/refresh to `createHttpTransport`.
4. Replace `authApi` bodies with `apiClient.request` calls.
5. Confirm error payloads carry a Persian `message`.
6. Verify list filters/sorts and the finance/dashboard projections
   (`buildDashboardSummary`, `buildFinancialReport`, `buildFinancialSummary` in
   the mock) match real aggregation.
7. Remove `src/lib/api/mock` once `mock` mode is no longer needed, or keep it for
   local development and tests.
