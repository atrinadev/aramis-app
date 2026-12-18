"use client";

import { useEffect, useState } from "react";
import { Badge, Button, PageHeader, SegmentedTabs } from "@/components/ui";
import { Icon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { TransactionsPanel } from "./transactions-panel";
import { InvoicesPanel } from "./invoices-panel";
import { SettlementsPanel } from "./settlements-panel";

export type FinancialTab = "transactions" | "invoices" | "settlements";

const TABS: { value: FinancialTab; label: string; icon: "wallet" | "file" | "steth" }[] = [
  { value: "transactions", label: "تراکنش‌ها", icon: "wallet" },
  { value: "invoices", label: "فاکتورها", icon: "file" },
  { value: "settlements", label: "تسویه متخصصان", icon: "steth" },
];

const CREATE_ACTIONS: Record<FinancialTab, { href: string; label: string; icon: "plus" }> = {
  transactions: { href: "/financial-docs/new", label: "ثبت تراکنش", icon: "plus" },
  invoices: { href: "/invoices/new", label: "صدور فاکتور", icon: "plus" },
  settlements: { href: "/settlements/new", label: "ایجاد تسویه", icon: "plus" },
};

/**
 * Unified financial workspace. All three primary tabs stay mounted so their
 * independent filters, sorting and pagination survive switching tabs.
 */
export function FinancialDocs({ initialTab = "transactions" }: { initialTab?: FinancialTab }) {
  const [tab, setTab] = useState<FinancialTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const action = CREATE_ACTIONS[tab];

  return (
    <>
      <PageHeader
        title="اسناد مالی"
        description="مدیریت یکپارچه تراکنش‌های واقعی، فاکتورهای مراجعان و تسویه‌های متخصصان در یک فضای کاری."
        meta={<Badge tone="neutral">دفتر مالی کلینیک</Badge>}
        actions={
          <Button href={action.href} icon={action.icon}>
            {action.label}
          </Button>
        }
      />

      <div className="flex flex-col gap-2">
        <div className="w-full">
          <SegmentedTabs
            ariaLabel="نوع اسناد مالی"
            fullWidth
            value={tab}
            onChange={setTab}
            items={TABS.map((item) => ({
              value: item.value,
              label: (
                <span className="inline-flex items-center gap-1.5">
                  <Icon name={item.icon} size={15} />
                  {item.label}
                </span>
              ),
            }))}
          />
        </div>
        <p className="text-[11.5px] text-mute">
          هر بخش فیلترها، جستجو، مرتب‌سازی و صفحه‌بندی مستقل خود را حفظ می‌کند.
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-5">
        <div className={cn("min-w-0", tab !== "transactions" && "hidden")}>
          <TransactionsPanel />
        </div>
        <div className={cn("min-w-0", tab !== "invoices" && "hidden")}>
          <InvoicesPanel />
        </div>
        <div className={cn("min-w-0", tab !== "settlements" && "hidden")}>
          <SettlementsPanel />
        </div>
      </div>
    </>
  );
}
