"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, Combobox, Field, OPTIONS_LIMIT, Select, TextInput } from "@/components/ui";
import { DateField } from "@/components/ui/date-field";
import { formatDate } from "@/lib/format/dates";
import { fa, formatMoney, toLatinDigits } from "@/lib/format/numbers";
import { SMS_HOUR_OPTIONS, SMS_MINUTE_OPTIONS } from "@/lib/format/recurrence";
import { patientsApi } from "@/features/patients/api";
import { findSmsVariable, type SmsVariableDef } from "../templates";

export interface MessageEditorValue {
  /** Text as it will be sent, with resolved variable values. */
  draft: string;
  /** Original template text, with `[variable]` tokens preserved. */
  raw: string;
  hasUnresolved: boolean;
}

interface TextPart {
  type: "text";
  text: string;
}

interface VariablePart {
  type: "variable";
  def: SmsVariableDef;
  value?: string;
}

type EditorPart = TextPart | VariablePart;

const TOKEN = /\[([^\]]+)\]/g;

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const chipHtml = (variable: SmsVariableDef) =>
  `<span class="sms-chip sms-chip--pending" contenteditable="false" data-var-label="${escapeHtml(
    variable.label,
  )}" title="برای تعیین مقدار کلیک کنید">${escapeHtml(variable.label)}</span>`;

function toHtml(text: string): string {
  let html = "";
  let cursor = 0;
  for (const match of text.matchAll(TOKEN)) {
    html += escapeHtml(text.slice(cursor, match.index));
    const variable = findSmsVariable(match[1]);
    html += variable ? chipHtml(variable) : escapeHtml(match[0]);
    cursor = (match.index ?? 0) + match[0].length;
  }
  html += escapeHtml(text.slice(cursor));
  return html.replace(/\n/g, "<br>");
}

/**
 * Editable SMS body. Template variables are rendered as inline chips instead
 * of plain text; clicking one opens the matching value picker (contact, Jalali
 * date, time, amount or free text).
 */
