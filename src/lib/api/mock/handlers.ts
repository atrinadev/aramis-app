import { ApiError, type HttpMethod, type RequestOptions } from "@/lib/api/http";
import {
  buildDashboardSummary,
  buildFinancialReport,
  buildFinancialSummary,
  db,
} from "@/lib/api/mock/db";
import { isSameDay } from "@/lib/format/dates";
import { formatDateNumeric } from "@/lib/format/dates";
import { toISO } from "@/lib/format/dates";
import { fa, toLatinDigits } from "@/lib/format/numbers";
import { recurrenceLabel } from "@/lib/format/recurrence";
import {
  invoiceDiscountAmount,
  invoiceFinalAmount,
  invoiceStatusOf,
  settlementStatusOf,
  specialistShare,
  sumMoney,
  transactionUnallocated,
} from "@/lib/finance/calculations";
import type {
  ActiveStatus,
  Appointment,
  AppointmentStatus,
  FinancialAuditEntry,
  Invoice,
  InvoiceLine,
  PaymentStatus,
  RoomStatus,
  Settlement,
  SettlementLine,
  SmsAutomation,
  SmsRecurrence,
  SmsTemplateCategory,
  Transaction,
  TransactionAllocation,
  TransactionDirection,
  TransactionMethod,
} from "@/lib/api/types";

type HandlerContext = {
  params: Record<string, string>;
  query: URLSearchParams;
  body: Record<string, unknown>;
};

type Handler = (ctx: HandlerContext) => unknown;

type Route = { method: HttpMethod | "*"; pattern: string; handler: Handler };

const now = () => toISO(new Date());

let counter = 1000;
const uid = (prefix: string) => `${prefix}${++counter}`;

const matches = (pattern: string, path: string) => {
  const p = pattern.split("/").filter(Boolean);
  const s = path.split("/").filter(Boolean);
  if (p.length !== s.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i += 1) {
    if (p[i].startsWith(":")) params[p[i].slice(1)] = decodeURIComponent(s[i]);
    else if (p[i] !== s[i]) return null;
  }
  return params;
};

const byQuery = <T extends object>(
  rows: T[],
  query: URLSearchParams,
  searchable: (row: T) => string,
): T[] => {
  const q = toLatinDigits((query.get("q") ?? "").trim());
  const status = query.get("status");
  const statusOf = (row: T) =>
    "status" in row ? String((row as { status?: unknown }).status ?? "") : "";
  const filtered = rows.filter((row) => {
    if (q && !toLatinDigits(searchable(row)).includes(q)) return false;
    if (status && statusOf(row) !== status) return false;
    return true;
  });
  return filtered;
};

const nextDocumentNumber = (numbers: string[], floor: number) =>
  fa(
    String(
      numbers.reduce((max, value) => Math.max(max, Number(toLatinDigits(value)) || 0), floor) + 1,
    ),
  );

const financialAudit = (
  documentType: "invoice" | "settlement" | "transaction",
  documentId: string,
  documentNumber: string,
  action: FinancialAuditEntry["action"],
  description: string,
  actor = "کاربر سیستم",
) => {
  db.financialAudits.unshift({
    id: uid("fa"),
    documentType,
    documentId,
    documentNumber,
    action,
    description,
    actor,
    createdAt: now(),
  });
};

const refreshInvoice = (invoice: Invoice) => {
  const paid = sumMoney(
    db.transactions
      .flatMap((transaction) => transaction.allocations)
      .filter(
        (allocation) =>
          allocation.documentType === "invoice" && allocation.documentId === invoice.id,
      )
      .map((allocation) => allocation.amount),
  );
  invoice.paid = Math.min(paid, invoice.total);
  invoice.status = invoiceStatusOf(invoice.total, invoice.paid, invoice.status === "cancelled");
  invoice.sessions = invoice.items.length;
  for (const item of invoice.items) {
    const appointment = db.appointments.find((entry) => entry.id === item.appointmentId);
    if (appointment)
      appointment.paymentStatus =
        invoice.status === "paid" ? "paid" : invoice.status === "partial" ? "partial" : "unpaid";
  }
  return invoice;
};

const refreshSettlement = (settlement: Settlement) => {
  const paid = sumMoney(
    db.transactions
      .flatMap((transaction) => transaction.allocations)
      .filter(
        (allocation) =>
          allocation.documentType === "settlement" && allocation.documentId === settlement.id,
      )
      .map((allocation) => allocation.amount),
  );
  settlement.paid = Math.min(paid, settlement.totalEntitlement);
  settlement.status = settlementStatusOf(
    settlement.status,
    settlement.totalEntitlement,
    settlement.paid,
  );
  return settlement;
};

const allocateTransaction = (
  transaction: Transaction,
  documentType: "invoice" | "settlement",
  documentId: string,
  amount: number,
  actor: string,
) => {
  if (!Number.isFinite(amount) || amount <= 0) return;
  const document =
    documentType === "invoice"
      ? db.invoices.find((invoice) => invoice.id === documentId || invoice.number === documentId)
      : db.settlements.find(
          (settlement) => settlement.id === documentId || settlement.number === documentId,
        );
  if (!document) throw new ApiError(404, "سند مالی مقصد پیدا نشد.");
  if (documentType === "invoice" && transaction.direction !== "in")
    throw new ApiError(400, "فقط تراکنش ورودی به فاکتور تخصیص می‌یابد.");
  if (documentType === "settlement" && transaction.direction !== "out")
    throw new ApiError(400, "فقط تراکنش خروجی به تسویه تخصیص می‌یابد.");
  if ("status" in document && document.status === "cancelled")
    throw new ApiError(400, "سند لغو شده قابل تخصیص نیست.");

  const available = transactionUnallocated(transaction);
  if (amount > available) throw new ApiError(400, "مبلغ تخصیص از مانده تراکنش بیشتر است.");
  const outstanding =
    documentType === "invoice"
      ? Math.max(0, (document as Invoice).total - (document as Invoice).paid)
      : Math.max(0, (document as Settlement).totalEntitlement - (document as Settlement).paid);
  if (amount > outstanding) throw new ApiError(400, "مبلغ تخصیص از مانده سند بیشتر است.");

  const allocation: TransactionAllocation = {
    id: uid("al"),
    documentType,
    documentId: document.id,
    documentNumber: document.number,
    amount,
  };
  transaction.allocations.push(allocation);
  if (documentType === "invoice") {
    const invoice = document as Invoice;
    invoice.paid += amount;
    invoice.status = invoiceStatusOf(invoice.total, invoice.paid, invoice.status === "cancelled");
    transaction.invoiceNumber = invoice.number;
  } else {
    const settlement = document as Settlement;
    settlement.paid += amount;
    settlement.status = settlementStatusOf(
      settlement.status,
      settlement.totalEntitlement,
      settlement.paid,
    );
  }
  financialAudit(
    documentType,
    document.id,
    document.number,
    "payment_allocated",
    `مبلغ ${amount.toLocaleString("fa-IR")} تومان از تراکنش ${transaction.number} تخصیص یافت.`,
    actor,
  );
  financialAudit(
    "transaction",
    transaction.id,
    transaction.number,
    "payment_allocated",
    `مبلغ ${amount.toLocaleString("fa-IR")} تومان به ${documentType === "invoice" ? "فاکتور" : "تسویه"} ${document.number} تخصیص یافت.`,
    actor,
  );
  return allocation;
};

const invoiceLineFromAppointment = (appointment: Appointment): InvoiceLine => ({
  appointmentId: appointment.id,
  serviceTitle: appointment.serviceTitle,
  specialistId: appointment.specialistId,
  specialistName: appointment.specialistName,
  startsAt: appointment.startsAt,
  amount: appointment.amount,
});

