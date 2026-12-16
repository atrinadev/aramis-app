import { Badge, type Tone } from "@/components/ui";
import type {
  ActiveStatus,
  AppointmentStatus,
  InvoiceStatus,
  PaymentStatus,
  PlanStatus,
  RoomStatus,
  SettlementStatus,
  SmsStatus,
  TransactionDirection,
  TransactionMethod,
  UserRole,
} from "@/lib/api/types";
import { roleLabel } from "@/lib/auth/types";

type Meta = { label: string; tone: Tone };

export const APPOINTMENT_STATUS: Record<AppointmentStatus, Meta> = {
  scheduled: { label: "در انتظار", tone: "warning" },
  done: { label: "انجام شده", tone: "success" },
  canceled: { label: "لغو شده", tone: "danger" },
};

export const PAYMENT_STATUS: Record<PaymentStatus, Meta> = {
  paid: { label: "پرداخت شده", tone: "success" },
  partial: { label: "پرداخت جزئی", tone: "warning" },
  unpaid: { label: "پرداخت نشده", tone: "danger" },
};

export const PLAN_STATUS: Record<PlanStatus, Meta> = {
  active: { label: "فعال", tone: "success" },
  paused: { label: "متوقف", tone: "warning" },
  canceled: { label: "لغو شده", tone: "danger" },
  completed: { label: "تکمیل شده", tone: "brand" },
};

export const ACTIVE_STATUS: Record<ActiveStatus, Meta> = {
  active: { label: "فعال", tone: "success" },
  inactive: { label: "غیرفعال", tone: "neutral" },
};

export const ROOM_STATUS: Record<RoomStatus, Meta> = {
  free: { label: "آزاد", tone: "success" },
  "in-use": { label: "در حال استفاده", tone: "warning" },
  disabled: { label: "غیرفعال", tone: "neutral" },
};

export const INVOICE_STATUS: Record<InvoiceStatus, Meta> = {
  paid: { label: "تسویه شده", tone: "success" },
  partial: { label: "پرداخت جزئی", tone: "warning" },
  unpaid: { label: "پرداخت نشده", tone: "danger" },
  cancelled: { label: "لغو شده", tone: "neutral" },
};

export const SETTLEMENT_STATUS: Record<SettlementStatus, Meta> = {
  draft: { label: "پیش‌نویس", tone: "neutral" },
  pending: { label: "در انتظار تأیید", tone: "warning" },
  approved: { label: "تأیید شده", tone: "info" },
  partial: { label: "پرداخت جزئی", tone: "warning" },
  paid: { label: "تسویه شده", tone: "success" },
  cancelled: { label: "لغو شده", tone: "neutral" },
};

export const SMS_STATUS: Record<SmsStatus, Meta> = {
  sent: { label: "ارسال شده", tone: "success" },
  queued: { label: "در صف", tone: "warning" },
};

export const TRANSACTION_METHOD: Record<TransactionMethod, string> = {
  cash: "نقدی",
  pos: "کارتخوان",
  online: "درگاه آنلاین",
  transfer: "انتقال بانکی",
  card: "کارت به کارت",
  other: "سایر",
};

export const TRANSACTION_DIRECTION: Record<TransactionDirection, Meta> = {
  in: { label: "ورودی", tone: "success" },
  out: { label: "خروجی", tone: "danger" },
};

export const optionsOf = <T extends string>(map: Record<T, Meta>) =>
  (Object.entries(map) as [T, Meta][]).map(([value, meta]) => ({ value, label: meta.label }));

const labelOf = (map: Record<string, Meta>, key: string) => map[key]?.label ?? key;

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  const meta = APPOINTMENT_STATUS[status];
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const meta = PAYMENT_STATUS[status];
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function PlanStatusBadge({ status }: { status: PlanStatus }) {
  const meta = PLAN_STATUS[status];
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function ActiveStatusBadge({ status }: { status: ActiveStatus }) {
  const meta = ACTIVE_STATUS[status];
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function RoomStatusBadge({ status }: { status: RoomStatus }) {
  const meta = ROOM_STATUS[status];
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const meta = INVOICE_STATUS[status];
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function SmsStatusBadge({ status }: { status: SmsStatus }) {
  const meta = SMS_STATUS[status];
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function SettlementStatusBadge({ status }: { status: SettlementStatus }) {
  const meta = SETTLEMENT_STATUS[status];
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function TransactionMethodBadge({ method }: { method: TransactionMethod }) {
  return <Badge tone="neutral">{TRANSACTION_METHOD[method]}</Badge>;
}

export function TransactionDirectionBadge({ direction }: { direction: TransactionDirection }) {
  const meta = TRANSACTION_DIRECTION[direction];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function AccessLevelBadge({ role }: { role: UserRole }) {
  return <Badge tone={role === "clinic-admin" ? "brand" : "neutral"}>{roleLabel(role)}</Badge>;
}

export { labelOf };