export function MessageEditor({
  initialText,
  onChange,
  placeholder = "متن پیام را بنویسید…",
}: {
  initialText: string;
  onChange: (value: MessageEditorValue) => void;
  placeholder?: string;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const activeChip = useRef<HTMLElement | null>(null);
  const onChangeRef = useRef(onChange);

  const [active, setActive] = useState<{ label: string; top: number; left: number } | null>(null);
  const [value, setValue] = useState("");
  const [iso, setIso] = useState(new Date().toISOString());
  const [hour, setHour] = useState("09");
  const [minute, setMinute] = useState("00");
  const [rawAmount, setRawAmount] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const readParts = (): EditorPart[] => {
    const editor = editorRef.current;
    if (!editor) return [];
    const parts: EditorPart[] = [];

    const appendText = (text: string) => {
      if (!text) return;
      const last = parts[parts.length - 1];
      if (last?.type === "text") last.text += text;
      else parts.push({ type: "text", text });
    };

    const walk = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        appendText(node.textContent ?? "");
        return;
      }
      if (!(node instanceof HTMLElement)) return;

      const label = node.dataset.varLabel;
      if (label) {
        const def = findSmsVariable(label) ?? { label, kind: "text" };
        parts.push({ type: "variable", def, value: node.dataset.varValue || undefined });
        return;
      }

      if (node.tagName === "BR") {
        appendText("\n");
        return;
      }

      const block = node.tagName === "DIV" || node.tagName === "P";
      node.childNodes.forEach(walk);
      if (block && node.nextSibling) appendText("\n");
    };

    editor.childNodes.forEach(walk);
    return parts;
  };

  const emit = () => {
    const parts = readParts();
    const draft = parts
      .map((part) => (part.type === "text" ? part.text : (part.value ?? `[${part.def.label}]`)))
      .join("");
    const raw = parts
      .map((part) => (part.type === "text" ? part.text : `[${part.def.label}]`))
      .join("");
    onChangeRef.current({
      draft,
      raw,
      hasUnresolved: parts.some((part) => part.type === "variable" && !part.value),
    });
  };

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.innerHTML = toHtml(initialText);
    emit();
    // Initial content is only installed once; parents remount with `key` to reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!active) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (popoverRef.current?.contains(target)) return;
      if (target.closest?.(".sms-chip")) return;
      if (target.closest?.("[data-combobox-panel]")) return;
      setActive(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActive(null);
    };
    const onScroll = () => setActive(null);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [active]);

  const openVariable = (chip: HTMLElement) => {
    const label = chip.dataset.varLabel;
    if (!label) return;
    const rect = chip.getBoundingClientRect();
    activeChip.current = chip;
    setActive({
      label,
      top: Math.max(8, Math.min(rect.bottom + 8, window.innerHeight - 330)),
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 336)),
    });
    setValue(chip.dataset.varValue ?? "");
    setIso(chip.dataset.varIso ?? new Date().toISOString());
    setHour(chip.dataset.varTime?.split(":")[0] ?? "09");
    setMinute(chip.dataset.varTime?.split(":")[1] ?? "00");
    setRawAmount(chip.dataset.varRaw ?? "");
    setError("");
  };

  const activeDef = active ? findSmsVariable(active.label) : undefined;

  const applyVariable = () => {
    const chip = activeChip.current;
    if (!chip || !activeDef) return;

    let display = "";
    if (activeDef.kind === "contact") {
      const contact = value.trim();
      if (!contact) return setError("نام مخاطب را انتخاب کنید.");
      display = contact;
      chip.dataset.varValue = display;
    } else if (activeDef.kind === "date") {
      display = formatDate(iso);
      chip.dataset.varIso = iso;
      chip.dataset.varValue = display;
    } else if (activeDef.kind === "time") {
      display = `${fa(hour)}:${fa(minute)}`;
      chip.dataset.varTime = `${hour}:${minute}`;
      chip.dataset.varValue = display;
    } else if (activeDef.kind === "amount") {
      const amount = Number(toLatinDigits(rawAmount));
      if (!Number.isFinite(amount) || amount <= 0) return setError("مبلغ معتبر وارد کنید.");
      display = formatMoney(amount);
      chip.dataset.varRaw = String(amount);
      chip.dataset.varValue = display;
    } else {
      const text = value.trim();
      if (!text) return setError("مقدار این متغیر را وارد کنید.");
      display = text;
      chip.dataset.varValue = display;
    }

    chip.textContent = display;
    chip.classList.remove("sms-chip--pending");
    setActive(null);
    emit();
  };

  return (
    <div className="relative">
      <div
        ref={editorRef}
        role="textbox"
        aria-multiline="true"
        aria-label="متن پیام"
        tabIndex={0}
        data-placeholder={placeholder}
        contentEditable
        suppressContentEditableWarning
        onInput={emit}
        onBlur={emit}
        onPaste={(event) => {
          event.preventDefault();
          const text = event.clipboardData.getData("text/plain");
          document.execCommand("insertText", false, text);
          emit();
        }}
        onClick={(event) => {
          const chip = (event.target as HTMLElement).closest<HTMLElement>(".sms-chip");
          if (!chip) return;
          event.preventDefault();
          openVariable(chip);
        }}
        className="sms-editor scrollbar-slim"
      />

      {active &&
        activeDef &&
        createPortal(
          <div
            ref={popoverRef}
            dir="rtl"
            style={{ top: active.top, left: active.left }}
            className="animate-pop fixed z-[90] w-[320px] max-w-[calc(100vw-1rem)] rounded-xl border border-line bg-card p-3.5 shadow-lg"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <p className="text-[12.5px] font-semibold text-fg">تعیین مقدار «{activeDef.label}»</p>
              <button
                type="button"
                aria-label="بستن"
                onClick={() => setActive(null)}
                className="rounded-md p-1 text-soft transition hover:bg-field hover:text-fg"
              >
                ✕
              </button>
            </div>

            {activeDef.kind === "contact" && (
              <Field
                label="مخاطب"
                htmlFor="sms-variable-contact"
                description="جستجو میان مراجعان ثبت‌شده؛ هر بار حداکثر ۱۰۰ نتیجه."
              >
                <Combobox
                  id="sms-variable-contact"
                  placeholder="انتخاب مخاطب"
                  searchPlaceholder="جستجوی نام یا شماره تماس…"
                  value={value}
                  selectedLabel={value}
                  fetchOptions={async (query) => {
                    const result = await patientsApi.list({
                      q: query,
                      limit: OPTIONS_LIMIT,
                      sort: "name-asc",
                    });
                    return {
                      items: result.items.map((patient) => ({
                        value: patient.name,
                        label: patient.name,
                        description: patient.phone,
                        avatar: patient.name,
                        data: patient,
                      })),
                      total: result.total,
                    };
                  }}
                  onChange={(next) => {
                    setValue(next);
                    setError("");
                  }}
                />
              </Field>
            )}

            {activeDef.kind === "date" && (
              <Field label="تاریخ" htmlFor="sms-variable-date">
                <DateField id="sms-variable-date" value={iso} onChange={setIso} />
              </Field>
            )}

            {activeDef.kind === "time" && (
              <Field label="ساعت" htmlFor="sms-variable-hour">
                <div className="flex items-center gap-2">
                  <Select
                    id="sms-variable-hour"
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
            )}

            {activeDef.kind === "amount" && (
              <Field
                label="مبلغ (تومان)"
                htmlFor="sms-variable-amount"
                description="مبلغ به‌صورت خودکار قالب‌بندی می‌شود."
              >
                <TextInput
                  id="sms-variable-amount"
                  inputMode="numeric"
                  placeholder="۱٬۵۰۰٬۰۰۰"
                  value={rawAmount}
                  onChange={(event) => {
                    setRawAmount(event.target.value);
                    setError("");
                  }}
                />
              </Field>
            )}

            {(activeDef.kind === "text" || activeDef.kind === "phone") && (
              <Field
                label={activeDef.kind === "phone" ? "شماره تماس" : "متن جایگزین"}
                htmlFor="sms-variable-text"
              >
                <TextInput
                  id="sms-variable-text"
                  type={activeDef.kind === "phone" ? "tel" : "text"}
                  placeholder={activeDef.kind === "phone" ? "۰۲۱-۸۸۷۷۶۶۵۵" : "مثلاً جشن سالانه"}
                  value={value}
                  onChange={(event) => {
                    setValue(event.target.value);
                    setError("");
                  }}
                />
              </Field>
            )}

            {error && <p className="mt-1 text-[11.5px] text-bad">{error}</p>}

            <div className="mt-3 flex items-center justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setActive(null)}>
                انصراف
              </Button>
              <Button type="button" size="sm" onClick={applyVariable}>
                ثبت مقدار
              </Button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
