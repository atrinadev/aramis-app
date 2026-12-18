"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Modal, SearchInput, Skeleton } from "@/components/ui";
import { formatDate } from "@/lib/format/dates";
import { formatNumber, toLatinDigits } from "@/lib/format/numbers";
import { SessionSelector, type SelectableSession } from "./session-selector";

/**
 * Searchable selection interface for adding eligible sessions to a draft
 * invoice or settlement. Confirming closes the interface and returns the
 * selected session records to the document.
 */
export function SessionPickerModal({
  open,
  onClose,
  onConfirm,
  sessions,
  selectedIds,
  mode,
  loading = false,
  error,
  onRetry,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (sessions: SelectableSession[]) => void;
  sessions: SelectableSession[];
  selectedIds: string[];
  mode: "invoice" | "settlement";
  loading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [draftIds, setDraftIds] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setDraftIds(selectedIds);
    // Re-seed only when the picker is opened, not while the user edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const filtered = useMemo(() => {
    const term = toLatinDigits(query.trim());
    if (!term) return sessions;
    return sessions.filter((session) =>
      toLatinDigits(
        `${session.serviceTitle} ${session.specialistName ?? ""} ${session.patientName ?? ""} ${formatDate(
          session.startsAt,
        )}`,
      ).includes(term),
    );
  }, [sessions, query]);

  const selectedCount = draftIds.filter((id) =>
    sessions.some((session) => session.appointmentId === id),
  ).length;

  const confirm = () => {
    const chosen = sessions.filter((session) => draftIds.includes(session.appointmentId));
    onConfirm(chosen);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={mode === "invoice" ? "افزودن جلسه به فاکتور" : "افزودن جلسه به تسویه"}
      description={
        mode === "invoice"
          ? "جلسات انجام‌شده و صورت‌حساب‌نشده مراجع را جستجو و انتخاب کنید. جلسات بر اساس نوع خدمت گروه‌بندی شده‌اند."
          : "جلسات انجام‌شده و تسویه‌نشده متخصص را جستجو و انتخاب کنید. جلسات بر اساس نوع خدمت گروه‌بندی شده‌اند."
      }
      footer={
        <>
          <span className="me-auto text-[12px] text-mute">
            {formatNumber(selectedCount)} جلسه انتخاب‌شده
          </span>
          <Button variant="outline" onClick={onClose}>
            انصراف
          </Button>
          <Button onClick={confirm} disabled={loading} icon="checkCircle">
            ثبت انتخاب‌ها
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="جستجوی خدمت، درمانگر/مراجع یا تاریخ…"
          className="w-full"
        />
        {loading && (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        )}
        {!loading && error && (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-line py-8 text-center">
            <p className="text-[12.5px] text-bad">دریافت جلسات واجد شرایط ناموفق بود.</p>
            <Button variant="outline" size="sm" onClick={onRetry}>
              تلاش دوباره
            </Button>
          </div>
        )}
        {!loading && !error && (
          <SessionSelector
            sessions={filtered}
            selectedIds={draftIds}
            onChange={setDraftIds}
            mode={mode}
            emptyText={
              query.trim()
                ? "جلسه‌ای با این عبارت پیدا نشد."
                : "جلسه واجد شرایطی برای افزودن به این سند وجود ندارد."
            }
          />
        )}
      </div>
    </Modal>
  );
}
