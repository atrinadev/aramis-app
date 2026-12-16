/**
 * Domain models shared by the UI, the mock adapter and the future backend.
 * All money values are raw Toman numbers; all timestamps are ISO strings.
 * Formatting is a presentation concern (see `lib/format`).
 */

export type ID = string;
export type ISODateString = string;
export type Money = number;

export type UserRole = "clinic-admin" | "specialist" | "reception" | "finance";
export type Gender = "female" | "male";

export type AppointmentStatus = "scheduled" | "done" | "canceled";
export type PaymentStatus = "paid" | "partial" | "unpaid";
export type PlanStatus = "active" | "paused" | "canceled" | "completed";
export type ActiveStatus = "active" | "inactive";
export type RoomStatus = "free" | "in-use" | "disabled";
export type SmsStatus = "sent" | "queued";
export type InvoiceStatus = "unpaid" | "partial" | "paid" | "cancelled";
export type TransactionMethod = "cash" | "pos" | "online" | "transfer" | "card" | "other";
export type TransactionDirection = "in" | "out";
export type DiscountType = "fixed" | "percent";

export interface Entity {
  id: ID;
  createdAt: ISODateString;
}

export interface Patient extends Entity {
  name: string;
  phone: string;
  birthDate: ISODateString | null;
  gender: Gender;
  address: string;
  job: string;
}

export interface Specialist extends Entity {
  name: string;
  specialty: string;
  phone: string;
  licenseNo: string;
  clinicSharePct: number;
  sessionsCount: number;
  status: ActiveStatus;
}

export interface StaffMember extends Entity {
  name: string;
  jobTitle: string;
  phone: string;
  accessLevel: UserRole;
  status: ActiveStatus;
  joinedAt: ISODateString | null;
}

export interface ClinicAdmin extends Entity {
  name: string;
  phone: string;
  role: Extract<UserRole, "clinic-admin" | "finance">;
  status: ActiveStatus;
}

export interface Room extends Entity {
  name: string;
  capacity: number;
  usage: string;
  status: RoomStatus;
}

export interface Service extends Entity {
  specialistId: ID;
  title: string;
  durationMin: number;
  price: Money;
  status: ActiveStatus;
}

export interface Appointment extends Entity {
  patientId: ID;
  patientName: string;
  specialistId: ID;
  specialistName: string;
  /** Links the session to the specialist's catalogue service when known. */
  serviceId?: ID | null;
  serviceTitle: string;
  startsAt: ISODateString;
  durationMin: number;
  roomId: ID | null;
  roomName: string | null;
  status: AppointmentStatus;
  paymentStatus: PaymentStatus;
  amount: Money;
  planId: ID | null;
  /** Invoice raised for this session, when one has been assigned. */
  invoiceId?: ID | null;
  invoiceNumber?: string | null;
  /** Settlement that included this session, when finalized. */
  settlementId?: ID | null;
  settlementNumber?: string | null;
}

export interface Assessment extends Entity {
  patientName: string;
  phone: string;
  specialistId: ID;
  specialistName: string;
  type: string;
  startsAt: ISODateString;
  status: AppointmentStatus;
  paymentStatus: PaymentStatus;
  amount: Money;
}

export interface TreatmentPlan extends Entity {
  title: string;
  patientId: ID;
  patientName: string;
  specialistId: ID;
  specialistName: string;
  status: PlanStatus;
  sessionsCount: number;
  completedSessions: number;
  startsAt: ISODateString;
  notes: string;
}

/** One billable session inside an invoice. */
export interface InvoiceLine {
  appointmentId: ID;
  serviceTitle: string;
  specialistId: ID;
  specialistName: string;
  startsAt: ISODateString;
  amount: Money;
}

export interface Invoice extends Entity {
  number: string;
  patientId: ID;
  patientName: string;
  issuedAt: ISODateString;
  dueDate?: ISODateString | null;
  sessions: number;
  /** Session lines, grouped by service in the UI. */
  items: InvoiceLine[];
  subtotal: Money;
  discountType: DiscountType;
  discountValue: number;
  discount: Money;
  total: Money;
  paid: Money;
  status: InvoiceStatus;
  notes?: string;
  createdBy?: string;
  cancelledAt?: ISODateString | null;
  cancelReason?: string | null;
  /** Legacy single-appointment link kept for old rows. */
  appointmentId?: ID | null;
  appointmentStartsAt?: ISODateString | null;
}

/** Per-room activity projection used by the rooms usage chart. */
export interface RoomUsage {
  roomId: ID;
  roomName: string;
  sessions: number;
  minutes: number;
  status: RoomStatus;
}

export type FinancialDocumentType = "invoice" | "settlement";

/** Explicit amount of a transaction assigned to an invoice or settlement. */
export interface TransactionAllocation {
  id: ID;
  documentType: FinancialDocumentType;
  documentId: ID;
  documentNumber: string;
  amount: Money;
}

