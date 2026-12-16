"use client";

import { useEffect, useState } from "react";
import type { ContactGroup, Patient } from "@/lib/api/types";
import {
  Badge,
  Button,
  Checkbox,
  Field,
  IconButton,
  Modal,
  OPTIONS_LIMIT,
  SearchInput,
  Skeleton,
  TextInput,
  useConfirm,
} from "@/components/ui";
import { formatNumber } from "@/lib/format/numbers";
import { patientsApi } from "@/features/patients/api";
import type { ContactGroupInput } from "../api";

interface PickedContact {
  id: string;
  name: string;
  phone: string;
}

/** Create a custom contact group and manage the ones already created. */
export function ContactGroupModal({
  open,
  onClose,
  groups,
  onCreate,
  onDelete,
  pending = false,
  deleting = false,
}: {
  open: boolean;
  onClose: () => void;
  groups: ContactGroup[];
  onCreate: (input: ContactGroupInput) => void;
  onDelete: (id: string) => void;
  pending?: boolean;
  deleting?: boolean;
}) {
  const confirm = useConfirm();
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Record<string, PickedContact>>({});
  const [results, setResults] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setName("");
    setQuery("");
    setSelected({});
    setError("");
    setReload(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(
      () => {
        patientsApi
          .list({ q: query.trim(), limit: OPTIONS_LIMIT, sort: "name-asc" })
          .then((result) => {
            if (cancelled) return;
            setResults(result.items);
            setLoadError(false);
          })
          .catch(() => {
            if (cancelled) return;
            setResults([]);
            setLoadError(true);
          })
          .finally(() => {
            if (!cancelled) setLoading(false);
          });
      },
      query.trim() ? 300 : 0,
    );
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query, reload]);

  const selectedList = Object.values(selected);
  const customGroups = groups.filter((group) => !group.system);

  const toggle = (patient: Patient) => {
    setSelected((current) => {
      if (current[patient.id]) {
        const next = { ...current };
        delete next[patient.id];
        return next;
      }
      return {
        ...current,
        [patient.id]: { id: patient.id, name: patient.name, phone: patient.phone },
      };
    });
  };

  const remove = (id: string) =>
    setSelected((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });

  const selectAll = () =>
    setSelected((current) => {
      const next = { ...current };
      results.forEach((patient) => {
        next[patient.id] = { id: patient.id, name: patient.name, phone: patient.phone };
      });
      return next;
    });

  const submit = () => {
    if (!name.trim()) {
      setError("نام گروه را وارد کنید.");
      return;
    }
    if (selectedList.length === 0) {
      setError("حداقل یک مخاطب برای گروه انتخاب کنید.");
      return;
    }
    onCreate({ name: name.trim(), patientIds: selectedList.map((contact) => contact.id) });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="ایجاد گروه مخاطب"
      description="گروهی از مخاطبان بسازید تا در ارسال پیامک و پیام‌های خودکار قابل انتخاب باشد."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            انصراف
          </Button>
          <Button icon="userPlus" onClick={submit} loading={pending}>
            ایجاد گروه
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field
          label="نام گروه"
          required
          htmlFor="contact-group-name"
          error={error && !name.trim() ? error : undefined}
        >
          <TextInput
            id="contact-group-name"
            placeholder="مثلاً مراجعان طرح نوروزی"
            value={name}
            invalid={error === "نام گروه را وارد کنید."}
            onChange={(event) => {
              setName(event.target.value);
              setError("");
            }}
          />
        </Field>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-medium text-fg2">مخاطبان گروه</span>
              <Badge tone={selectedList.length > 0 ? "brand" : "neutral"}>
                {formatNumber(selectedList.length)} نفر
              </Badge>
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={selectAll}
                disabled={loading || results.length === 0}
              >
                انتخاب نتایج
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelected({})}
                disabled={selectedList.length === 0}
              >
                پاک کردن
              </Button>
            </div>
          </div>

          {selectedList.length > 0 && (
            <div className="flex max-h-[76px] flex-wrap items-center gap-1.5 overflow-y-auto rounded-lg border border-line bg-field/40 p-2">
              {selectedList.map((contact) => (
                <span
                  key={contact.id}
                  title={contact.phone}
                  className="inline-flex h-6 items-center gap-1 rounded-full border border-brand/20 bg-brand-soft ps-2.5 pe-1 text-[12px] font-medium text-brand"
                >
                  {contact.name}
                  <button
                    type="button"
                    aria-label={`حذف ${contact.name}`}
                    onClick={() => remove(contact.id)}
                    className="grid size-4 place-items-center rounded-full text-brand/70 transition hover:bg-brand/15 hover:text-brand"
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}

          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="جستجوی نام یا شماره تماس…"
            className="w-full"
          />

          <div className="scrollbar-slim max-h-[240px] overflow-y-auto rounded-lg border border-line">
            {loading && (
              <div className="flex flex-col gap-1 p-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-9 w-full rounded-lg" />
                ))}
              </div>
            )}

            {!loading && loadError && (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <p className="text-[12.5px] text-bad">دریافت مخاطبان ناموفق بود.</p>
                <Button variant="outline" size="sm" onClick={() => setReload((value) => value + 1)}>
                  تلاش دوباره
                </Button>
              </div>
            )}

            {!loading && !loadError && results.length === 0 && (
              <p className="py-8 text-center text-[12.5px] text-mute">
                مخاطبی با این مشخصات پیدا نشد.
              </p>
            )}

            {!loading &&
              !loadError &&
              results.map((patient) => (
                <Checkbox
                  key={patient.id}
                  checked={Boolean(selected[patient.id])}
                  onChange={() => toggle(patient)}
                  label={patient.name}
                  description={patient.phone}
                  className="border-b border-line px-3 py-2 transition last:border-b-0 hover:bg-field/70"
                />
              ))}
          </div>
          {error && selectedList.length === 0 && <p className="text-[11.5px] text-bad">{error}</p>}
          <p className="text-[11px] text-mute">
            جستجو روی API انجام می‌شود و هر بار حداکثر ۱۰۰ مخاطب برمی‌گردد.
          </p>
        </div>

        {customGroups.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-line pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-medium text-fg2">گروه‌های ساخته‌شده</span>
              <span className="text-[11px] text-mute">
                {formatNumber(customGroups.length)} گروه
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              {customGroups.map((group) => (
                <div
                  key={group.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-1.5"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-[12.5px] text-fg2">{group.name}</span>
                    <Badge tone="neutral">{formatNumber(group.patientIds.length)} مخاطب</Badge>
                  </span>
                  <IconButton
                    icon="trash"
                    label={`حذف ${group.name}`}
                    size="sm"
                    variant="ghost"
                    disabled={deleting}
                    onClick={async () => {
                      const ok = await confirm({
                        title: `حذف گروه ${group.name}`,
                        description: "این گروه از فهرست انتخاب‌های پیامک حذف می‌شود.",
                        confirmLabel: "حذف گروه",
                        tone: "danger",
                      });
                      if (ok) onDelete(group.id);
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