const settlementLineFromAppointment = (
  appointment: Appointment,
  commissionPct: number,
): SettlementLine => ({
  appointmentId: appointment.id,
  patientId: appointment.patientId,
  patientName: appointment.patientName,
  serviceTitle: appointment.serviceTitle,
  startsAt: appointment.startsAt,
  serviceAmount: appointment.amount,
  commissionPct,
  share: specialistShare(appointment.amount, commissionPct),
});

const ROUTES: Route[] = [
  /* ------------------------------- dashboard ------------------------------ */
  { method: "GET", pattern: "/dashboard/summary", handler: () => buildDashboardSummary() },

  {
    method: "GET",
    pattern: "/notifications",
    handler: () => ({ items: db.notifications, total: db.notifications.length }),
  },
  {
    method: "PATCH",
    pattern: "/notifications/:id/read",
    handler: ({ params }) => {
      const item = db.notifications.find((n) => n.id === params.id);
      if (!item) throw new ApiError(404, "اعلان پیدا نشد.");
      item.readAt = now();
      return item;
    },
  },

  /* -------------------------------- patients ------------------------------ */
  {
    method: "GET",
    pattern: "/patients",
    handler: ({ query }) => {
      const sort = query.get("sort");
      const specialistId = query.get("specialistId");
      let rows = byQuery(db.patients, query, (p) => `${p.name} ${p.phone}`);
      if (specialistId) {
        const patientIds = new Set([
          ...db.appointments
            .filter((appointment) => appointment.specialistId === specialistId)
            .map((appointment) => appointment.patientId),
          ...db.plans
            .filter((plan) => plan.specialistId === specialistId)
            .map((plan) => plan.patientId),
        ]);
        const phones = new Set(
          db.assessments
            .filter((assessment) => assessment.specialistId === specialistId)
            .map((assessment) => assessment.phone),
        );
        rows = rows.filter((patient) => patientIds.has(patient.id) || phones.has(patient.phone));
      }
      const sorted =
        sort === "name-desc"
          ? [...rows].sort((a, b) => b.name.localeCompare(a.name, "fa"))
          : [...rows].sort((a, b) => a.name.localeCompare(b.name, "fa"));
      return { items: sorted, total: sorted.length };
    },
  },
  {
    method: "GET",
    pattern: "/patients/:id",
    handler: ({ params }) => {
      const item = db.patients.find((p) => p.id === params.id);
      if (!item) throw new ApiError(404, "مراجع پیدا نشد.");
      return item;
    },
  },
  {
    method: "POST",
    pattern: "/patients",
    handler: ({ body }) => {
      const item = {
        id: uid("p"),
        name: String(body.name ?? "مراجع جدید"),
        phone: String(body.phone ?? ""),
        birthDate: (body.birthDate as string) ?? null,
        gender: (body.gender as "female" | "male") ?? "female",
        address: String(body.address ?? ""),
        job: String(body.job ?? ""),
        createdAt: now(),
      };
      db.patients.unshift(item);
      return item;
    },
  },
  {
    method: "PATCH",
    pattern: "/patients/:id",
    handler: ({ params, body }) => {
      const item = db.patients.find((p) => p.id === params.id);
      if (!item) throw new ApiError(404, "مراجع پیدا نشد.");
      Object.assign(item, body, { id: item.id, createdAt: item.createdAt });
      return item;
    },
  },
  {
    method: "DELETE",
    pattern: "/patients/:id",
    handler: ({ params }) => {
      db.patients = db.patients.filter((p) => p.id !== params.id) as typeof db.patients;
      return { ok: true };
    },
  },

  /* ------------------------------- specialists ---------------------------- */
  {
    method: "GET",
    pattern: "/specialists",
    handler: ({ query }) => {
      const rows = byQuery(db.specialists, query, (s) => `${s.name} ${s.specialty}`);
      return { items: rows, total: rows.length };
    },
  },
  {
    method: "GET",
    pattern: "/specialists/:id",
    handler: ({ params }) => {
      const item = db.specialists.find((s) => s.id === params.id);
      if (!item) throw new ApiError(404, "متخصص پیدا نشد.");
      return item;
    },
  },
  {
    method: "POST",
    pattern: "/specialists",
    handler: ({ body }) => {
      const item = {
        id: uid("s"),
        name: String(body.name ?? "متخصص جدید"),
        specialty: String(body.specialty ?? "روانشناس بالینی"),
        phone: String(body.phone ?? ""),
        licenseNo: String(body.licenseNo ?? ""),
        clinicSharePct: Number(body.clinicSharePct ?? 20),
        sessionsCount: 0,
        status: (body.status as ActiveStatus) ?? "active",
        createdAt: now(),
      };
      db.specialists.push(item);
      return item;
    },
  },
  {
    method: "PATCH",
    pattern: "/specialists/:id",
    handler: ({ params, body }) => {
      const item = db.specialists.find((s) => s.id === params.id);
      if (!item) throw new ApiError(404, "متخصص پیدا نشد.");
      Object.assign(item, body, { id: item.id, createdAt: item.createdAt });
      return item;
    },
  },
  {
    method: "DELETE",
    pattern: "/specialists/:id",
    handler: ({ params }) => {
      db.specialists = db.specialists.filter((s) => s.id !== params.id) as typeof db.specialists;
      return { ok: true };
    },
  },

  /* ---------------------------------- staff ------------------------------- */
  {
    method: "GET",
    pattern: "/staff",
    handler: ({ query }) => {
      const rows = byQuery(db.staff, query, (s) => `${s.name} ${s.jobTitle}`);
      return { items: rows, total: rows.length };
    },
  },
  {
    method: "GET",
    pattern: "/staff/:id",
    handler: ({ params }) => {
      const item = db.staff.find((s) => s.id === params.id);
      if (!item) throw new ApiError(404, "پرسنل پیدا نشد.");
      return item;
    },
  },
  {
    method: "POST",
    pattern: "/staff",
    handler: ({ body }) => {
      const item = {
        id: uid("st"),
        name: String(body.name ?? "پرسنل جدید"),
        jobTitle: String(body.jobTitle ?? ""),
        phone: String(body.phone ?? ""),
        accessLevel: (body.accessLevel as "reception") ?? "reception",
        status: (body.status as ActiveStatus) ?? "active",
        joinedAt: null,
        createdAt: now(),
      };
      db.staff.push(item);
      return item;
    },
  },
  {
    method: "PATCH",
    pattern: "/staff/:id",
    handler: ({ params, body }) => {
      const item = db.staff.find((s) => s.id === params.id);
      if (!item) throw new ApiError(404, "پرسنل پیدا نشد.");
      Object.assign(item, body, { id: item.id, createdAt: item.createdAt });
      return item;
    },
  },
  {
    method: "DELETE",
    pattern: "/staff/:id",
    handler: ({ params }) => {
      db.staff = db.staff.filter((s) => s.id !== params.id) as typeof db.staff;
      return { ok: true };
    },
  },

  /* --------------------------------- admins ------------------------------- */
  {
    method: "GET",
    pattern: "/admins",
    handler: () => ({ items: db.admins, total: db.admins.length }),
  },
  {
    method: "GET",
    pattern: "/admins/:id",
    handler: ({ params }) => {
      const item = db.admins.find((a) => a.id === params.id);
      if (!item) throw new ApiError(404, "مدیر پیدا نشد.");
      return item;
    },
  },
  {
    method: "POST",
    pattern: "/admins",
    handler: ({ body }) => {
      const item = {
        id: uid("a"),
        name: String(body.name ?? "مدیر جدید"),
        phone: String(body.phone ?? ""),
        role: (body.role as "clinic-admin") ?? "clinic-admin",
        status: "active" as ActiveStatus,
        createdAt: now(),
      };
      db.admins.push(item);
      return item;
    },
  },
  {
    method: "PATCH",
    pattern: "/admins/:id",
    handler: ({ params, body }) => {
      const item = db.admins.find((a) => a.id === params.id);
      if (!item) throw new ApiError(404, "مدیر پیدا نشد.");
      Object.assign(item, body, { id: item.id, createdAt: item.createdAt });
      return item;
    },
  },
  {
    method: "DELETE",
    pattern: "/admins/:id",
    handler: ({ params }) => {
      db.admins = db.admins.filter((a) => a.id !== params.id) as typeof db.admins;
      return { ok: true };
    },
  },

  /* ---------------------------------- rooms ------------------------------- */
  {
    method: "GET",
    pattern: "/rooms",
    handler: ({ query }) => {
      const rows = byQuery(db.rooms, query, (room) => `${room.name} ${room.usage}`);
      return { items: rows, total: rows.length };
    },
  },
  {
    method: "GET",
    pattern: "/rooms/usage",
    handler: () => {
      const items = db.rooms
        .map((room) => {
          const sessions = db.appointments.filter((appointment) => appointment.roomId === room.id);
          return {
            roomId: room.id,
            roomName: room.name,
            sessions: sessions.length,
            minutes: sessions.reduce((sum, appointment) => sum + appointment.durationMin, 0),
            status: room.status,
          };
        })
        .sort((a, b) => b.minutes - a.minutes);
      return { items, total: items.length };
    },
  },
  {
    method: "POST",
    pattern: "/rooms",
    handler: ({ body }) => {
      const item = {
        id: uid("r"),
        name: String(body.name ?? "اتاق جدید"),
        capacity: Number(body.capacity ?? 2),
        usage: String(body.usage ?? "مشاوره فردی"),
        status: (body.status as RoomStatus) ?? "free",
        createdAt: now(),
      };
      db.rooms.push(item);
      return item;
    },
  },
  {
    method: "GET",
    pattern: "/rooms/:id",
    handler: ({ params }) => {
      const item = db.rooms.find((r) => r.id === params.id);
      if (!item) throw new ApiError(404, "اتاق پیدا نشد.");
      return item;
    },
  },
  {
    method: "PATCH",
    pattern: "/rooms/:id",
    handler: ({ params, body }) => {
      const item = db.rooms.find((r) => r.id === params.id);
      if (!item) throw new ApiError(404, "اتاق پیدا نشد.");
      Object.assign(item, body, { id: item.id, createdAt: item.createdAt });
      return item;
    },
  },
  {
    method: "DELETE",
    pattern: "/rooms/:id",
    handler: ({ params }) => {
      db.rooms = db.rooms.filter((r) => r.id !== params.id) as typeof db.rooms;
      return { ok: true };
    },
  },

  /* --------------------------------- services ----------------------------- */
  {
    method: "GET",
    pattern: "/specialists/:specialistId/services",
    handler: ({ params, query }) => {
      const rows = byQuery(
        db.services.filter((s) => s.specialistId === params.specialistId),
        query,
        (s) => `${s.title} ${s.status}`,
      );
      return { items: rows, total: rows.length };
    },
  },
  {
    method: "POST",
    pattern: "/specialists/:specialistId/services",
    handler: ({ params, body }) => {
      const item = {
        id: uid("sv"),
        specialistId: params.specialistId,
        title: String(body.title ?? "خدمت جدید"),
        durationMin: Number(body.durationMin ?? 50),
        price: Number(body.price ?? 0),
        status: (body.status as ActiveStatus) ?? "active",
        createdAt: now(),
      };
      db.services.push(item);
      return item;
    },
  },
  {
    method: "PATCH",
    pattern: "/services/:id",
    handler: ({ params, body }) => {
      const item = db.services.find((s) => s.id === params.id);
      if (!item) throw new ApiError(404, "خدمت پیدا نشد.");
      Object.assign(item, body, { id: item.id, createdAt: item.createdAt });
      return item;
    },
  },
  {
    method: "DELETE",
    pattern: "/services/:id",
    handler: ({ params }) => {
      db.services = db.services.filter((s) => s.id !== params.id) as typeof db.services;
      return { ok: true };
    },
  },

  /* ------------------------------- appointments --------------------------- */
  {
    method: "GET",
    pattern: "/appointments",
    handler: ({ query }) => {
      let rows = byQuery(
        db.appointments,
        query,
        (a) => `${a.patientName} ${a.specialistName} ${a.serviceTitle}`,
      );
      const period = query.get("period");
      if (period === "today") rows = rows.filter((a) => isSameDay(a.startsAt, new Date()));
      if (period === "upcoming") rows = rows.filter((a) => new Date(a.startsAt) >= new Date());
      for (const key of ["patientId", "specialistId", "planId"] as const) {
        const value = query.get(key);
        if (value) rows = rows.filter((a) => a[key] === value);
      }
      if (query.get("invoiceable") === "1" || query.get("invoiceable") === "true") {
        rows = rows.filter((a) => a.status === "done" && !a.invoiceId);
      }
      if (query.get("settleable") === "1" || query.get("settleable") === "true") {
        rows = rows.filter((a) => a.status === "done" && !a.settlementId);
      }
      const direction = query.get("sort") === "date-asc" ? 1 : -1;
      const items = [...rows].sort((a, b) => direction * a.startsAt.localeCompare(b.startsAt));
      return { items, total: items.length };
    },
  },
  {
    method: "GET",
    pattern: "/appointments/:id",
    handler: ({ params }) => {
      const item = db.appointments.find((a) => a.id === params.id);
      if (!item) throw new ApiError(404, "نوبت پیدا نشد.");
      return item;
    },
  },
  {
    method: "POST",
    pattern: "/appointments",
    handler: ({ body }) => {
      const patient = db.patients.find((p) => p.id === body.patientId) ?? db.patients[0];
      const specialist =
        db.specialists.find((s) => s.id === body.specialistId) ?? db.specialists[0];
      const room = db.rooms.find((r) => r.id === body.roomId) ?? null;
      const invoice =
        db.invoices.find(
          (item) => item.id === body.invoiceId || item.number === body.invoiceNumber,
        ) ?? null;
      const item: Appointment = {
        id: uid("ap"),
        patientId: patient.id,
        patientName: patient.name,
        specialistId: specialist.id,
        specialistName: specialist.name,
        serviceId: (body.serviceId as string) ?? null,
        serviceTitle: String(body.serviceTitle ?? "جلسه مشاوره فردی"),
        startsAt: String(body.startsAt ?? now()),
        durationMin: Number(body.durationMin ?? 50),
        roomId: room?.id ?? null,
        roomName: room?.name ?? null,
        status: (body.status as AppointmentStatus) ?? "scheduled",
        paymentStatus: (body.paymentStatus as PaymentStatus) ?? "unpaid",
        amount: Number(body.amount ?? 900_000),
        planId: (body.planId as string) ?? null,
        invoiceId: invoice?.id ?? null,
        invoiceNumber: invoice?.number ?? null,
        createdAt: now(),
      };
      if (invoice) {
        invoice.appointmentId = item.id;
        invoice.appointmentStartsAt = item.startsAt;
      }
      db.appointments.unshift(item);
      return item;
    },
  },
  {
    method: "PATCH",
    pattern: "/appointments/:id",
    handler: ({ params, body }) => {
      const item = db.appointments.find((a) => a.id === params.id);
      if (!item) throw new ApiError(404, "نوبت پیدا نشد.");
      const previousInvoiceId = item.invoiceId;
      Object.assign(item, body, { id: item.id, createdAt: item.createdAt });
      if (body.invoiceId !== undefined || body.invoiceNumber !== undefined) {
        const invoice =
          db.invoices.find(
            (entry) => entry.id === item.invoiceId || entry.number === item.invoiceNumber,
          ) ?? null;
        item.invoiceId = invoice?.id ?? null;
        item.invoiceNumber = invoice?.number ?? null;
        if (invoice) {
          invoice.appointmentId = item.id;
          invoice.appointmentStartsAt = item.startsAt;
        }
      }
      if (previousInvoiceId && previousInvoiceId !== item.invoiceId) {
        const previous = db.invoices.find((entry) => entry.id === previousInvoiceId);
        if (previous) {
          previous.appointmentId = null;
          previous.appointmentStartsAt = null;
        }
      }
      return item;
    },
  },
  {
    method: "DELETE",
    pattern: "/appointments/:id",
    handler: ({ params }) => {
      const item = db.appointments.find((a) => a.id === params.id);
      if (item?.invoiceId) {
        const invoice = db.invoices.find((entry) => entry.id === item.invoiceId);
        if (invoice) {
          invoice.appointmentId = null;
          invoice.appointmentStartsAt = null;
        }
      }
      db.appointments = db.appointments.filter((a) => a.id !== params.id) as typeof db.appointments;
      return { ok: true };
    },
  },

  /* -------------------------------- assessments --------------------------- */
  {
    method: "GET",
    pattern: "/assessments",
    handler: ({ query }) => {
      const specialistId = query.get("specialistId");
      const phone = query.get("phone");
      let rows = byQuery(db.assessments, query, (a) => `${a.patientName} ${a.phone}`);
      if (specialistId)
        rows = rows.filter((assessment) => assessment.specialistId === specialistId);
      if (phone) rows = rows.filter((assessment) => assessment.phone === phone);
      return { items: rows, total: rows.length };
    },
  },
  {
    method: "GET",
    pattern: "/assessments/:id",
    handler: ({ params }) => {
      const item = db.assessments.find((a) => a.id === params.id);
      if (!item) throw new ApiError(404, "ارزیابی پیدا نشد.");
      return item;
    },
  },
  {
    method: "POST",
    pattern: "/assessments",
    handler: ({ body }) => {
      const item = {
        id: uid("as"),
        patientName: String(body.patientName ?? ""),
        phone: String(body.phone ?? ""),
        specialistId: String(body.specialistId ?? "s1"),
        specialistName: String(body.specialistName ?? ""),
        type: String(body.type ?? "بالینی"),
        startsAt: String(body.startsAt ?? now()),
        status: (body.status as AppointmentStatus) ?? "scheduled",
        paymentStatus: (body.paymentStatus as PaymentStatus) ?? "unpaid",
        amount: Number(body.amount ?? 1_200_000),
        createdAt: now(),
      };
      db.assessments.unshift(item);
      return item;
    },
  },
  {
    method: "PATCH",
    pattern: "/assessments/:id",
    handler: ({ params, body }) => {
      const item = db.assessments.find((a) => a.id === params.id);
      if (!item) throw new ApiError(404, "ارزیابی پیدا نشد.");
      Object.assign(item, body, { id: item.id, createdAt: item.createdAt });
      return item;
    },
  },
  {
    method: "DELETE",
    pattern: "/assessments/:id",
    handler: ({ params }) => {
      db.assessments = db.assessments.filter((a) => a.id !== params.id) as typeof db.assessments;
      return { ok: true };
    },
  },

  /* ------------------------------ treatment plans ------------------------- */
  {
    method: "GET",
    pattern: "/treatment-plans",
    handler: ({ query }) => {
      const rows = byQuery(
        db.plans,
        query,
        (p) => `${p.title} ${p.patientName} ${p.specialistName}`,
      ).filter((p) => {
        const patientId = query.get("patientId");
        const specialistId = query.get("specialistId");
        if (patientId && p.patientId !== patientId) return false;
        if (specialistId && p.specialistId !== specialistId) return false;
        return true;
      });
      return { items: rows, total: rows.length };
    },
  },
  {
    method: "GET",
    pattern: "/treatment-plans/:id",
    handler: ({ params }) => {
      const item = db.plans.find((p) => p.id === params.id);
      if (!item) throw new ApiError(404, "برنامه درمان پیدا نشد.");
      return item;
    },
  },
  {
    method: "POST",
    pattern: "/treatment-plans",
    handler: ({ body }) => {
      const item = {
        id: uid("pl"),
        title: String(body.title ?? "برنامه درمان جدید"),
        patientId: String(body.patientId ?? "p1"),
        patientName: String(body.patientName ?? ""),
        specialistId: String(body.specialistId ?? "s1"),
        specialistName: String(body.specialistName ?? ""),
        status: (body.status as "active") ?? "active",
        sessionsCount: Number(body.sessionsCount ?? 1),
        completedSessions: 0,
        startsAt: String(body.startsAt ?? now()),
        notes: String(body.notes ?? ""),
        createdAt: now(),
      };
      db.plans.unshift(item);
      return item;
    },
  },
  {
    method: "PATCH",
    pattern: "/treatment-plans/:id",
    handler: ({ params, body }) => {
      const item = db.plans.find((p) => p.id === params.id);
      if (!item) throw new ApiError(404, "برنامه درمان پیدا نشد.");
      Object.assign(item, body, { id: item.id, createdAt: item.createdAt });
      return item;
    },
  },
  {
    method: "DELETE",
    pattern: "/treatment-plans/:id",
    handler: ({ params }) => {
      db.plans = db.plans.filter((p) => p.id !== params.id) as typeof db.plans;
      return { ok: true };
    },
  },

  /* --------------------------------- finance ------------------------------ */
  {
    method: "GET",
    pattern: "/invoices",
    handler: ({ query }) => {
      const patientId = query.get("patientId");
      const rows = byQuery(
        patientId ? db.invoices.filter((i) => i.patientId === patientId) : db.invoices,
        query,
        (i) => `${i.number} ${i.patientName}`,
      )
        .slice()
        .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
      return { items: rows, total: rows.length };
    },
  },
  {
    method: "GET",
    pattern: "/invoices/:id",
    handler: ({ params }) => {
      const item = db.invoices.find((i) => i.id === params.id || i.number === params.id);
      if (!item) throw new ApiError(404, "فاکتور پیدا نشد.");
      return item;
    },
  },
  {
    method: "POST",
    pattern: "/invoices",
    handler: ({ body }) => {
      const patient = db.patients.find((entry) => entry.id === body.patientId);
      if (!patient) throw new ApiError(400, "مراجع فاکتور را انتخاب کنید.");
      if (body.contextPatientId && String(body.contextPatientId) !== patient.id)
        throw new ApiError(400, "فاکتور باید برای مراجع انتخاب‌شده از پروفایل ایجاد شود.");
      const appointmentIds = Array.isArray(body.appointmentIds)
        ? body.appointmentIds.map(String)
        : [];
      if (appointmentIds.length === 0)
        throw new ApiError(400, "حداقل یک جلسه برای فاکتور انتخاب کنید.");

      const appointments = appointmentIds.map((id) => {
        const appointment = db.appointments.find((entry) => entry.id === id);
        if (!appointment) throw new ApiError(404, "جلسه انتخاب‌شده پیدا نشد.");
        if (appointment.patientId !== patient.id)
          throw new ApiError(400, "جلسه به این مراجع تعلق ندارد.");
        if (appointment.status !== "done")
          throw new ApiError(400, "فقط جلسات انجام‌شده قابل صورت‌حساب هستند.");
        if (appointment.invoiceId)
          throw new ApiError(400, "یکی از جلسات قبلاً در فاکتور دیگری ثبت شده است.");
        return appointment;
      });

      const items = appointments.map(invoiceLineFromAppointment);
      const subtotal = sumMoney(items.map((item) => item.amount));
      const discountType = body.discountType === "percent" ? "percent" : "fixed";
      const discountValue = Number(body.discountValue ?? 0);
      const discount = invoiceDiscountAmount(subtotal, discountType, discountValue);
      const total = invoiceFinalAmount(subtotal, discountType, discountValue);
      const number = nextDocumentNumber(
        db.invoices.map((invoice) => invoice.number),
        2040,
      );

      const item: Invoice = {
        id: uid("inv"),
        number,
        patientId: patient.id,
        patientName: patient.name,
        issuedAt: String(body.issuedAt ?? now()),
        dueDate: body.dueDate ? String(body.dueDate) : null,
        sessions: items.length,
        items,
        subtotal,
        discountType,
        discountValue,
        discount,
        total,
        paid: 0,
        status: "unpaid",
        notes: String(body.notes ?? ""),
        createdBy: String(body.createdBy ?? body.actor ?? "کاربر سیستم"),
        createdAt: now(),
      };

      const allocationEntries = Array.isArray(body.allocations)
        ? (body.allocations as { transactionId?: string; amount?: number }[])
        : [];
      const requestedTotal = sumMoney(
        allocationEntries.map((entry) => Number(entry.amount ?? 0)).filter((value) => value > 0),
      );
      if (requestedTotal > total)
        throw new ApiError(400, "مجموع تخصیص‌ها از مبلغ فاکتور بیشتر است.");
      for (const entry of allocationEntries) {
        const value = Number(entry.amount ?? 0);
        if (value <= 0) continue;
        const transaction = db.transactions.find((t) => t.id === entry.transactionId);
        if (!transaction) throw new ApiError(404, "تراکنش انتخاب‌شده پیدا نشد.");
        if (transaction.direction !== "in")
          throw new ApiError(400, "فاکتور فقط با تراکنش ورودی تسویه می‌شود.");
        if (value > transactionUnallocated(transaction))
          throw new ApiError(400, "مبلغ تخصیص از مانده یکی از تراکنش‌ها بیشتر است.");
      }

      for (const appointment of appointments) {
        appointment.invoiceId = item.id;
        appointment.invoiceNumber = item.number;
      }

      db.invoices.unshift(item);
      financialAudit(
        "invoice",
        item.id,
        item.number,
        "created",
        `فاکتور برای ${item.patientName} با ${item.sessions} جلسه ایجاد شد.`,
        item.createdBy,
      );

      for (const entry of allocationEntries) {
        const transaction = db.transactions.find((t) => t.id === entry.transactionId);
        if (!transaction) continue;
        allocateTransaction(
          transaction,
          "invoice",
          item.id,
          Number(entry.amount ?? 0),
          item.createdBy ?? "کاربر سیستم",
        );
      }

      return refreshInvoice(item);
    },
  },
  {
    method: "PATCH",
    pattern: "/invoices/:id",
    handler: ({ params, body }) => {
      const item = db.invoices.find(
        (entry) => entry.id === params.id || entry.number === params.id,
      );
      if (!item) throw new ApiError(404, "فاکتور پیدا نشد.");
      if (item.status === "cancelled") throw new ApiError(400, "فاکتور لغو شده قابل ویرایش نیست.");
      if (body.contextPatientId && String(body.contextPatientId) !== item.patientId)
        throw new ApiError(400, "این فاکتور به مراجع دیگری تعلق دارد.");

      if (body.issuedAt !== undefined) item.issuedAt = String(body.issuedAt);
      if (body.dueDate !== undefined) item.dueDate = body.dueDate ? String(body.dueDate) : null;
      if (body.notes !== undefined) item.notes = String(body.notes);
      if (body.discountType !== undefined)
        item.discountType = body.discountType === "percent" ? "percent" : "fixed";
      if (body.discountValue !== undefined) item.discountValue = Number(body.discountValue);

      if (Array.isArray(body.appointmentIds)) {
        const ids = body.appointmentIds.map(String);
        if (ids.length === 0) throw new ApiError(400, "حداقل یک جلسه برای فاکتور انتخاب کنید.");
        const appointments = ids.map((id) => {
          const appointment = db.appointments.find((entry) => entry.id === id);
          if (!appointment) throw new ApiError(404, "جلسه انتخاب‌شده پیدا نشد.");
          if (appointment.patientId !== item.patientId)
            throw new ApiError(400, "جلسه به این مراجع تعلق ندارد.");
          if (appointment.status !== "done")
            throw new ApiError(400, "فقط جلسات انجام‌شده قابل صورت‌حساب هستند.");
          if (appointment.invoiceId && appointment.invoiceId !== item.id)
            throw new ApiError(400, "یکی از جلسات قبلاً در فاکتور دیگری ثبت شده است.");
          return appointment;
        });

        const nextIds = new Set(ids);
        for (const oldItem of item.items) {
          if (nextIds.has(oldItem.appointmentId)) continue;
          const appointment = db.appointments.find((entry) => entry.id === oldItem.appointmentId);
          if (appointment && appointment.invoiceId === item.id) {
            appointment.invoiceId = null;
            appointment.invoiceNumber = null;
          }
        }
        for (const appointment of appointments) {
          appointment.invoiceId = item.id;
          appointment.invoiceNumber = item.number;
        }
        item.items = appointments.map(invoiceLineFromAppointment);
        item.sessions = item.items.length;
      }

      item.subtotal = sumMoney(item.items.map((line) => line.amount));
      item.discount = invoiceDiscountAmount(item.subtotal, item.discountType, item.discountValue);
      item.total = invoiceFinalAmount(item.subtotal, item.discountType, item.discountValue);

      const paidFromAllocations = sumMoney(
        db.transactions
          .flatMap((transaction) => transaction.allocations)
          .filter(
            (allocation) =>
              allocation.documentType === "invoice" && allocation.documentId === item.id,
          )
          .map((allocation) => allocation.amount),
      );
      if (paidFromAllocations > item.total)
        throw new ApiError(400, "مبلغ فاکتور نمی‌تواند از مجموع پرداخت‌های تخصیص‌یافته کمتر باشد.");

      const removeIds = new Set(
        Array.isArray(body.removeAllocationIds) ? body.removeAllocationIds.map(String) : [],
      );
      const removals: {
        transaction: Transaction;
        allocation: TransactionAllocation;
      }[] = [];
      let removedTotal = 0;
      if (removeIds.size > 0) {
        for (const transaction of db.transactions) {
          for (const allocation of transaction.allocations) {
            if (
              allocation.documentType === "invoice" &&
              allocation.documentId === item.id &&
              removeIds.has(allocation.id)
            ) {
              removals.push({ transaction, allocation });
              removedTotal += allocation.amount;
            }
          }
        }
      }
      if (paidFromAllocations - removedTotal > item.total)
        throw new ApiError(400, "پس از حذف تخصیص‌ها، پرداخت‌های باقی‌مانده از مبلغ فاکتور بیشتر است.");
      for (const { transaction, allocation } of removals) {
        transaction.allocations = transaction.allocations.filter(
          (entry) => entry.id !== allocation.id,
        );
        financialAudit(
          "invoice",
          item.id,
          item.number,
          "updated",
          `تخصیص مبلغ ${allocation.amount.toLocaleString("fa-IR")} تومان از تراکنش ${transaction.number} لغو شد.`,
          String(body.actor ?? "کاربر سیستم"),
        );
        financialAudit(
          "transaction",
          transaction.id,
          transaction.number,
          "updated",
          `تخصیص به فاکتور ${item.number} لغو شد؛ مبلغ در مانده بدون تخصیص تراکنش قرار گرفت.`,
          String(body.actor ?? "کاربر سیستم"),
        );
      }

      const allocations = Array.isArray(body.allocations)
        ? (body.allocations as { transactionId?: string; amount?: number }[])
        : [];
      for (const entry of allocations) {
        const transaction = db.transactions.find((t) => t.id === entry.transactionId);
        if (!transaction) continue;
        allocateTransaction(
          transaction,
          "invoice",
          item.id,
          Number(entry.amount ?? 0),
          String(body.actor ?? "کاربر سیستم"),
        );
      }

      refreshInvoice(item);
      financialAudit(
        "invoice",
        item.id,
        item.number,
        "updated",
        "اطلاعات فاکتور به‌روزرسانی شد.",
        String(body.actor ?? "کاربر سیستم"),
      );
      return item;
    },
  },
  {
    method: "DELETE",
    pattern: "/invoices/:id",
    handler: ({ params, body }) => {
      const item = db.invoices.find((entry) => entry.id === params.id);
      if (!item) throw new ApiError(404, "فاکتور پیدا نشد.");
      if (item.status === "cancelled") return item;
      item.status = "cancelled";
      item.cancelledAt = now();
      item.cancelReason = String(body.reason ?? "لغو فاکتور");
      financialAudit(
        "invoice",
        item.id,
        item.number,
        "cancelled",
        "فاکتور لغو شد و سابقه آن حفظ گردید.",
        String(body.actor ?? "کاربر سیستم"),
      );
      return item;
    },
  },
  {
    method: "GET",
    pattern: "/transactions",
    handler: ({ query }) => {
      const direction = query.get("direction") as TransactionDirection | null;
      const patientId = query.get("patientId");
      const specialistId = query.get("specialistId");
      const rows = byQuery(
        db.transactions,
        query,
        (transaction) =>
          `${transaction.number} ${transaction.title} ${transaction.patientName ?? ""} ${
            transaction.specialistName ?? ""
          } ${transaction.counterpartyName ?? ""}`,
      )
        .filter((t) => (direction ? t.direction === direction : true))
        .filter((t) => (patientId ? t.patientId === patientId : true))
        .filter((t) => (specialistId ? t.specialistId === specialistId : true))
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
      return { items: rows, total: rows.length };
    },
  },
  {
    method: "POST",
    pattern: "/transactions",
    handler: ({ body }) => {
      const direction = body.direction === "out" ? "out" : "in";
      const amount = Number(body.amount ?? 0);
      if (!Number.isFinite(amount) || amount <= 0)
        throw new ApiError(400, "مبلغ تراکنش باید بزرگ‌تر از صفر باشد.");
      const patient = db.patients.find((p) => p.id === body.patientId) ?? null;
      const specialist = db.specialists.find((s) => s.id === body.specialistId) ?? null;
      if (body.contextPatientId) {
        if (direction !== "in" || patient?.id !== String(body.contextPatientId))
          throw new ApiError(400, "تراکنش باید از نوع دریافت و برای همین مراجع باشد.");
      }
      if (body.contextSpecialistId) {
        if (direction !== "out" || specialist?.id !== String(body.contextSpecialistId))
          throw new ApiError(400, "تراکنش باید از نوع پرداخت و برای همین متخصص باشد.");
      }
      const actor = String(body.createdBy ?? "کاربر سیستم");

      const entries = Array.isArray(body.allocations)
        ? (body.allocations as {
            documentType?: string;
            documentId?: string;
            amount?: number;
          }[])
        : [];
      const requested = entries
        .map((entry) => ({
          documentType: entry.documentType === "settlement" ? "settlement" : "invoice",
          documentId: String(entry.documentId ?? ""),
          amount: Number(entry.amount ?? 0),
        }))
        .filter((entry) => entry.documentId && entry.amount > 0);

      const requestedTotal = sumMoney(requested.map((entry) => entry.amount));
      if (requestedTotal > amount)
        throw new ApiError(400, "مجموع تخصیص‌ها از مبلغ تراکنش بیشتر است.");

      const totalsByDocument = new Map<string, number>();
      for (const entry of requested) {
        const key = `${entry.documentType}:${entry.documentId}`;
        totalsByDocument.set(key, (totalsByDocument.get(key) ?? 0) + entry.amount);
      }
      for (const [key, value] of totalsByDocument) {
        const [documentType, documentId] = key.split(":");
        if (documentType === "invoice") {
          const invoice = db.invoices.find(
            (entry) => entry.id === documentId || entry.number === documentId,
          );
          if (!invoice) throw new ApiError(404, "فاکتور مقصد پیدا نشد.");
          if (body.contextPatientId && invoice.patientId !== String(body.contextPatientId))
            throw new ApiError(400, "فاکتور مقصد به مراجع انتخاب‌شده تعلق ندارد.");
          if (direction !== "in")
            throw new ApiError(400, "فاکتور فقط با تراکنش ورودی تسویه می‌شود.");
          if (invoice.status === "cancelled") throw new ApiError(400, "فاکتور لغو شده است.");
          if (value > invoice.total - invoice.paid)
            throw new ApiError(400, "مبلغ تخصیص از مانده فاکتور بیشتر است.");
        } else {
          const settlement = db.settlements.find(
            (entry) => entry.id === documentId || entry.number === documentId,
          );
          if (!settlement) throw new ApiError(404, "تسویه مقصد پیدا نشد.");
          if (
            body.contextSpecialistId &&
            settlement.specialistId !== String(body.contextSpecialistId)
          )
            throw new ApiError(400, "تسویه مقصد به متخصص انتخاب‌شده تعلق ندارد.");
          if (direction !== "out")
            throw new ApiError(400, "تسویه فقط با تراکنش خروجی پرداخت می‌شود.");
          if (settlement.status === "cancelled") throw new ApiError(400, "تسویه لغو شده است.");
          if (value > settlement.totalEntitlement - settlement.paid)
            throw new ApiError(400, "مبلغ تخصیص از مانده تسویه بیشتر است.");
        }
      }

      const item: Transaction = {
        id: uid("t"),
        number: nextDocumentNumber(
          db.transactions.map((transaction) => transaction.number),
          1000,
        ),
        patientId: patient?.id ?? null,
        patientName: patient?.name ?? null,
        specialistId: specialist?.id ?? null,
        specialistName: specialist?.name ?? null,
        counterpartyName: String(
          body.counterpartyName ?? patient?.name ?? specialist?.name ?? "طرف حساب",
        ),
        occurredAt: String(body.occurredAt ?? now()),
        title: String(body.title ?? (direction === "in" ? "دریافت وجه" : "پرداخت وجه")),
        amount,
        method: (body.method as TransactionMethod) ?? "cash",
        invoiceNumber: null,
        direction,
        notes: String(body.notes ?? ""),
        createdBy: actor,
        allocations: [],
        createdAt: now(),
      };
      db.transactions.unshift(item);
      financialAudit(
        "transaction",
        item.id,
        item.number,
        "created",
        `${direction === "in" ? "دریافت" : "پرداخت"} به مبلغ ${amount.toLocaleString("fa-IR")} تومان ثبت شد.`,
        actor,
      );

      for (const entry of requested) {
        allocateTransaction(
          item,
          entry.documentType as "invoice" | "settlement",
          entry.documentId,
          entry.amount,
          actor,
        );
      }

      const legacyInvoiceNumber = body.invoiceNumber ? String(body.invoiceNumber) : "";
      if (legacyInvoiceNumber && requested.length === 0) {
        const invoice = db.invoices.find(
          (entry) => entry.number === legacyInvoiceNumber || entry.id === legacyInvoiceNumber,
        );
        if (invoice) {
          allocateTransaction(
            item,
            "invoice",
            invoice.id,
            Math.min(transactionUnallocated(item), invoice.total - invoice.paid),
            actor,
          );
        }
      }

      return item;
    },
  },
  {
    method: "GET",
    pattern: "/transactions/:id",
    handler: ({ params }) => {
      const item = db.transactions.find((t) => t.id === params.id);
      if (!item) throw new ApiError(404, "تراکنش پیدا نشد.");
      return item;
    },
  },
  {
    method: "GET",
    pattern: "/settlements",
    handler: ({ query }) => {
      const specialistId = query.get("specialistId");
      const rows = byQuery(
        specialistId
          ? db.settlements.filter((settlement) => settlement.specialistId === specialistId)
          : db.settlements,
        query,
        (settlement) => `${settlement.number} ${settlement.specialistName}`,
      )
        .slice()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { items: rows, total: rows.length };
    },
  },
  {
    method: "GET",
    pattern: "/settlements/:id",
    handler: ({ params }) => {
      const item = db.settlements.find(
        (settlement) => settlement.id === params.id || settlement.number === params.id,
      );
      if (!item) throw new ApiError(404, "تسویه پیدا نشد.");
      return item;
    },
  },
  {
    method: "POST",
    pattern: "/settlements",
    handler: ({ body }) => {
      const specialist = db.specialists.find((entry) => entry.id === body.specialistId);
      if (!specialist) throw new ApiError(400, "متخصص تسویه را انتخاب کنید.");
      if (body.contextSpecialistId && String(body.contextSpecialistId) !== specialist.id)
        throw new ApiError(400, "تسویه باید برای متخصص انتخاب‌شده از پروفایل ایجاد شود.");
      const appointmentIds = Array.isArray(body.appointmentIds)
        ? body.appointmentIds.map(String)
        : [];
      if (appointmentIds.length === 0)
        throw new ApiError(400, "حداقل یک جلسه برای تسویه انتخاب کنید.");

      const appointments = appointmentIds.map((id) => {
        const appointment = db.appointments.find((entry) => entry.id === id);
        if (!appointment) throw new ApiError(404, "جلسه انتخاب‌شده پیدا نشد.");
        if (appointment.specialistId !== specialist.id)
          throw new ApiError(400, "جلسه به این متخصص تعلق ندارد.");
        if (appointment.status !== "done")
          throw new ApiError(400, "فقط جلسات انجام‌شده قابل تسویه هستند.");
        if (appointment.settlementId)
          throw new ApiError(400, "یکی از جلسات قبلاً در تسویه دیگری ثبت شده است.");
        const periodStart = new Date(String(body.periodStart ?? now())).getTime();
        const periodEnd = new Date(String(body.periodEnd ?? now())).getTime();
        const sessionTime = new Date(appointment.startsAt).getTime();
        if (sessionTime < periodStart || sessionTime > periodEnd)
          throw new ApiError(400, "یکی از جلسات خارج از بازه زمانی تسویه است.");
        return appointment;
      });

      const commissionPct = 100 - specialist.clinicSharePct;
      const lines = appointments.map((appointment) =>
        settlementLineFromAppointment(appointment, commissionPct),
      );
      const totalRevenue = sumMoney(lines.map((line) => line.serviceAmount));
      const totalEntitlement = sumMoney(lines.map((line) => line.share));
      const numbers = db.settlements.map((settlement) =>
        Number(toLatinDigits(settlement.number).replace(/\D/g, "")),
      );
      const number = `ST-${fa(Math.max(1000, ...numbers) + 1)}`;
      const actor = String(body.createdBy ?? "کاربر سیستم");

      const item: Settlement = {
        id: uid("set"),
        number,
        specialistId: specialist.id,
        specialistName: specialist.name,
        periodStart: String(body.periodStart ?? now()),
        periodEnd: String(body.periodEnd ?? now()),
        lines,
        totalRevenue,
        totalEntitlement,
        paid: 0,
        status: "pending",
        notes: String(body.notes ?? ""),
        createdBy: actor,
        createdAt: now(),
      };

      const allocationEntries = Array.isArray(body.allocations)
        ? (body.allocations as { transactionId?: string; amount?: number }[])
        : [];
      const requestedTotal = sumMoney(
        allocationEntries.map((entry) => Number(entry.amount ?? 0)).filter((value) => value > 0),
      );
      if (requestedTotal > totalEntitlement)
        throw new ApiError(400, "مجموع پرداخت‌ها از سهم متخصص بیشتر است.");
      for (const entry of allocationEntries) {
        const value = Number(entry.amount ?? 0);
        if (value <= 0) continue;
        const transaction = db.transactions.find((t) => t.id === entry.transactionId);
        if (!transaction) throw new ApiError(404, "تراکنش انتخاب‌شده پیدا نشد.");
        if (transaction.direction !== "out")
          throw new ApiError(400, "تسویه فقط با تراکنش خروجی پرداخت می‌شود.");
        if (value > transactionUnallocated(transaction))
          throw new ApiError(400, "مبلغ تخصیص از مانده یکی از تراکنش‌ها بیشتر است.");
      }

      for (const appointment of appointments) {
        appointment.settlementId = item.id;
        appointment.settlementNumber = item.number;
      }

      db.settlements.unshift(item);
      financialAudit(
        "settlement",
        item.id,
        item.number,
        "created",
        `تسویه ${specialist.name} با ${lines.length} جلسه ایجاد شد.`,
        actor,
      );

      for (const entry of allocationEntries) {
        const transaction = db.transactions.find((t) => t.id === entry.transactionId);
        if (!transaction) continue;
        allocateTransaction(transaction, "settlement", item.id, Number(entry.amount ?? 0), actor);
      }

      return refreshSettlement(item);
    },
  },
  {
    method: "PATCH",
    pattern: "/settlements/:id",
    handler: ({ params, body }) => {
      const item = db.settlements.find(
        (settlement) => settlement.id === params.id || settlement.number === params.id,
      );
      if (!item) throw new ApiError(404, "تسویه پیدا نشد.");
      if (item.status === "cancelled") throw new ApiError(400, "تسویه لغو شده قابل ویرایش نیست.");

      if (body.notes !== undefined) item.notes = String(body.notes);
      if (body.status !== undefined) {
        const next = String(body.status);
        if (!["approved", "cancelled", "pending"].includes(next))
          throw new ApiError(400, "وضعیت تسویه معتبر نیست.");
        if (next === "cancelled") {
          item.status = "cancelled";
          item.cancelledAt = now();
          item.cancelReason = String(body.reason ?? "لغو تسویه");
          financialAudit(
            "settlement",
            item.id,
            item.number,
            "cancelled",
            "تسویه لغو شد و سابقه آن حفظ گردید.",
            String(body.actor ?? "کاربر سیستم"),
          );
          return item;
        }
        if (next === "approved") {
          item.status = settlementStatusOf("approved", item.totalEntitlement, item.paid);
          item.approvedAt = now();
          financialAudit(
            "settlement",
            item.id,
            item.number,
            "approved",
            "تسویه تأیید شد.",
            String(body.actor ?? "کاربر سیستم"),
          );
          return item;
        }
        item.status = "pending";
      }

      return item;
    },
  },
  {
    method: "DELETE",
    pattern: "/settlements/:id",
    handler: ({ params, body }) => {
      const item = db.settlements.find((settlement) => settlement.id === params.id);
      if (!item) throw new ApiError(404, "تسویه پیدا نشد.");
      if (item.status === "cancelled") return item;
      item.status = "cancelled";
      item.cancelledAt = now();
      item.cancelReason = String(body.reason ?? "لغو تسویه");
      financialAudit(
        "settlement",
        item.id,
        item.number,
        "cancelled",
        "تسویه لغو شد و سابقه آن حفظ گردید.",
        String(body.actor ?? "کاربر سیستم"),
      );
      return item;
    },
  },
  {
    method: "GET",
    pattern: "/financial/audit",
    handler: ({ query }) => {
      const documentType = query.get("documentType");
      const documentId = query.get("documentId");
      const rows = db.financialAudits
        .filter((entry) => (documentType ? entry.documentType === documentType : true))
        .filter((entry) => (documentId ? entry.documentId === documentId : true))
        .slice()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { items: rows, total: rows.length };
    },
  },
  {
    method: "GET",
    pattern: "/financial/summary",
    handler: ({ query }) => {
      const scope = (query.get("scope") as "patient" | "specialist") ?? "patient";
      return buildFinancialSummary(scope, query.get("id") ?? "");
    },
  },
  { method: "GET", pattern: "/financial/report", handler: () => buildFinancialReport() },

  /* ----------------------------------- sms -------------------------------- */
  {
    method: "GET",
    pattern: "/contact-groups",
    handler: ({ query }) => {
      const rows = byQuery(db.contactGroups, query, (group) => group.name).map((group) => ({
        ...group,
        members: group.patientIds.flatMap((id) => {
          const patient = db.patients.find((entry) => entry.id === id);
          return patient ? [patient] : [];
        }),
      }));
      return { items: rows, total: rows.length };
    },
  },
  {
    method: "POST",
    pattern: "/contact-groups",
    handler: ({ body }) => {
      const name = String(body.name ?? "").trim() || "گروه بدون نام";
      const patientIds = Array.isArray(body.patientIds) ? body.patientIds.map(String) : [];
      const item = {
        id: uid("cg"),
        name,
        patientIds,
        system: false,
        createdAt: now(),
      };
      db.contactGroups.push(item);
      return item;
    },
  },
  {
    method: "DELETE",
    pattern: "/contact-groups/:id",
    handler: ({ params }) => {
      const item = db.contactGroups.find((group) => group.id === params.id);
      if (!item) throw new ApiError(404, "گروه مخاطب پیدا نشد.");
      if (item.system) throw new ApiError(400, "گروه‌های سیستمی قابل حذف نیستند.");
      db.contactGroups = db.contactGroups.filter(
        (group) => group.id !== params.id,
      ) as typeof db.contactGroups;
      return { ok: true };
    },
  },
  {
    method: "GET",
    pattern: "/sms-automations",
    handler: () => ({ items: db.smsAutomations, total: db.smsAutomations.length }),
  },
  {
    method: "POST",
    pattern: "/sms-automations",
    handler: ({ body }) => {
      const recurrence = (body.recurrence as SmsRecurrence | null | undefined) ?? null;
      const item: SmsAutomation = {
        id: uid("au"),
        title: String(body.title ?? "پیام خودکار"),
        text: String(body.text ?? ""),
        category: (body.category as SmsTemplateCategory) ?? "custom",
        audience: String(body.audience ?? "همه مراجعان"),
        scheduleLabel: recurrence
          ? recurrenceLabel(recurrence)
          : String(body.scheduleLabel ?? "بدون زمان‌بندی"),
        recurrence,
        enabled: body.enabled === undefined ? true : Boolean(body.enabled),
        system: false,
        createdAt: now(),
      };
      db.smsAutomations.unshift(item);
      return item;
    },
  },
  {
    method: "PATCH",
    pattern: "/sms-automations/:id",
    handler: ({ params, body }) => {
      const item = db.smsAutomations.find((automation) => automation.id === params.id);
      if (!item) throw new ApiError(404, "پیام خودکار پیدا نشد.");

      if (item.system) {
        const blocked = Object.keys(body).filter((key) => key !== "enabled");
        if (blocked.length > 0) throw new ApiError(403, "پیام‌های سیستمی قابل ویرایش نیستند.");
        if (body.enabled !== undefined) item.enabled = Boolean(body.enabled);
        return item;
      }

      if (body.title !== undefined) item.title = String(body.title);
      if (body.text !== undefined) item.text = String(body.text);
      if (body.category !== undefined) item.category = body.category as SmsTemplateCategory;
      if (body.audience !== undefined) item.audience = String(body.audience);
      if (body.enabled !== undefined) item.enabled = Boolean(body.enabled);
      if (body.recurrence !== undefined) {
        const recurrence = (body.recurrence as SmsRecurrence | null) ?? null;
        item.recurrence = recurrence;
        item.scheduleLabel = recurrence
          ? recurrenceLabel(recurrence)
          : String(body.scheduleLabel ?? item.scheduleLabel);
      }
      return item;
    },
  },
  {
    method: "DELETE",
    pattern: "/sms-automations/:id",
    handler: ({ params }) => {
      const item = db.smsAutomations.find((automation) => automation.id === params.id);
      if (!item) throw new ApiError(404, "پیام خودکار پیدا نشد.");
      if (item.system) throw new ApiError(403, "پیام‌های سیستمی قابل حذف نیستند.");
      db.smsAutomations = db.smsAutomations.filter(
        (automation) => automation.id !== params.id,
      ) as typeof db.smsAutomations;
      return { ok: true };
    },
  },
  {
    method: "GET",
    pattern: "/sms-messages",
    handler: ({ query }) => {
      const rows = byQuery(db.smsMessages, query, (m) => `${m.recipient} ${m.text}`);
      return { items: rows, total: rows.length };
    },
  },
  {
    method: "POST",
    pattern: "/sms-messages",
    handler: ({ body }) => {
      const item = {
        id: uid("sm"),
        recipient: String(body.recipient ?? ""),
        text: String(body.text ?? ""),
        sentAt: now(),
        recipientsCount: Number(body.recipientsCount ?? 1),
        status: "queued" as const,
        createdAt: now(),
      };
      db.smsMessages.unshift(item);
      return item;
    },
  },
  {
    method: "GET",
    pattern: "/ping",
    handler: () => ({ ok: true, date: formatDateNumeric(new Date()) }),
  },
];

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * In-memory adapter that behaves like the real REST API: same paths,
 * same payload shapes, same error semantics (see `docs/BACKEND.md`).
 */
