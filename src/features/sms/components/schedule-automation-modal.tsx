"use client";

import { useEffect, useState } from "react";
import type { SmsAutomation, SmsRecurrenceUnit, SmsTemplateCategory } from "@/lib/api/types";
import {
  Button,
  Combobox,
  Field,
  FormGrid,
  Modal,
  OPTIONS_LIMIT,
  Select,
  Textarea,
  TextInput,
  useConfirm,
} from "@/components/ui";
import { Icon } from "@/components/icons";
import {
  SMS_HOUR_OPTIONS,
  SMS_MINUTE_OPTIONS,
  SMS_MONTH_DAY_OPTIONS,
  SMS_RECURRENCE_UNITS,
  SMS_WEEKDAY_OPTIONS,
  recurrenceLabel,
} from "@/lib/format/recurrence";
import { formatNumber } from "@/lib/format/numbers";
import { smsApi, type SmsAutomationInput } from "../api";

export interface AutomationDefaults {
  title: string;
  text: string;
  category: SmsTemplateCategory;
  audience: string;
}

/** Create a recurring automated SMS, or edit an existing custom one. */
export function ScheduleAutomationModal({
  open,
  onClose,
  mode,
  initial,
  defaults,
  onSubmit,
  onDelete,
  pending = false,
  deleting = false,
}: {
  open: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  initial?: SmsAutomation;
  defaults?: AutomationDefaults;
  onSubmit: (input: SmsAutomationInput) => void;
  onDelete?: () => void;
  pending?: boolean;
  deleting?: boolean;
}) {
  const confirm = useConfirm();
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [audience, setAudience] = useState("");
  const [unit, setUnit] = useState<SmsRecurrenceUnit>("monthly");
  const [weekday, setWeekday] = useState("0");
  const [monthDay, setMonthDay] = useState("1");
  const [hour, setHour] = useState("09");
  const [minute, setMinute] = useState("00");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const source = initial
      ? {
          title: initial.title,
          text: initial.text,
          audience: initial.audience,
          recurrence: initial.recurrence,
        }
      : {
          title: defaults?.title ?? "پیام خودکار",
          text: defaults?.text ?? "",
          audience: defaults?.audience ?? "همه مراجعان",
          recurrence: null,
        };
    setTitle(source.title);
    setText(source.text);
    setAudience(source.audience);
    setUnit(source.recurrence?.unit ?? "monthly");
    setWeekday(String(source.recurrence?.weekday ?? 0));
    setMonthDay(String(source.recurrence?.monthDay ?? 1));
    const [sourceHour, sourceMinute] = (source.recurrence?.time ?? "09:00").split(":");
    setHour(sourceHour || "09");
    setMinute(sourceMinute || "00");
    setError("");
    // Re-seed only when the dialog opens or a different automation is edited.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial?.id]);

  const schedule = recurrenceLabel({
    unit,
    weekday: unit === "weekly" ? Number(weekday) : undefined,
    monthDay: unit === "monthly" ? Number(monthDay) : undefined,
    time: `${hour}:${minute}`,
  });

  const submit = () => {
    if (!title.trim()) return setError("عنوان پیام خودکار را وارد کنید.");
    if (!text.trim()) return setError("متن پیام را وارد کنید.");
    if (!audience) return setError("گروه گیرندگان را انتخاب کنید.");

    onSubmit({
      title: title.trim(),
      text: text.trim(),
      category: initial?.category ?? defaults?.category ?? "custom",
      audience,
      recurrence: {
        unit,
        weekday: unit === "weekly" ? Number(weekday) : undefined,
        monthDay: unit === "monthly" ? Number(monthDay) : undefined,
        time: `${hour}:${minute}`,
      },
      enabled: initial?.enabled ?? true,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={mode === "edit" ? "ویرایش پیام خودکار" : "زمان‌بندی ارسال خودکار"}
      description={
        mode === "edit"
          ? "متن و زمان‌بندی این پیام خودکار را به‌روزرسانی کنید."
          : "پیام فعلی را با یک زمان‌بندی تکرارشونده ذخیره کنید تا در پنل پیام‌های خودکار نمایش داده شود."
      }
      footer={
        <>
          {mode === "edit" && onDelete && (
            <Button
              variant="danger"
              icon="trash"
              loading={deleting}
              className="me-auto"
              onClick={async () => {
                const ok = await confirm({
                  title: `حذف ${initial?.title ?? "پیام خودکار"}`,
                  description: "این پیام خودکار برای همیشه حذف می‌شود.",
                  confirmLabel: "حذف پیام",
                  tone: "danger",
                });
                if (ok) onDelete();
              }}
            >
              حذف پیام
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            انصراف
          </Button>
          <Button icon="clock" onClick={submit} loading={pending}>
            {mode === "edit" ? "ذخیره تغییرات" : "ذخیره زمان‌بندی"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <FormGrid columns={2}>
          <Field
            label="عنوان پیام"
            required
            htmlFor="automation-title"
            error={error && !title.trim() ? error : undefined}
          >
            <TextInput
              id="automation-title"
              placeholder="مثلاً یادآوری ماهانه تسویه"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setError("");
              }}
            />
          </Field>

          <Field label="گروه گیرندگان" required htmlFor="automation-audience">
            <Combobox
              id="automation-audience"
              value={audience}
              placeholder="انتخاب گروه"
              searchPlaceholder="جستجوی گروه مخاطب…"
              selectedLabel={audience}
              fetchOptions={async (query) => {
                const result = await smsApi.groups({ q: query, limit: OPTIONS_LIMIT });
                return {
                  items: result.items.map((group) => ({
                    value: group.name,
                    label: group.name,
                    description: `${formatNumber(group.patientIds.length)} مخاطب`,
                    data: group,
                  })),
                  total: result.total,
                };
              }}
              onChange={(value) => {
                setAudience(value);
                setError("");
              }}
            />
          </Field>
        </FormGrid>

        <div className="rounded-xl border border-line bg-field/50 p-3.5">
          <p className="mb-2 text-[12.5px] font-semibold text-fg2">زمان‌بندی تکرار</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="تکرار" htmlFor="automation-unit">
              <Select
                id="automation-unit"
                options={SMS_RECURRENCE_UNITS}
                value={unit}
                onChange={(event) => setUnit(event.target.value as SmsRecurrenceUnit)}
              />
            </Field>

            {unit === "weekly" && (
              <Field label="روز هفته" htmlFor="automation-weekday">
                <Select
                  id="automation-weekday"
                  options={SMS_WEEKDAY_OPTIONS}
                  value={weekday}
                  onChange={(event) => setWeekday(event.target.value)}
                />
              </Field>
            )}

            {unit === "monthly" && (
              <Field label="روز ماه" htmlFor="automation-monthday">
                <Select
                  id="automation-monthday"
                  options={SMS_MONTH_DAY_OPTIONS}
                  value={monthDay}
                  onChange={(event) => setMonthDay(event.target.value)}
                />
              </Field>
            )}

            <Field label="ساعت ارسال" htmlFor="automation-hour">
              <div className="flex items-center gap-2">
                <Select
                  id="automation-hour"
                  aria-label="ساعت"
                  options={SMS_HOUR_OPTIONS}
                  value={hour}
                  onChange={(event) => setHour(event.target.value)}
                />
                <span className="text-soft">:</span>
                <Select
                  aria-label="دقیقه"
                  options={SMS_MINUTE_OPTIONS}
                  value={minute}
                  onChange={(event) => setMinute(event.target.value)}
                />
              </div>
            </Field>
          </div>

          <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-brand-soft/70 px-3 py-2 text-[12px] text-brand">
            <Icon name="clock" size={14} />
            <span>
              ارسال خودکار <strong className="font-semibold">{schedule}</strong> برای «
              {audience || "—"}»
            </span>
          </div>
        </div>

        <Field
          label="متن پیام"
          required
          htmlFor="automation-text"
          description="متغیرهایی مثل [نام مخاطب] هنگام ارسال با اطلاعات هر مخاطب پر می‌شوند."
        >
          <Textarea
            id="automation-text"
            rows={5}
            placeholder="متن پیام خودکار…"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setError("");
            }}
          />
        </Field>

        {error && <p className="text-[12px] text-bad">{error}</p>}
      </div>
    </Modal>
  );
}
