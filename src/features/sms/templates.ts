import type { Tone } from "@/components/ui";
import type { SmsTemplateCategory } from "@/lib/api/types";

export type SmsVariableKind = "contact" | "date" | "time" | "amount" | "text" | "phone";

export interface SmsVariableDef {
  /** Token shown inside the editor, e.g. `[نام مخاطب]`. */
  label: string;
  kind: SmsVariableKind;
}

export interface SmsTemplate {
  id: string;
  label: string;
  category: SmsTemplateCategory;
  text: string;
  variables: SmsVariableDef[];
}

export const SMS_VARIABLES = {
  contact: { label: "نام مخاطب", kind: "contact" },
  appointmentDate: { label: "تاریخ نوبت", kind: "date" },
  appointmentTime: { label: "ساعت نوبت", kind: "time" },
  sessionTime: { label: "ساعت جلسه", kind: "time" },
  amount: { label: "مبلغ بدهی", kind: "amount" },
  offer: { label: "عنوان پیشنهاد", kind: "text" },
  expiry: { label: "تاریخ انقضا", kind: "date" },
  clinicPhone: { label: "شماره تماس کلینیک", kind: "phone" },
} satisfies Record<string, SmsVariableDef>;

export const SMS_TEMPLATES: SmsTemplate[] = [
  {
    id: "appointment",
    label: "یادآوری نوبت",
    category: "appointment",
    text: "سلام [نام مخاطب]، نوبت شما در تاریخ [تاریخ نوبت] ساعت [ساعت نوبت] در کلینیک آرامیس برگزار می‌شود. لطفاً ۱۰ دقیقه پیش از موعد حاضر باشید.",
    variables: [
      SMS_VARIABLES.contact,
      SMS_VARIABLES.appointmentDate,
      SMS_VARIABLES.appointmentTime,
    ],
  },
  {
    id: "session",
    label: "اطلاع‌رسانی جلسه",
    category: "session",
    text: "سلام [نام مخاطب]، یادآوری می‌کنیم جلسه شما فردا ساعت [ساعت جلسه] در کلینیک آرامیس برگزار می‌شود.",
    variables: [SMS_VARIABLES.contact, SMS_VARIABLES.sessionTime],
  },
  {
    id: "financial",
    label: "تسویه مالی",
    category: "financial",
    text: "سلام [نام مخاطب]، مبلغ [مبلغ بدهی] از فاکتور شما باقی مانده است. لطفاً نسبت به تسویه اقدام فرمایید.",
    variables: [SMS_VARIABLES.contact, SMS_VARIABLES.amount],
  },
  {
    id: "promotional",
    label: "پیام تبلیغاتی",
    category: "promotional",
    text: "سلام [نام مخاطب]، [عنوان پیشنهاد] با تخفیف ویژه تا [تاریخ انقضا] در کلینیک آرامیس. رزرو نوبت: [شماره تماس کلینیک]",
    variables: [
      SMS_VARIABLES.contact,
      SMS_VARIABLES.offer,
      SMS_VARIABLES.expiry,
      SMS_VARIABLES.clinicPhone,
    ],
  },
];

export const SMS_CATEGORY_META: Record<SmsTemplateCategory, { label: string; tone: Tone }> = {
  appointment: { label: "یادآوری نوبت", tone: "info" },
  session: { label: "اطلاع‌رسانی جلسه", tone: "violet" },
  financial: { label: "تسویه مالی", tone: "warning" },
  promotional: { label: "تبلیغاتی", tone: "brand" },
  custom: { label: "اختصاصی", tone: "neutral" },
};

export const smsTemplateById = (id: string) => SMS_TEMPLATES.find((template) => template.id === id);

const TOKEN = /\[([^\]]+)\]/g;

export function findSmsVariable(label: string): SmsVariableDef | undefined {
  return Object.values(SMS_VARIABLES).find((variable) => variable.label === label);
}

/** Strip the variable brackets so a raw automation reads naturally in previews. */
export function messagePreview(text: string): string {
  return text.replace(TOKEN, (_, label: string) => label);
}

/** Variables actually used by a raw message, in first-appearance order. */
export function variablesInText(text: string): SmsVariableDef[] {
  const seen = new Set<string>();
  const found: SmsVariableDef[] = [];
  for (const match of text.matchAll(TOKEN)) {
    const variable = findSmsVariable(match[1]);
    if (!variable || seen.has(variable.label)) continue;
    seen.add(variable.label);
    found.push(variable);
  }
  return found;
}
