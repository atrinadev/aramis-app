"use client";

import { useEffect, useRef, useState } from "react";
import type { Patient } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/icons";
import { Avatar, OPTIONS_LIMIT, Spinner } from "@/components/ui";
import { toLatinDigits } from "@/lib/format/numbers";
import { patientsApi } from "@/features/patients/api";

export interface SmsRecipient {
  id: string;
  name?: string;
  phone?: string;
  patientId?: string;
}

const isPhone = (value: string) => {
  const normalized = toLatinDigits(value).replace(/[^\d+]/g, "");
  return normalized.replace(/\D/g, "").length >= 7;
};

/**
 * Chip-based recipient picker: searches registered patients through the API
 * (debounced, 100 rows per request) and also accepts any hand-typed name or
 * phone number on Enter.
 */
export function RecipientField({
  recipients,
  onChange,
  placeholder = "نام یا شماره تماس را وارد کنید…",
}: {
  recipients: SmsRecipient[];
  onChange: (recipients: SmsRecipient[]) => void;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [suggestions, setSuggestions] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const term = query.trim();
    if (!term) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      patientsApi
        .list({ q: term, limit: OPTIONS_LIMIT, sort: "name-asc" })
        .then((result) => {
          if (cancelled) return;
          const picked = new Set(
            recipients.map((recipient) => recipient.patientId).filter(Boolean),
          );
          setSuggestions(result.items.filter((patient) => !picked.has(patient.id)).slice(0, 6));
        })
        .catch(() => {
          if (!cancelled) setSuggestions([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query, recipients]);

  const addPatient = (patient: Patient) => {
    if (recipients.some((recipient) => recipient.patientId === patient.id)) return;
    onChange([
      ...recipients,
      {
        id: `patient-${patient.id}`,
        name: patient.name,
        phone: patient.phone,
        patientId: patient.id,
      },
    ]);
    setQuery("");
    setOpen(false);
  };

  const addManual = () => {
    const raw = query.trim();
    if (!raw) return;
    const phoneFirst = isPhone(raw);
    const key = toLatinDigits(raw).replace(/\s+/g, "");
    if (
      recipients.some(
        (recipient) =>
          (recipient.phone && toLatinDigits(recipient.phone).replace(/\s+/g, "") === key) ||
          recipient.name === raw,
      )
    ) {
      setQuery("");
      return;
    }
    onChange([
      ...recipients,
      {
        id: `manual-${key}`,
        name: phoneFirst ? undefined : raw,
        phone: phoneFirst ? raw : undefined,
      },
    ]);
    setQuery("");
    setOpen(false);
  };

  const remove = (id: string) => onChange(recipients.filter((recipient) => recipient.id !== id));

  return (
    <div ref={wrapperRef} className="relative">
      <div className="flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-lg border border-fieldline bg-field px-2 py-1.5 transition-colors focus-within:border-brand focus-within:bg-card">
        {recipients.map((recipient) => (
          <span
            key={recipient.id}
            title={
              recipient.phone ? `${recipient.name ?? ""} · ${recipient.phone}` : recipient.name
            }
            className="inline-flex h-6 items-center gap-1 rounded-full border border-brand/20 bg-brand-soft ps-2.5 pe-1 text-[12px] font-medium text-brand"
          >
            {recipient.name ?? recipient.phone}
            <button
              type="button"
              aria-label={`حذف ${recipient.name ?? recipient.phone}`}
              onClick={() => remove(recipient.id)}
              className="grid size-4 place-items-center rounded-full text-brand/70 transition hover:bg-brand/15 hover:text-brand"
            >
              <Icon name="x" size={11} />
            </button>
          </span>
        ))}

        <div className="flex min-w-[140px] flex-1 items-center gap-1.5">
          <Icon name="search" size={14} className="shrink-0 text-soft" />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" && suggestions.length > 0) {
                event.preventDefault();
                setActive((index) => (index + 1) % suggestions.length);
              } else if (event.key === "ArrowUp" && suggestions.length > 0) {
                event.preventDefault();
                setActive((index) => (index - 1 + suggestions.length) % suggestions.length);
              } else if (event.key === "Enter") {
                event.preventDefault();
                if (open && suggestions[active]) addPatient(suggestions[active]);
                else addManual();
              } else if (event.key === "Escape") {
                setOpen(false);
              } else if (event.key === "Backspace" && !query && recipients.length > 0) {
                remove(recipients[recipients.length - 1].id);
              }
            }}
            aria-label="افزودن گیرنده"
            aria-expanded={open}
            aria-controls="sms-recipient-suggestions"
            className="h-6 w-full bg-transparent text-sm text-fg outline-none placeholder:text-soft"
            placeholder={recipients.length > 0 ? "افزودن گیرنده…" : placeholder}
          />
        </div>
      </div>

      {open && query.trim() && (
        <div
          id="sms-recipient-suggestions"
          className="animate-pop absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-line bg-card p-1.5 shadow-md"
        >
          {loading && suggestions.length === 0 && (
            <p className="flex items-center justify-center gap-2 px-2.5 py-2.5 text-[12px] text-mute">
              <Spinner size={13} />
              در حال جستجوی مخاطبان…
            </p>
          )}

          {suggestions.map((patient, index) => (
            <button
              key={patient.id}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => addPatient(patient)}
              onMouseEnter={() => setActive(index)}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-start transition",
                index === active ? "bg-brand-soft" : "hover:bg-field",
              )}
            >
              <Avatar name={patient.name} size="xs" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[13px] font-medium text-fg">{patient.name}</span>
                <span className="text-[11px] text-mute tabular">{patient.phone}</span>
              </span>
            </button>
          ))}

          {!loading && suggestions.length === 0 && (
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={addManual}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-[12.5px] text-fg2 transition hover:bg-field"
            >
              <span className="grid size-7 place-items-center rounded-full bg-sec text-mute">
                <Icon name="plus" size={13} />
              </span>
              افزودن «{query.trim()}» به‌صورت دستی
            </button>
          )}

          {!loading && suggestions.length > 0 && (
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={addManual}
              className="mt-0.5 flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-[11.5px] text-mute transition hover:bg-field hover:text-fg2"
            >
              <Icon name="plus" size={12} />
              افزودن «{query.trim()}» به‌صورت دستی
            </button>
          )}
        </div>
      )}
    </div>
  );
}
