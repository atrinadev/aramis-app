"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Settlement, Transaction } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import { useSession } from "@/lib/providers/session-provider";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  ErrorState,
  PageHeader,
  Skeleton,
  useConfirm,
  type Column,
} from "@/components/ui";
import { Icon } from "@/components/icons";
import { DateCell, MoneyCell } from "@/features/shared/cells";
import { DetailGrid } from "@/features/shared/form-page";
import { SettlementStatusBadge, TransactionMethodBadge } from "@/features/shared/status";
import { formatDate } from "@/lib/format/dates";
import { formatMoney, formatNumber } from "@/lib/format/numbers";
import { groupSessionsByService, settlementTotals } from "@/lib/finance/calculations";
import { toast } from "@/lib/toast-store";
import { financeApi } from "./api";
import { AuditTimeline } from "./invoice-view";

/** Settlement statement with grouped sessions, payments and approval workflow. */
export function SettlementView({
  id,
  backHref = "/settlements",
  readOnly = false,
}: {
  id: string;
  backHref?: string;
  readOnly?: boolean;
}) {
  const confirm = useConfirm();
  const { session } = useSession();
  const ownerScope = readOnly ? session?.specialistId : undefined;
  const settlement = useQuery(`settlements:detail:${id}`, () => financeApi.settlement(id));
  const specialistId = settlement.data?.specialistId;
  const transactions = useQuery(
    `transactions:settlement:${specialistId ?? "none"}`,
    () => financeApi.transactions({ specialistId, direction: "out" }),
    { enabled: Boolean(specialistId) },
  );
  const audit = useQuery(`finance:audit:settlement:${id}`, () =>
    financeApi.audit({ documentType: "settlement", documentId: id }),
  );
  const approve = useMutation(
    () =>
      financeApi.updateSettlement(id, {
        status: "approved",
        actor: session?.user.name ?? "کاربر سیستم",
      }),
    {
      invalidate: ["settlements", "finance"],
      onSuccess: () => {
        toast.success("تسویه تأیید شد.");
        settlement.refetch();
        audit.refetch();
      },
      onError: (error) => toast.error("تأیید تسویه ناموفق بود.", error.message),
    },
  );
  const cancel = useMutation(
    () => financeApi.cancelSettlement(id, "لغو توسط کاربر", session?.user.name ?? "کاربر سیستم"),
    {
      invalidate: ["settlements", "finance"],
      onSuccess: () => {
        toast.success("تسویه لغو شد و سابقه آن حفظ شد.");
        settlement.refetch();
        audit.refetch();
      },
      onError: (error) => toast.error("لغو تسویه ناموفق بود.", error.message),
    },
  );

  const related = useMemo(() => {
    const rows = transactions.data?.items ?? [];
    return rows
      .map((transaction) => ({
        transaction,
        amount: transaction.allocations
          .filter(
            (allocation) =>
              allocation.documentType === "settlement" && allocation.documentId === id,
          )
          .reduce((sum, allocation) => sum + allocation.amount, 0),
      }))
      .filter((row) => row.amount > 0);
  }, [transactions.data, id]);

  if (settlement.error && !settlement.data) {
    return (
      <ErrorState
        message="دریافت اطلاعات تسویه ناموفق بود."
        description={settlement.error.message}
        onRetry={settlement.refetch}
      />
    );
  }

  if (settlement.isLoading && !settlement.data) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!settlement.data) return null;
  const data = settlement.data;
  if (ownerScope && data.specialistId !== ownerScope) {
    return (
      <Card className="mx-auto flex max-w-xl flex-col items-center gap-3 px-6 py-14 text-center">
        <p className="text-[15px] font-bold text-fg">این تسویه متعلق به شما نیست</p>
        <p className="text-[13px] leading-6 text-mute">
          اطلاعات مالی هر متخصص فقط برای خود او نمایش داده می‌شود.
        </p>
        <Link href={backHref} className="text-[13px] font-medium text-brand hover:underline">
          بازگشت به درآمد و تسویه من
        </Link>
      </Card>
    );
  }
  const totals = settlementTotals(data);
  const paidPct = totals.totalEntitlement > 0 ? (totals.paid / totals.totalEntitlement) * 100 : 0;
  const groups = groupSessionsByService(
    data.lines,
    (line) => line.serviceTitle,
    (line) => line.serviceAmount,
    (line) => line.share,
  );
  const canApprove = !readOnly && data.status === "pending";
  const canCancel = !readOnly && data.status !== "cancelled" && data.status !== "paid";

  const columns: Column<{ transaction: Transaction; amount: number }>[] = [
    {
      id: "number",
      header: "شماره",
      cell: (row) =>
        readOnly ? (
          <span className="font-medium text-fg tabular">{row.transaction.number}</span>
        ) : (
          <Link
            href={`/financial-docs/transaction/${row.transaction.id}`}
            className="font-medium text-brand hover:underline tabular"
          >
            {row.transaction.number}
          </Link>
        ),
    },
    {
      id: "date",
      header: "تاریخ",
      cell: (row) => <DateCell value={row.transaction.occurredAt} />,
    },
    {
      id: "method",
      header: "روش",
      cell: (row) => <TransactionMethodBadge method={row.transaction.method} />,
    },
    {
      id: "amount",
      header: "تخصیص به تسویه",
      align: "end",
      cell: (row) => <MoneyCell value={row.amount} unit tone="positive" />,
    },
  ];

  return (
    <>
      <PageHeader
        title={`تسویه ${data.number}`}
        description="صورت‌حساب سهم متخصص، جلسات گروه‌بندی‌شده و پرداخت‌های تخصیص‌یافته"
        breadcrumb={[{ label: "تسویه متخصصان", href: backHref }, { label: data.number }]}
        meta={<SettlementStatusBadge status={data.status} />}
        actions={
          <>
            <Button href={backHref} variant="outline" icon="right">
              بازگشت
            </Button>
            {canApprove && (
              <Button
                icon="checkCircle"
                loading={approve.isPending}
                onClick={() => void approve.run()}
              >
                تأیید تسویه
              </Button>
            )}
            {canCancel && (
              <Button
                variant="danger"
                icon="trash"
                loading={cancel.isPending}
                onClick={async () => {
                  const ok = await confirm({
                    title: `لغو تسویه ${data.number}`,
                    description: "تسویه لغو می‌شود اما جلسات، پرداخت‌ها و تاریخچه آن حذف نمی‌شوند.",
                    confirmLabel: "لغو تسویه",
                    tone: "danger",
                  });
                  if (ok) void cancel.run();
                }}
              >
                لغو تسویه
              </Button>
            )}
          </>
        }
      />

      {data.status === "cancelled" && (
        <div className="flex items-center gap-2 rounded-xl border border-line bg-field/50 px-4 py-3 text-[12.5px] text-mute">
          <Icon name="info" size={16} className="text-soft" />
          این تسویه لغو شده است؛ سابقه مالی و پرداخت‌های آن حفظ شده است.
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Summary label="درآمد خدمات" value={formatMoney(totals.totalRevenue)} />
        <Summary label="سهم متخصص" value={formatMoney(totals.totalEntitlement)} tone="brand" />
        <Summary label="پرداخت‌شده" value={formatMoney(totals.paid)} tone="success" />
        <Summary
          label="مانده قابل پرداخت"
          value={formatMoney(totals.balance)}
          tone={totals.balance > 0 ? "warning" : "success"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="مشخصات تسویه" description="متخصص، دوره و اطلاعات ثبت" />
          <div className="px-5 pb-5">
            <DetailGrid
              columns={3}
              items={[
                { label: "شماره تسویه", value: <span className="tabular">{data.number}</span> },
                { label: "متخصص", value: data.specialistName },
                { label: "تعداد جلسات", value: formatNumber(data.lines.length) },
                { label: "شروع دوره", value: formatDate(data.periodStart) },
                { label: "پایان دوره", value: formatDate(data.periodEnd) },
                { label: "ثبت‌کننده", value: data.createdBy ?? "—" },
              ]}
            />
            {data.notes && (
              <p className="mt-4 rounded-lg border border-line bg-field/40 px-4 py-3 text-[12.5px] leading-6 text-fg2">
                {data.notes}
              </p>
            )}
          </div>
        </Card>

        <Card className="flex flex-col gap-3 p-5">
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-mute">وضعیت پرداخت</span>
            <Badge
              tone={totals.balance === 0 ? "success" : totals.paid > 0 ? "warning" : "neutral"}
            >
              {formatNumber(Math.min(100, Math.round(paidPct)))}٪
            </Badge>
          </div>
          <p className="text-[24px] font-bold text-fg tabular">{formatMoney(totals.balance)}</p>
          <p className="text-[12px] text-mute">مانده پرداخت به متخصص</p>
          {!readOnly && data.status !== "cancelled" && totals.balance > 0 && (
            <Button
              href={`/financial-docs/new?specialistId=${data.specialistId}&settlementId=${data.id}`}
              icon="plus"
            >
              ثبت پرداخت
            </Button>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="خدمات و جلسات"
          description="جلسات بر اساس خدمت گروه‌بندی شده‌اند؛ درصد سهم در زمان ایجاد تسویه ذخیره شده است."
        />
        <div className="flex flex-col gap-2 px-4 pb-4">
          {groups.map((group) => (
            <SettlementGroup key={group.serviceTitle} group={group} />
          ))}
          {groups.length === 0 && (
            <p className="py-8 text-center text-[13px] text-mute">جلسه‌ای در این تسویه نیست.</p>
          )}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader title="پرداخت‌های تخصیص‌یافته" description="تراکنش‌های خروجی این تسویه" />
        <DataTable
          columns={columns}
          rows={related}
          getRowKey={(row) => row.transaction.id}
          isLoading={transactions.isLoading}
          error={transactions.error}
          onRetry={transactions.refetch}
          minWidth="min-w-[700px]"
          empty={
            <p className="py-10 text-center text-[13px] text-mute">
              پرداختی به این تسویه تخصیص نیافته است.
            </p>
          }
        />
      </Card>

      <Card>
        <CardHeader title="تاریخچه تغییرات" description="ایجاد، تأیید، پرداخت و لغو تسویه" />
        <AuditTimeline
          entries={audit.data?.items ?? []}
          isLoading={audit.isLoading}
          error={audit.error}
          onRetry={audit.refetch}
        />
      </Card>
    </>
  );
}

function Summary({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: string;
  tone?: "neutral" | "brand" | "success" | "warning";
}) {
  const toneClass = {
    neutral: "text-fg",
    brand: "text-brand",
    success: "text-ok",
    warning: "text-warn",
  }[tone];
  return (
    <Card className="p-4">
      <p className="text-[11.5px] text-mute">{label}</p>
      <p className={`mt-1 text-[18px] font-bold tabular ${toneClass}`}>{value}</p>
    </Card>
  );
}

function SettlementGroup({
  group,
}: {
  group: {
    serviceTitle: string;
    count: number;
    amount: number;
    share?: number;
    sessions: Settlement["lines"];
  };
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-center gap-3 bg-field/40 px-3.5 py-3 text-start"
      >
        <Icon name={open ? "up" : "down"} size={16} className="text-soft" />
        <span className="text-[13.5px] font-semibold text-fg">{group.serviceTitle}</span>
        <Badge tone="neutral">{formatNumber(group.count)} جلسه</Badge>
        <span className="ms-auto flex flex-wrap items-center gap-3 text-[12px]">
          <span className="text-mute">
            درآمد: <span className="text-fg tabular">{formatMoney(group.amount)}</span>
          </span>
          <span className="text-mute">
            سهم: <span className="text-brand tabular">{formatMoney(group.share ?? 0)}</span>
          </span>
        </span>
      </button>
      {open && (
        <div className="scrollbar-slim overflow-x-auto border-t border-line">
          <table className="w-full min-w-[780px] text-[12.5px]">
            <thead className="bg-sec text-[11px] text-mute">
              <tr>
                <th className="px-3 py-2 text-start font-medium">تاریخ</th>
                <th className="px-3 py-2 text-start font-medium">مراجع</th>
                <th className="px-3 py-2 text-start font-medium">خدمت</th>
                <th className="px-3 py-2 text-end font-medium">مبلغ خدمت</th>
                <th className="px-3 py-2 text-end font-medium">درصد سهم</th>
                <th className="px-3 py-2 text-end font-medium">سهم متخصص</th>
              </tr>
            </thead>
            <tbody>
              {group.sessions.map((line) => (
                <tr key={line.appointmentId} className="border-t border-line">
                  <td className="px-3 py-2 text-fg2">{formatDate(line.startsAt)}</td>
                  <td className="px-3 py-2 text-fg2">{line.patientName}</td>
                  <td className="px-3 py-2 text-fg2">{line.serviceTitle}</td>
                  <td className="px-3 py-2 text-end text-fg2 tabular">
                    {formatMoney(line.serviceAmount, { unit: false })}
                  </td>
                  <td className="px-3 py-2 text-end text-fg2 tabular">
                    {formatNumber(line.commissionPct)}٪
                  </td>
                  <td className="px-3 py-2 text-end font-medium text-fg tabular">
                    {formatMoney(line.share, { unit: false })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
