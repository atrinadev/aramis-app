"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Crumb, SelectOption } from "@/components/ui";
import {
  Combobox,
  Field,
  FormGrid,
  Select,
  Textarea,
  TextInput,
  type ComboboxOption,
  type ComboboxResult,
} from "@/components/ui";
import { DateField } from "@/components/ui/date-field";
import { toast } from "@/lib/toast-store";
import { FormPage, FormSection } from "./form-page";

export interface FormField {
  key: string;
  label: string;
  type?: "text" | "tel" | "number" | "date" | "datetime" | "select" | "combobox" | "textarea";
  options?: SelectOption[];
  /** Required for `type: "combobox"`; fetches a debounced, capped result page. */
  fetchOptions?: (query: string) => Promise<ComboboxResult>;
  resolveOption?: (value: string) => Promise<ComboboxOption | null | undefined>;
  /** Label for the initial value in edit screens. */
  selectedLabel?: string;
  /** Captures the picked option (e.g. to submit its display name). */
  onSelect?: (option?: ComboboxOption) => void;
  placeholder?: string;
  description?: string;
  required?: boolean;
  /** Column span inside the 3-column form grid. */
  span?: 1 | 2 | 3;
}

/**
 * Declarative create/edit form. Feature modules only describe their fields and
 * the submit call, keeping screens tiny and consistent.
 */
export function EntityForm({
  title,
  description,
  breadcrumb,
  cancelHref,
  fields,
  initial = {},
  submitLabel = "ذخیره",
  onSubmit,
  sectionTitle = "اطلاعات اصلی",
  sectionDescription,
}: {
  title: string;
  description?: string;
  breadcrumb?: Crumb[];
  cancelHref: string;
  fields: FormField[];
  initial?: Record<string, string>;
  submitLabel?: string;
  onSubmit: (values: Record<string, string>) => Promise<boolean>;
  sectionTitle?: string;
  sectionDescription?: string;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = (key: string) => (value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };

  const handleSubmit = async () => {
    const nextErrors: Record<string, string> = {};
    for (const field of fields) {
      if (field.required && !values[field.key]?.trim())
        nextErrors[field.key] = "این فیلد الزامی است.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.error("لطفاً فیلدهای الزامی را تکمیل کنید.");
      return;
    }

    setPending(true);
    try {
      const ok = await onSubmit(values);
      if (ok) router.push(cancelHref);
    } finally {
      setPending(false);
    }
  };

  return (
    <FormPage
      title={title}
      description={description}
      breadcrumb={breadcrumb}
      onSubmit={handleSubmit}
      submitLabel={submitLabel}
      cancelHref={cancelHref}
      pending={pending}
    >
      <FormSection title={sectionTitle} description={sectionDescription}>
        <FormGrid>
          {fields.map((field) => (
            <Field
              key={field.key}
              label={field.label}
              required={field.required}
              description={field.description}
              error={errors[field.key]}
              htmlFor={`field-${field.key}`}
              className={
                field.span === 3
                  ? "sm:col-span-2 xl:col-span-3"
                  : field.span === 2
                    ? "sm:col-span-2"
                    : undefined
              }
            >
              {field.type === "select" ? (
                <Select
                  id={`field-${field.key}`}
                  placeholder={field.placeholder ?? "انتخاب کنید"}
                  options={field.options ?? []}
                  value={values[field.key] ?? ""}
                  invalid={Boolean(errors[field.key])}
                  onChange={(event) => set(field.key)(event.target.value)}
                />
              ) : field.type === "combobox" ? (
                <Combobox
                  id={`field-${field.key}`}
                  value={values[field.key] ?? ""}
                  placeholder={field.placeholder ?? "انتخاب کنید"}
                  selectedLabel={field.selectedLabel}
                  fetchOptions={field.fetchOptions ?? (async () => ({ items: [], total: 0 }))}
                  resolveOption={field.resolveOption}
                  invalid={Boolean(errors[field.key])}
                  onChange={(value, option) => {
                    set(field.key)(value);
                    field.onSelect?.(option);
                  }}
                />
              ) : field.type === "date" || field.type === "datetime" ? (
                <DateField
                  id={`field-${field.key}`}
                  mode={field.type === "datetime" ? "datetime" : "date"}
                  value={values[field.key] || null}
                  invalid={Boolean(errors[field.key])}
                  onChange={set(field.key)}
                />
              ) : field.type === "textarea" ? (
                <Textarea
                  id={`field-${field.key}`}
                  placeholder={field.placeholder ?? field.label}
                  value={values[field.key] ?? ""}
                  invalid={Boolean(errors[field.key])}
                  onChange={(event) => set(field.key)(event.target.value)}
                />
              ) : (
                <TextInput
                  id={`field-${field.key}`}
                  type={field.type === "number" ? "text" : field.type}
                  inputMode={field.type === "number" ? "numeric" : undefined}
                  placeholder={field.placeholder ?? field.label}
                  value={values[field.key] ?? ""}
                  invalid={Boolean(errors[field.key])}
                  onChange={(event) => set(field.key)(event.target.value)}
                />
              )}
            </Field>
          ))}
        </FormGrid>
      </FormSection>
    </FormPage>
  );
}