export interface Transaction extends Entity {
  number: string;
  patientId: ID | null;
  patientName: string | null;
  specialistId?: ID | null;
  specialistName?: string | null;
  counterpartyName?: string | null;
  occurredAt: ISODateString;
  title: string;
  amount: Money;
  method: TransactionMethod;
  /** Legacy display field; allocations are the source of truth. */
  invoiceNumber: string | null;
  direction: TransactionDirection;
  notes?: string;
  createdBy?: string;
  allocations: TransactionAllocation[];
}

export type SettlementStatus = "draft" | "pending" | "approved" | "partial" | "paid" | "cancelled";

/** One completed session included in a specialist settlement. */
export interface SettlementLine {
  appointmentId: ID;
  patientId: ID;
  patientName: string;
  serviceTitle: string;
  startsAt: ISODateString;
  serviceAmount: Money;
  commissionPct: number;
  share: Money;
}

export interface Settlement extends Entity {
  number: string;
  specialistId: ID;
  specialistName: string;
  periodStart: ISODateString;
  periodEnd: ISODateString;
  lines: SettlementLine[];
  totalRevenue: Money;
  totalEntitlement: Money;
  paid: Money;
  status: SettlementStatus;
  notes?: string;
  createdBy?: string;
  approvedAt?: ISODateString | null;
  cancelledAt?: ISODateString | null;
  cancelReason?: string | null;
}

export interface FinancialAuditEntry {
  id: ID;
  documentType: "invoice" | "settlement" | "transaction";
  documentId: ID;
  documentNumber: string;
  action: "created" | "updated" | "payment_allocated" | "approved" | "cancelled" | "status_changed";
  description: string;
  actor: string;
  createdAt: ISODateString;
}

export interface SmsMessage extends Entity {
  recipient: string;
  text: string;
  sentAt: ISODateString;
  recipientsCount: number;
  status: SmsStatus;
}

export type SmsTemplateCategory =
  | "appointment"
  | "session"
  | "financial"
  | "promotional"
  | "custom";

/** Named list of contacts used as an SMS audience. */
export interface ContactGroup extends Entity {
  name: string;
  patientIds: ID[];
  /** Built-in groups are available to everyone and cannot be deleted. */
  system: boolean;
  /** Hydrated members; list responses may include them for recipient chips. */
  members?: Patient[];
}

export type SmsRecurrenceUnit = "daily" | "weekly" | "monthly";

/** Recurring schedule of a user-created automated SMS. */
export interface SmsRecurrence {
  unit: SmsRecurrenceUnit;
  /** Persian week index, 0 = Saturday … 6 = Friday. */
  weekday?: number;
  /** 1–31, used by monthly schedules. */
  monthDay?: number;
  /** 24h local time, `HH:MM`. */
  time: string;
}

export interface SmsAutomation extends Entity {
  title: string;
  text: string;
  category: SmsTemplateCategory;
  audience: string;
  /** Readable schedule/trigger, e.g. «روز ۱ هر ماه ساعت ۱۰:۰۰». */
  scheduleLabel: string;
  recurrence: SmsRecurrence | null;
  enabled: boolean;
  /** System automations can only be enabled/disabled. */
  system: boolean;
}

export interface Notification extends Entity {
  title: string;
  description: string;
  readAt: ISODateString | null;
  href: string | null;
}

/* ------------------------------------------------------------------ */
/* Dashboard / reporting projections                                   */
/* ------------------------------------------------------------------ */

export interface Kpi {
  id: string;
  label: string;
  value: number;
  format: "number" | "money-compact" | "percent";
  deltaPct: number | null;
  note: string;
  tone: "brand" | "success" | "warning" | "violet" | "danger";
  icon: string;
  sparkline: number[];
}

export interface ChartSeries {
  id: string;
  label: string;
  data: number[];
  color?: string;
}

export interface TrendBlock {
  labels: string[];
  current: ChartSeries;
  previous: ChartSeries;
}

export interface SegmentBlock {
  total: number;
  centerLabel: string;
  segments: { id: string; label: string; value: number; color: string }[];
}

export interface SpecialistPerformance {
  names: string[];
  current: ChartSeries;
  previous: ChartSeries;
}

export interface DashboardSummary {
  generatedAt: ISODateString;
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

export interface FinancialReport {
  kpis: Kpi[];
  monthlyRevenue: TrendBlock;
  bySpecialist: {
    specialistId: ID;
    name: string;
    sessions: number;
    revenue: Money;
    clinicShare: Money;
  }[];
}

export interface FinancialSummary {
  kpis: Kpi[];
  invoices: Invoice[];
  transactions: Transaction[];
  settlements?: Settlement[];
}

export interface ListResult<T> {
  items: T[];
  total: number;
}
