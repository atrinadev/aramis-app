"use client";

import { useState } from "react";
import type { SmsAutomation } from "@/lib/api/types";
import {
  Badge,
  Card,
  CardHeader,
  ErrorState,
  IconButton,
  Skeleton,
  Switch,
  useConfirm,
} from "@/components/ui";
import { Icon } from "@/components/icons";
import { formatNumber } from "@/lib/format/numbers";
import { SMS_CATEGORY_META, messagePreview } from "../templates";
import type { SmsAutomationInput } from "../api";
import { ScheduleAutomationModal } from "./schedule-automation-modal";

/** Compact list of scheduled and event-driven SMS flows. */
export function AutomationsCard({
  automations,
  isLoading,
  error,
  onRetry,
  onToggle,
  onUpdate,
  onDelete,
  pendingId,
}: {
  automations: SmsAutomation[];
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
  onToggle: (automation: SmsAutomation) => void;
  onUpdate: (automation: SmsAutomation, input: SmsAutomationInput) => void;
  onDelete: (automation: SmsAutomation) => void;
  pendingId?: string | null;
}) {
  const [editing, setEditing] = useState<SmsAutomation | null>(null);
  const confirm = useConfirm();

  return (
    <Card className="flex min-w-0 flex-col">
      <CardHeader
        icon="bell"
        title="پیام‌های خودکار"
        description="پیام‌های زمان‌بندی‌شده و رویدادمحور کلینیک"
        action={
          automations.length > 0 ? (
            <Badge tone="neutral">{formatNumber(automations.length)} پیام</Badge>
          ) : undefined
        }
      />

      <div className="scrollbar-slim flex max-h-[520px] min-h-0 flex-col gap-2.5 overflow-y-auto px-4 pb-4">
        {isLoading && (
          <>
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-[118px] w-full rounded-lg" />
            ))}
          </>
        )}

        {!isLoading && error && automations.length === 0 && (
          <ErrorState
            message="دریافت پیام‌های خودکار ناموفق بود."
            description={error.message}
            onRetry={onRetry}
            className="py-6"
          />
        )}

        {!isLoading && !error && automations.length === 0 && (
          <p className="py-10 text-center text-[12.5px] text-mute">
            هنوز پیام خودکاری ساخته نشده است.
          </p>
        )}

        {automations.map((automation) => {
          const category = SMS_CATEGORY_META[automation.category];
          return (
            <article
              key={automation.id}
              className="rounded-lg border border-line bg-card p-3 transition hover:border-line-strong"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <h3 className="truncate text-[13px] font-semibold text-fg">{automation.title}</h3>
                  <Badge tone={category.tone}>{category.label}</Badge>
                  <Badge tone={automation.enabled ? "success" : "neutral"} dot>
                    {automation.enabled ? "فعال" : "غیرفعال"}
                  </Badge>
                </div>
                <Switch
                  checked={automation.enabled}
                  disabled={pendingId === automation.id}
                  onChange={() => onToggle(automation)}
                />
              </div>

              <p className="mt-1.5 line-clamp-2 text-[12px] leading-5 text-fg2">
                {messagePreview(automation.text)}
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-mute">
                <span className="inline-flex items-center gap-1 rounded-md bg-sec px-1.5 py-0.5">
                  <Icon name="users" size={12} />
                  {automation.audience}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-sec px-1.5 py-0.5">
                  <Icon name="clock" size={12} />
                  {automation.scheduleLabel}
                </span>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line pt-2">
                {automation.system ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-soft">
                    <Icon name="lock" size={11} />
                    سیستمی — فقط فعال/غیرفعال
                  </span>
                ) : (
                  <span className="text-[11px] text-soft">پیام اختصاصی</span>
                )}

                {!automation.system && (
                  <div className="flex items-center gap-0.5">
                    <IconButton
                      icon="pencil"
                      label={`ویرایش ${automation.title}`}
                      size="sm"
                      disabled={pendingId === automation.id}
                      onClick={() => setEditing(automation)}
                    />
                    <IconButton
                      icon="trash"
                      label={`حذف ${automation.title}`}
                      size="sm"
                      className="text-bad hover:bg-bad-soft"
                      disabled={pendingId === automation.id}
                      onClick={async () => {
                        const ok = await confirm({
                          title: `حذف ${automation.title}`,
                          description: "این پیام خودکار برای همیشه حذف می‌شود.",
                          confirmLabel: "حذف پیام",
                          tone: "danger",
                        });
                        if (ok) onDelete(automation);
                      }}
                    />
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <ScheduleAutomationModal
        open={Boolean(editing)}
        mode="edit"
        initial={editing ?? undefined}
        onClose={() => setEditing(null)}
        onSubmit={(input) => {
          if (editing) onUpdate(editing, input);
          setEditing(null);
        }}
        onDelete={() => {
          if (editing) onDelete(editing);
          setEditing(null);
        }}
        pending={Boolean(editing && pendingId === editing.id)}
      />
    </Card>
  );
}
