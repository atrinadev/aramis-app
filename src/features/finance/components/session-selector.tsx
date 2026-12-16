"use client";

import { useEffect, useRef, useState } from "react";
import type { ISODateString, Money } from "@/lib/api/types";
import { Badge, Button } from "@/components/ui";
import { Icon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format/dates";
import { formatMoney, formatNumber } from "@/lib/format/numbers";
import { groupSessionsByService } from "@/lib/finance/calculations";

export interface SelectableSession {
  appointmentId: string;
  serviceTitle: string;
  startsAt: ISODateString;
  amount: Money;
  share?: Money;
  specialistName?: string;
  patientName?: string;
}

function TriCheckbox({
  checked,
  indeterminate,
  onChange,
  label,
}: {
  checked: boolean;
  indeterminate: boolean;
  onChange: () => void;
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={label}
      checked={checked}
      onChange={onChange}
      className="size-4 shrink-0 cursor-pointer rounded border-fieldline accent-[var(--brand)]"
    />
  );
}

/**
 * Shared session picker for invoices and settlements.
 * Sessions are collapsed under their service and can be selected individually,
 * by group, or all at once.
 */
export function SessionSelector({
  sessions,
  selectedIds,
  onChange,
  mode,
  emptyText = "جلسه واجد شرایطی برای انتخاب وجود ندارد.",
}: {
  sessions: SelectableSession[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  mode: "invoice" | "settlement";
  emptyText?: string;
}) {
  const [openServices, setOpenServices] = useState<Set<string>>(new Set());
  const selected = new Set(selectedIds);
  const groups = groupSessionsByService(
    sessions,
    (session) => session.serviceTitle,
    (session) => session.amount,
    mode === "settlement" ? (session) => session.share ?? 0 : undefined,
  );

  const selectedSessions = sessions.filter((session) => selected.has(session.appointmentId));
  const selectedCount = selectedSessions.length;
  const selectedAmount = selectedSessions.reduce(
    (sum, session) => sum + (mode === "settlement" ? (session.share ?? 0) : session.amount),
    0,
  );
  const allSelected = sessions.length > 0 && selectedCount === sessions.length;

  const toggleService = (title: string) =>
    setOpenServices((current) => {
      const next = new Set(current);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });

  const toggleSession = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange([...next]);
  };

  const toggleGroup = (groupSessions: SelectableSession[]) => {
    const next = new Set(selected);
    const groupSelected = groupSessions.every((session) => next.has(session.appointmentId));
    for (const session of groupSessions) {
      if (groupSelected) next.delete(session.appointmentId);
      else next.add(session.appointmentId);
    }
    onChange([...next]);
  };

  const toggleAll = () => {
    onChange(allSelected ? [] : sessions.map((session) => session.appointmentId));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-field/40 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-fg2">
          <Badge tone={selectedCount > 0 ? "brand" : "neutral"}>
            {formatNumber(selectedCount)} جلسه انتخاب‌شده
          </Badge>
          <span className="text-mute">جمع انتخاب‌شده:</span>
          <span className="font-semibold text-fg tabular">{formatMoney(selectedAmount)}</span>
          {mode === "settlement" && <span className="text-[11px] text-mute">(سهم متخصص)</span>}
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={toggleAll}>
          {allSelected ? "حذف انتخاب همه" : "انتخاب همه جلسات"}
        </Button>
      </div>

      {groups.length === 0 && (
        <p className="rounded-lg border border-dashed border-line px-4 py-10 text-center text-[13px] text-mute">
          {emptyText}
        </p>
      )}

      <div className="flex flex-col gap-2">
        {groups.map((group) => {
          const open = openServices.has(group.serviceTitle);
          const groupSelected = group.sessions.filter((session) =>
            selected.has(session.appointmentId),
          );
          const groupSelectedAmount = groupSelected.reduce(
            (sum, session) => sum + (mode === "settlement" ? (session.share ?? 0) : session.amount),
            0,
          );
          const groupAll = groupSelected.length === group.sessions.length;
          const groupSome = groupSelected.length > 0 && !groupAll;
          return (
            <div
              key={group.serviceTitle}
              className="overflow-hidden rounded-xl border border-line bg-card"
            >
              <div className="flex flex-wrap items-center gap-3 px-3.5 py-3">
                <TriCheckbox
                  checked={groupAll}
                  indeterminate={groupSome}
                  onChange={() => toggleGroup(group.sessions)}
                  label={`انتخاب همه جلسات ${group.serviceTitle}`}
                />
                <button
                  type="button"
                  onClick={() => toggleService(group.serviceTitle)}
                  aria-expanded={open}
                  className="flex min-w-0 flex-1 items-center gap-2 text-start"
                >
                  <Icon name={open ? "up" : "down"} size={16} className="shrink-0 text-soft" />
                  <span className="truncate text-[13.5px] font-semibold text-fg">
                    {group.serviceTitle}
                  </span>
                  <Badge tone="neutral">{formatNumber(group.count)} جلسه</Badge>
                </button>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]">
                  <span className="text-mute">
                    مبلغ گروه:{" "}
                    <span className="font-medium text-fg tabular">{formatMoney(group.amount)}</span>
                  </span>
                  {mode === "settlement" && (
                    <span className="text-mute">
                      سهم متخصص:{" "}
                      <span className="font-medium text-fg tabular">
                        {formatMoney(group.share ?? 0)}
                      </span>
                    </span>
                  )}
                  {groupSelected.length > 0 && (
                    <span className="text-brand">
                      انتخاب‌شده: {formatNumber(groupSelected.length)} ·{" "}
                      <span className="tabular">{formatMoney(groupSelectedAmount)}</span>
                    </span>
                  )}
                </div>
              </div>

              {open && (
                <div className="scrollbar-slim max-h-[340px] overflow-auto border-t border-line">
                  <table className="w-full min-w-[760px] text-[12.5px]">
                    <thead className="sticky top-0 z-10 bg-sec text-[11px] text-mute">
                      <tr>
                        <th className="w-12 px-3 py-2 text-start font-medium">انتخاب</th>
                        <th className="px-3 py-2 text-start font-medium">تاریخ جلسه</th>
                        <th className="px-3 py-2 text-start font-medium">
                          {mode === "invoice" ? "متخصص" : "مراجع"}
                        </th>
                        <th className="px-3 py-2 text-start font-medium">خدمت</th>
                        <th className="px-3 py-2 text-end font-medium">مبلغ خدمت</th>
                        {mode === "settlement" && (
                          <>
                            <th className="px-3 py-2 text-end font-medium">درصد سهم</th>
                            <th className="px-3 py-2 text-end font-medium">سهم متخصص</th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {group.sessions.map((session) => (
                        <tr
                          key={session.appointmentId}
                          className={cn(
                            "border-t border-line transition",
                            selected.has(session.appointmentId)
                              ? "bg-brand-soft/40"
                              : "hover:bg-field/50",
                          )}
                        >
                          <td className="px-3 py-2">
                            <input
                              type="checkbox"
                              aria-label={`انتخاب جلسه ${formatDate(session.startsAt)}`}
                              checked={selected.has(session.appointmentId)}
                              onChange={() => toggleSession(session.appointmentId)}
                              className="size-4 cursor-pointer rounded border-fieldline accent-[var(--brand)]"
                            />
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-fg2">
                            {formatDate(session.startsAt)}
                          </td>
                          <td className="px-3 py-2 text-fg2">
                            {mode === "invoice"
                              ? (session.specialistName ?? "—")
                              : (session.patientName ?? "—")}
                          </td>
                          <td className="px-3 py-2 text-fg2">{session.serviceTitle}</td>
                          <td className="whitespace-nowrap px-3 py-2 text-end text-fg2 tabular">
                            {formatMoney(session.amount, { unit: false })}
                          </td>
                          {mode === "settlement" && (
                            <>
                              <td className="whitespace-nowrap px-3 py-2 text-end text-fg2 tabular">
                                {formatNumber(
                                  session.amount > 0
                                    ? Math.round(((session.share ?? 0) / session.amount) * 100)
                                    : 0,
                                )}
                                ٪
                              </td>
                              <td className="whitespace-nowrap px-3 py-2 text-end font-medium text-fg tabular">
                                {formatMoney(session.share ?? 0, { unit: false })}
                              </td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
