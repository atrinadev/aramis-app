"use client";

import { useMemo, useState } from "react";
import type { ContactGroup } from "@/lib/api/types";
import { useMutation } from "@/lib/hooks/use-mutation";
import {
  Badge,
  Button,
  Card,
  CardFooter,
  CardHeader,
  Combobox,
  Field,
  OPTIONS_LIMIT,
  Select,
} from "@/components/ui";
import { Icon } from "@/components/icons";
import { formatNumber } from "@/lib/format/numbers";
import { toast } from "@/lib/toast-store";
import { contactGroupOption } from "@/features/shared/combobox-options";
import { smsApi, type SmsAutomationInput } from "../api";
import { smsTemplateById, SMS_TEMPLATES } from "../templates";
import { MessageEditor, type MessageEditorValue } from "./message-editor";
import { RecipientField, type SmsRecipient } from "./recipient-field";
import { ScheduleAutomationModal } from "./schedule-automation-modal";

const EMPTY_MESSAGE: MessageEditorValue = { draft: "", raw: "", hasUnresolved: false };

/** Composer for one-off (or manually scheduled) SMS campaigns. */
export function SendSmsCard({
  onCreateAutomation,
  automationPending,
}: {
  onCreateAutomation: (input: SmsAutomationInput) => void;
  automationPending: boolean;
}) {
  const [templateId, setTemplateId] = useState("");
  const [group, setGroup] = useState<ContactGroup | null>(null);
  const [recipients, setRecipients] = useState<SmsRecipient[]>([]);
  const [message, setMessage] = useState<MessageEditorValue>(EMPTY_MESSAGE);
  const [editorNonce, setEditorNonce] = useState(0);
  const [scheduleOpen, setScheduleOpen] = useState(false);

  const template = smsTemplateById(templateId);

  const fetchGroups = async (query: string) => {
    const result = await smsApi.groups({ q: query, limit: OPTIONS_LIMIT });
    return { items: result.items.map(contactGroupOption), total: result.total };
  };

  const mutation = useMutation(smsApi.send, {
    invalidate: "sms",
    onSuccess: () => {
      setMessage(EMPTY_MESSAGE);
      setTemplateId("");
      setEditorNonce((value) => value + 1);
      toast.success("پیام در صف ارسال قرار گرفت.");
    },
    onError: (error) => toast.error("ارسال پیام ناموفق بود.", error.message),
  });

  const resetMessage = (text: string) => {
    setEditorNonce((value) => value + 1);
    setMessage({
      draft: text,
      raw: text,
      hasUnresolved: /\[[^\]]+\]/.test(text),
    });
  };

  const selectTemplate = (id: string) => {
    setTemplateId(id);
    const next = smsTemplateById(id);
    resetMessage(next?.text ?? "");
  };

  const selectGroup = (next?: ContactGroup) => {
    setGroup(next ?? null);
    if (!next) return;
    const members = (next.members ?? [])
      .filter((patient) => Boolean(patient))
      .map((patient) => ({
        id: `patient-${patient.id}`,
        name: patient.name,
        phone: patient.phone,
        patientId: patient.id,
      }));
    setRecipients(members);
  };

  const validateMessage = () => {
    if (recipients.length === 0) {
      toast.error("حداقل یک گیرنده انتخاب کنید.");
      return false;
    }
    if (!message.draft.trim()) {
      toast.error("متن پیام را وارد کنید.");
      return false;
    }
    if (message.hasUnresolved) {
      toast.error("مقدار متغیرهای پیام را مشخص کنید.", "برای تعیین مقدار روی هر متغیر کلیک کنید.");
      return false;
    }
    return true;
  };

  const recipientLabel = useMemo(() => {
    if (recipients.length === 0) return "";
    if (group && recipients.length === group.patientIds.length) return group.name;
    const first = recipients[0].name ?? recipients[0].phone ?? "گیرنده";
    return recipients.length === 1
      ? first
      : `${first} و ${formatNumber(recipients.length - 1)} نفر دیگر`;
  }, [group, recipients]);

  const submit = () => {
    if (!validateMessage()) return;
    void mutation.run({
      recipient: recipientLabel,
      text: message.draft.trim(),
      recipientsCount: recipients.length,
    });
  };

  const openSchedule = () => {
    if (!message.raw.trim()) {
      toast.error("برای زمان‌بندی، متن پیام را وارد کنید.");
      return;
    }
    setScheduleOpen(true);
  };

  const scheduleDefaults = {
    title: template ? `${template.label} خودکار` : "پیام خودکار",
    text: message.raw,
    category: template?.category ?? ("custom" as const),
    audience: group?.name ?? "همه مراجعان",
  };

  const characters = message.draft.length;
  const smsParts = Math.max(1, Math.ceil(characters / 160));

  return (
    <Card className="flex min-w-0 flex-col">
      <CardHeader
        icon="message"
        title="ارسال پیامک"
        description="قالب آماده را انتخاب کنید یا متن دلخواه بنویسید و برای گروه‌ها و مخاطبان بفرستید."
        action={<Badge tone="neutral">{formatNumber(recipients.length)} گیرنده</Badge>}
      />

      <form
        className="flex flex-col gap-4 px-5 pb-5"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="قالب پیامک" htmlFor="sms-template">
            <Select
              id="sms-template"
              placeholder="بدون قالب — پیام آزاد"
              options={SMS_TEMPLATES.map((item) => ({ value: item.id, label: item.label }))}
              value={templateId}
              onChange={(event) => selectTemplate(event.target.value)}
            />
          </Field>

          <Field
            label="گروه مخاطب"
            htmlFor="sms-group"
            description={
              group
                ? `${formatNumber(group.patientIds.length)} مخاطب به فهرست گیرندگان اضافه می‌شود.`
                : "با انتخاب گروه، مخاطبان آن به گیرندگان اضافه می‌شوند."
            }
          >
            <Combobox<ContactGroup>
              id="sms-group"
              value={group?.id ?? ""}
              placeholder="انتخاب گروه مخاطب"
              searchPlaceholder="جستجوی گروه مخاطب…"
              selectedLabel={group?.name}
              fetchOptions={fetchGroups}
              onChange={(_, option) => selectGroup(option?.data)}
            />
          </Field>
        </div>

        <Field
          label={
            <span className="flex items-center gap-2">
              گیرندگان
              <span className="text-bad">*</span>
            </span>
          }
          htmlFor="sms-recipients"
          description="نام یا شماره را بنویسید و Enter بزنید؛ از پیشنهادهای سیستم هم می‌توانید انتخاب کنید."
        >
          <RecipientField recipients={recipients} onChange={setRecipients} />
        </Field>

        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-[13px] font-medium text-fg2">
              متن پیام
              <span className="text-bad">*</span>
            </span>
            <span className="flex items-center gap-2 text-[11px] text-mute">
              <span className="tabular">{formatNumber(characters)} کاراکتر</span>
              <span className="text-line-strong">|</span>
              <span className="tabular">{formatNumber(smsParts)} پیامک</span>
            </span>
          </div>

          <MessageEditor
            key={editorNonce}
            initialText={template?.text ?? ""}
            onChange={setMessage}
          />

          <p className="flex items-center gap-1 text-[11px] text-mute">
            <Icon name="info" size={12} className="shrink-0 text-soft" />
            روی متغیرهای داخل متن کلیک کنید تا مقدار مخاطب، تاریخ یا مبلغ را مشخص کنید.
          </p>
          {message.hasUnresolved && (
            <p className="text-[11px] text-warn">
              برخی متغیرها هنوز مقدار نگرفته‌اند؛ برای ارسال باید مقدار آن‌ها را ثبت کنید.
            </p>
          )}
        </div>

        <CardFooter className="mt-1 flex-wrap justify-between gap-3 px-0 pb-0">
          <div className="flex min-w-0 items-center gap-2 text-[11.5px] text-mute">
            <Icon name="users" size={13} className="shrink-0 text-soft" />
            <span className="truncate">
              {recipients.length > 0
                ? `${formatNumber(recipients.length)} گیرنده · ${recipientLabel}`
                : "هنوز گیرنده‌ای انتخاب نشده است."}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" icon="clock" onClick={openSchedule}>
              زمان‌بندی ارسال خودکار
            </Button>
            <Button type="submit" icon="message" loading={mutation.isPending}>
              ارسال پیامک
            </Button>
          </div>
        </CardFooter>
      </form>

      <ScheduleAutomationModal
        open={scheduleOpen}
        mode="create"
        defaults={scheduleDefaults}
        onClose={() => setScheduleOpen(false)}
        onSubmit={(input) => {
          onCreateAutomation(input);
          setScheduleOpen(false);
        }}
        pending={automationPending}
      />
    </Card>
  );
}