export async function handleMockRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  await delay(Math.max(0, Number(process.env.NEXT_PUBLIC_MOCK_LATENCY ?? 220)));

  const method = options.method ?? "GET";
  const separator = path.indexOf("?");
  const cleanPath = separator === -1 ? path : path.slice(0, separator);
  const query = new URLSearchParams(separator === -1 ? "" : path.slice(separator + 1));

  for (const route of ROUTES) {
    if (route.method !== "*" && route.method !== method) continue;
    const params = matches(route.pattern, cleanPath);
    if (!params) continue;
    const body = (options.body ?? {}) as Record<string, unknown>;
    const result = route.handler({ params, query, body });
    return limitResult(result, query) as T;
  }

  throw new ApiError(404, `مسیر ${method} ${cleanPath} در API تعریف نشده است.`);
}

/**
 * Applies the common `limit`/`offset` query contract to every list response.
 * `total` keeps the unpaged count so callers can show «X از Y».
 */
function limitResult(result: unknown, query: URLSearchParams): unknown {
  if (!result || typeof result !== "object" || !("items" in result)) return result;
  const items = (result as { items?: unknown }).items;
  if (!Array.isArray(items)) return result;

  const rawLimit = Number(query.get("limit") ?? 0);
  const rawOffset = Number(query.get("offset") ?? 0);
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.floor(rawLimit) : 0;
  const offset = Number.isFinite(rawOffset) && rawOffset > 0 ? Math.floor(rawOffset) : 0;
  if (!limit && !offset) return result;

  return {
    ...(result as Record<string, unknown>),
    items: items.slice(offset, limit ? offset + limit : undefined),
  };
}
