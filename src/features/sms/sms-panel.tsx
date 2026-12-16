"use client";

import { useState } from "react";
import type { SmsMessage } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import {
  Button,
  DataTable,
  OPTIONS_LIMIT,
  PageHeader,
  SearchInput,
  type Column,
} from "@/components/ui";
import { DateCell } from "@/features/shared/cells";
import { ListCard } from "@/features/shared/list-card";
import { SmsStatusBadge } from "@/features/shared/status";
import { formatNumber } from "@/lib/format/numbers";
import { toast } from "@/lib/toast-store";
import { smsApi, type SmsAutomationInput } from "./api";
import { SendSmsCard } from "./components/send-sms-card";
import { AutomationsCard } from "./components/automations-card";
import { ContactGroupModal } from "./components/contact-group-modal";

/** SMS workspace: composer, automated flows and delivery history. */
export function SmsPanel() {
  const [q, setQ] = useState("");
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [pendingAutomationId, setPendingAutomationId] = useState<string | null>(null);

  const groups = useQuery("contact-groups", () => smsApi.groups({ limit: OPTIONS_LIMIT }));
  const automations = useQuery("sms:automations", smsApi.automations);
  const history = useQuery(`sms:list:${q}`, () => smsApi.list({ q }));

  const createGroup = useMutation(smsApi.createGroup, {
    invalidate: "contact-groups",
    onSuccess: () => {
      setGroupModalOpen(false);
      toast.success("گروه مخاطب ساخته شد.");
    },
    onError: (error) => toast.error("ساخت گروه مخاطب ناموفق بود.", error.message),
  });

  const removeGroup = useMutation(smsApi.removeGroup, {
    invalidate: ["contact-groups", "sms:automations"],
    onSuccess: () => toast.success("گروه مخاطب حذف شد."),
    onError: (error) => toast.error("حذف گروه مخاطب ناموفق بود.", error.message),
  });

  const createAutomation = useMutation(smsApi.createAutomation, {
    invalidate: "sms:automations",
    onSuccess: () => toast.success("پیام خودکار زمان‌بندی شد."),
    onError: (error) => toast.error("ذخیره پیام خودکار ناموفق بود.", error.message),
  });

  const updateAutomation = useMutation(smsApi.updateAutomation, {
    invalidate: "sms:automations",
    onSuccess: () => toast.success("پیام خودکار به‌روزرسانی شد."),
    onError: (error) => toast.error("به‌روزرسانی پیام خودکار ناموفق بود.", error.message),
  });

  const removeAutomation = useMutation(smsApi.removeAutomation, {
    invalidate: "sms:automations",
    onSuccess: () => toast.success("پیام خودکار حذف شد."),
    onError: (error) => toast.error("حذف پیام خودکار ناموفق بود.", error.message),
  });

  const runAutomationUpdate = (id: string, input: Partial<SmsAutomationInput>) => {
    setPendingAutomationId(id);
    void updateAutomation.run(id, input).finally(() => setPendingAutomationId(null));
  };

  const runAutomationDelete = (id: string) => {
    setPendingAutomationId(id);
    void removeAutomation.run(id).finally(() => setPendingAutomationId(null));
  };

  const columns: Column<SmsMessage>[] = [
    { id: "date", header: "تاریخ", cell: (row) => <DateCell value={row.sentAt} time /> },
    {
      id: "recipient",
      header: "گیرنده",
      cell: (row) => <span className="font-medium text-fg">{row.recipient}</span>,
    },
    {
      id: "text",
      header: "متن پیام",
      cell: (row) => <span className="line-clamp-2 max-w-[420px] text-fg2">{row.text}</span>,
    },
    {
      id: "count",
      header: "تعداد",
      cell: (row) => <span className="tabular">{formatNumber(row.recipientsCount)}</span>,
    },
    { id: "status", header: "وضعیت", cell: (row) => <SmsStatusBadge status={row.status} /> },
  ];

  return (
    <>
      <PageHeader
        title="پنل پیامک"
        description="پیامک گروهی یا فردی بفرستید، ارسال‌های خودکار را مدیریت کنید و تاریخچه ارسال‌ها را ببینید."
        actions={
          <Button icon="userPlus" onClick={() => setGroupModalOpen(true)}>
            ایجاد گروه مخاطب
          </Button>
        }
      />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <SendSmsCard
          onCreateAutomation={(input) => void createAutomation.run(input)}
          automationPending={createAutomation.isPending}
        />

        <AutomationsCard
          automations={automations.data?.items ?? []}
          isLoading={automations.isLoading}
          error={automations.error}
          onRetry={automations.refetch}
          onToggle={(item) => runAutomationUpdate(item.id, { enabled: !item.enabled })}
          onUpdate={(item, input) => runAutomationUpdate(item.id, input)}
          onDelete={(item) => runAutomationDelete(item.id)}
          pendingId={pendingAutomationId}
        />
      </div>

      <ListCard
        title="سابقه پیام‌های ارسالی"
        description={history.data ? `${formatNumber(history.data.total)} پیام` : undefined}
        toolbar={
          <SearchInput
            value={q}
            onChange={setQ}
            placeholder="جستجوی گیرنده یا متن…"
            className="w-[240px]"
          />
        }
      >
        <DataTable
          columns={columns}
          rows={history.data?.items ?? []}
          getRowKey={(row) => row.id}
          isLoading={history.isLoading}
          error={history.error}
          onRetry={history.refetch}
          maxHeight="max-h-[520px]"
          minWidth="min-w-[760px]"
          empty={<p className="py-10 text-center text-[13px] text-mute">پیامی ارسال نشده است.</p>}
        />
      </ListCard>

      <ContactGroupModal
        open={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
        groups={groups.data?.items ?? []}
        onCreate={(input) => void createGroup.run(input)}
        onDelete={(id) => void removeGroup.run(id)}
        pending={createGroup.isPending}
        deleting={removeGroup.isPending}
      />
    </>
  );
}
