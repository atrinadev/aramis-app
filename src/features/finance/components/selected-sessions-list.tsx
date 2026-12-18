"use client";

import { useState } from "react";
import { Badge } from "@/components/ui";
import { Icon } from "@/components/icons";
import { formatDate } from "@/lib/format/dates";
import { formatMoney, formatNumber } from "@/lib/format/numbers";
import { groupSessionsByService } from "@/lib/finance/calculations";
import type { SelectableSession } from "./session-selector";

/**
 * Sessions already added to the current draft document. This is a review/manage
 * list, not a selection interface: each row exposes a direct remove action.
 */
export function SelectedSessionsList({
  sessions,
  mode,
  onRemove,
}: {
  sessions: SelectableSession[];
  mode: "invoice" | "settlement";
  onRemove: (appointmentId: string) => void;
}) {
  const [openServices, setOpenServices] = useState<Set<string>>(new Set());

  if (sessions.length === 0) return null;

  const groups = groupSessionsByService(
    sessions,
    (session) => session.serviceTitle,
    (session) => session.amount,
    mode === "settlement" ? (session) => session.share ?? 0 : undefined,
  );

  const toggle = (title: string) =>
    setOpenServices((current) => {
      const next = new Set(current);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });

  return (
    <div className="flex flex-col gap-2">
      {groups.map((group) => {
        const open = openServices.has(group.serviceTitle);
        return (
          <div
            key={group.serviceTitle}
            className="overflow-hidden rounded-xl border border-line bg-card"
          >
            <div className="flex flex-wrap items-center gap-3 bg-field/40 px-3.5 py-3">
              <button
                type="button"
                onClick={() => toggle(group.serviceTitle)}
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
                  جمع گروه:{" "}
                  <span className="font-medium text-fg tabular">{formatMoney(group.amount)}</span>
                </span>
                {mode === "settlement" && (
                  <span className="text-mute">
                    سهم متخصص:{" "}
                    <span className="font-medium text-brand tabular">
                      {formatMoney(group.share ?? 0)}
                    </span>
                  </span>
                )}
              </div>
            </div>

            {open && (
              <div className="scrollbar-slim overflow-x-auto border-t border-line">
                <table className="w-full min-w-[720px] text-[12.5px]">
                  <thead className="bg-sec text-[11px] text-mute">
                    <tr>
                      <th className="px-3 py-2 text-start font-medium">تاریخ جلسه</th>
                      <th className="px-3 py-2 text-start font-medium">
                        {mode === "invoice" ? "متخصص" : "مراجع"}
                      </th>
                      <th className="px-3 py-2 text-start font-medium">خدمت</th>
                      <th className="px-3 py-2 text-end font-medium">مبلغ خدمت</th>
                      {mode === "settlement" && (
                        <th className="px-3 py-2 text-end font-medium">سهم متخصص</th>
                      )}
                      <th className="px-3 py-2 text-end font-medium">حذف از سند</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.sessions.map((session) => (
                      <tr key={session.appointmentId} className="border-t border-line">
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
                          <td className="whitespace-nowrap px-3 py-2 text-end font-medium text-fg tabular">
                            {formatMoney(session.share ?? 0, { unit: false })}
                          </td>
                        )}
                        <td className="px-3 py-2 text-end">
                          <button
                            type="button"
                            aria-label={`حذف جلسه ${formatDate(session.startsAt)} از سند`}
                            onClick={() => onRemove(session.appointmentId)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-bad transition hover:bg-bad-soft"
                          >
                            <Icon name="x" size={11} />
                            حذف
                          </button>
                        </td>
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
  );
}
