"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  Appointment,
  AppointmentStatus,
  Invoice,
  Patient,
  PaymentStatus,
  Room,
  Service,
  Specialist,
  TreatmentPlan,
} from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import {
  Combobox,
  Field,
  FormGrid,
  OPTIONS_LIMIT,
  Select,
  Switch,
  TextInput,
  Textarea,
} from "@/components/ui";
import { DateField } from "@/components/ui/date-field";
import { toast } from "@/lib/toast-store";
import { toLatinDigits } from "@/lib/format/numbers";
import { FormPage, FormSection, FormSkeleton } from "@/features/shared/form-page";
import { APPOINTMENT_STATUS, PAYMENT_STATUS, optionsOf } from "@/features/shared/status";
import {
  invoiceOption,
  patientOption,
  planOption,
  roomOption,
  serviceOption,
  specialistOption,
} from "@/features/shared/combobox-options";
import { appointmentsApi, type AppointmentInput } from "./api";
import { patientsApi } from "@/features/patients/api";
import { specialistsApi } from "@/features/specialists/api";
import { roomsApi } from "@/features/rooms/api";
import { plansApi } from "@/features/treatment-plans/api";
import { financeApi } from "@/features/finance/api";

export function AppointmentForm({ editId }: { editId?: string }) {
  const editing = Boolean(editId);
  const detail = useQuery(
    `appointments:detail:${editId}`,
    () => appointmentsApi.get(editId as string),
    { enabled: editing },
  );

  if (editing && detail.isLoading) {
    return <FormSkeleton label="بارگذاری نوبت" />;
  }
  if (editing && detail.error) {
    return <FormSkeleton label="دریافت اطلاعات نوبت ناموفق بود" error />;
  }

  return <AppointmentFormInner appointment={detail.data} />;
}

interface AppointmentFormValues {
  patientId: string;
  specialistId: string;
  serviceId: string;
  serviceTitle: string;
  startsAt: string;
  durationMin: string;
  roomId: string;
  status: AppointmentStatus;
  paymentStatus: PaymentStatus;
  amount: string;
  planId: string;
  invoiceId: string;
  invoiceNumber: string;
}

type SubmitPayload = AppointmentInput & {
  createPlan: boolean;
  planTitle: string;
  planSessions: number;
  planNotes: string;
};

function AppointmentFormInner({ appointment }: { appointment?: Appointment }) {
  const router = useRouter();
  const [values, setValues] = useState<AppointmentFormValues>({
    patientId: appointment?.patientId ?? "",
    specialistId: appointment?.specialistId ?? "",
    serviceId: appointment?.serviceId ?? "",
    serviceTitle: appointment?.serviceTitle ?? "",
    startsAt: appointment?.startsAt ?? "",
    durationMin: appointment ? String(appointment.durationMin) : "50",
    roomId: appointment?.roomId ?? "",
    status: (appointment?.status ?? "scheduled") as AppointmentStatus,
    paymentStatus: (appointment?.paymentStatus ?? "unpaid") as PaymentStatus,
    amount: appointment ? String(appointment.amount) : "",
    planId: appointment?.planId ?? "",
    invoiceId: appointment?.invoiceId ?? "",
    invoiceNumber: appointment?.invoiceNumber ?? "",
  });
  const [names, setNames] = useState({
    patient: appointment?.patientName ?? "",
    specialist: appointment?.specialistName ?? "",
    room: appointment?.roomName ?? "",
  });
  const [createPlan, setCreatePlan] = useState(false);
  const [plan, setPlan] = useState({
    title: "",
    sessions: "12",
    notes: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  /* Option sources are fetched on demand and capped by the API. */
  const fetchPatients = async (q: string) => {
    const result = await patientsApi.list({ q, limit: OPTIONS_LIMIT, sort: "name-asc" });
    return { items: result.items.map(patientOption), total: result.total };
  };

  const fetchSpecialists = async (q: string) => {
    const result = await specialistsApi.list({ q, limit: OPTIONS_LIMIT });
    return { items: result.items.map(specialistOption), total: result.total };
  };

  const fetchServices = async (q: string) => {
    if (!values.specialistId) return { items: [], total: 0 };
    const result = await specialistsApi.services(values.specialistId, {
      q,
      status: "active",
      limit: OPTIONS_LIMIT,
    });
    return { items: result.items.map(serviceOption), total: result.total };
  };

  const fetchRooms = async (q: string) => {
    const result = await roomsApi.list({ q, limit: OPTIONS_LIMIT });
    return { items: result.items.map(roomOption), total: result.total };
  };

  const fetchInvoices = async (q: string) => {
    if (!values.patientId) return { items: [], total: 0 };
    const result = await financeApi.invoices({
      patientId: values.patientId,
      q,
      limit: OPTIONS_LIMIT,
    });
    return { items: result.items.map(invoiceOption), total: result.total };
  };

  const fetchPlans = async (q: string) => {
    if (!values.patientId) return { items: [], total: 0 };
    const result = await plansApi.list({
      patientId: values.patientId,
      q,
      limit: OPTIONS_LIMIT,
    });
    return { items: result.items.map(planOption), total: result.total };
  };

  /* Keep the service selector in sync when editing legacy rows that only stored a title. */
  useEffect(() => {
    if (values.serviceId || !values.specialistId || !values.serviceTitle) return;
    let cancelled = false;
    specialistsApi
      .services(values.specialistId, {
        q: values.serviceTitle,
        status: "active",
        limit: 5,
      })
      .then((result) => {
        if (cancelled) return;
        const match = result.items.find((service) => service.title === values.serviceTitle);
        if (match) {
          setValues((current) => ({
            ...current,
            serviceId: match.id,
            durationMin: String(match.durationMin),
            amount: current.amount || String(match.price),
          }));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [values.serviceId, values.specialistId, values.serviceTitle]);

  const set = <K extends keyof AppointmentFormValues>(key: K, value: AppointmentFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };

  const selectPatient = (patientId: string, option?: { label: string }) => {
    setNames((current) => ({ ...current, patient: option?.label ?? "" }));
    setValues((current) => ({
      ...current,
      patientId,
      specialistId: current.patientId === patientId ? current.specialistId : "",
      serviceId: "",
      serviceTitle: "",
      planId: "",
      invoiceId: "",
      invoiceNumber: "",
    }));
    setErrors((current) => ({ ...current, patientId: "" }));
  };

  const selectSpecialist = (specialistId: string, option?: { label: string }) => {
    setNames((current) => ({ ...current, specialist: option?.label ?? "" }));
    setValues((current) => ({
      ...current,
      specialistId,
      serviceId: "",
      serviceTitle: "",
    }));
    setErrors((current) => ({ ...current, specialistId: "", serviceId: "" }));
  };

  const selectService = (serviceId: string, option?: { data?: Service }) => {
    const service = option?.data;
    setValues((current) => ({
      ...current,
      serviceId,
      serviceTitle: service?.title ?? "",
      durationMin: service ? String(service.durationMin) : current.durationMin,
      amount: service ? String(service.price) : current.amount,
    }));
    setErrors((current) => ({ ...current, serviceId: "" }));
  };

  const selectRoom = (roomId: string, option?: { data?: Room }) => {
    setNames((current) => ({ ...current, room: option?.data?.name ?? "" }));
    set("roomId", roomId);
  };

  const selectInvoice = (invoiceId: string, option?: { data?: Invoice }) => {
    const invoice = option?.data;
    setValues((current) => ({
      ...current,
      invoiceId,
      invoiceNumber: invoice?.number ?? "",
      paymentStatus:
        invoice && invoice.status !== "cancelled" ? invoice.status : current.paymentStatus,
    }));
  };

  const mutation = useMutation(
    async (payload: SubmitPayload) => {
      const {
        createPlan: shouldCreatePlan,
        planTitle,
        planSessions,
        planNotes,
        ...appointmentInput
      } = payload;
      let planId = payload.planId || null;
      if (shouldCreatePlan) {
        const createdPlan = await plansApi.create({
          title: planTitle,
          patientId: appointmentInput.patientId,
          patientName: appointmentInput.patientName ?? "",
          specialistId: appointmentInput.specialistId,
          specialistName: appointmentInput.specialistName ?? "",
          status: "active",
          sessionsCount: planSessions,
          startsAt: appointmentInput.startsAt,
          notes: planNotes,
        });
        planId = createdPlan.id;
      }
      const body: AppointmentInput = { ...appointmentInput, planId };
      return appointment
        ? appointmentsApi.update(appointment.id, body)
        : appointmentsApi.create(body);
    },
    {
      invalidate: ["appointments", "plans", "invoices", "dashboard:summary"],
      onSuccess: () => {
        toast.success(
          appointment
            ? "نوبت به‌روزرسانی شد."
            : createPlan
              ? "نوبت و برنامه درمان ثبت شدند."
              : "نوبت جدید ثبت شد.",
        );
        router.push("/appointments");
      },
      onError: (error) => toast.error("ذخیره نوبت ناموفق بود.", error.message),
    },
  );

  const submit = () => {
    const nextErrors: Record<string, string> = {};
    if (!values.patientId) nextErrors.patientId = "ابتدا مراجع را انتخاب کنید.";
    if (!values.specialistId) nextErrors.specialistId = "متخصص را انتخاب کنید.";
    if (!values.serviceId) nextErrors.serviceId = "یکی از خدمات متخصص را انتخاب کنید.";
    if (!values.startsAt) nextErrors.startsAt = "تاریخ و ساعت را انتخاب کنید.";
    if (!toLatinDigits(values.amount).trim() || Number(toLatinDigits(values.amount)) <= 0)
      nextErrors.amount = "مبلغ معتبر وارد کنید.";
    if (createPlan) {
      if (!plan.title.trim()) nextErrors.planTitle = "عنوان برنامه درمان را وارد کنید.";
      if (Number(toLatinDigits(plan.sessions)) <= 0)
        nextErrors.planSessions = "تعداد جلسات معتبر وارد کنید.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.error("لطفاً فیلدهای الزامی را تکمیل کنید.");
      return;
    }

    void mutation.run({
      patientId: values.patientId,
      patientName: names.patient,
      specialistId: values.specialistId,
      specialistName: names.specialist,
      serviceId: values.serviceId || null,
      serviceTitle: values.serviceTitle || "جلسه مشاوره",
      startsAt: values.startsAt,
      durationMin: Number(toLatinDigits(values.durationMin)) || 50,
      roomId: values.roomId || null,
      roomName: names.room || null,
      status: values.status,
      paymentStatus: values.paymentStatus,
      amount: Number(toLatinDigits(values.amount)) || 0,
      planId: values.planId || null,
      invoiceId: values.invoiceId || null,
      invoiceNumber: values.invoiceNumber || null,
      createPlan,
      planTitle: plan.title.trim(),
      planSessions: Number(toLatinDigits(plan.sessions)) || 1,
      planNotes: plan.notes.trim(),
    });
  };

  return (
    <FormPage
      title={appointment ? "ویرایش نوبت" : "افزودن نوبت"}
      description={
        appointment
          ? "اطلاعات نوبت را به‌روزرسانی کنید."
          : "ابتدا مراجع، سپس متخصص و در ادامه خدمت مورد نظر را انتخاب کنید."
      }
      breadcrumb={[
        { label: "نوبت‌ها", href: "/appointments" },
        { label: appointment ? "ویرایش" : "نوبت جدید" },
      ]}
      onSubmit={submit}
      cancelHref="/appointments"
      pending={mutation.isPending}
      submitLabel={appointment ? "ذخیره تغییرات" : "ثبت نوبت"}
    >
      <FormSection
        title="مراجع، متخصص و خدمت"
        description="فهرست‌ها هنگام باز شدن جستجو می‌شوند و هر بار حداکثر ۱۰۰ گزینه از API می‌آید."
      >
        <FormGrid>
          <Field label="مراجع" required error={errors.patientId} htmlFor="patientId">
            <Combobox<Patient>
              id="patientId"
              value={values.patientId}
              placeholder="۱. انتخاب مراجع"
              searchPlaceholder="جستجوی نام یا شماره مراجع…"
              selectedLabel={names.patient}
              fetchOptions={fetchPatients}
              resolveOption={async (id) => patientOption(await patientsApi.get(id))}
              invalid={Boolean(errors.patientId)}
              onChange={(value, option) => selectPatient(value, option)}
            />
          </Field>

          <Field
            label="متخصص"
            required
            error={errors.specialistId}
            htmlFor="specialistId"
            description={!values.patientId ? "ابتدا مراجع را انتخاب کنید." : undefined}
          >
            <Combobox<Specialist>
              id="specialistId"
              value={values.specialistId}
              placeholder={values.patientId ? "۲. انتخاب متخصص" : "در انتظار انتخاب مراجع"}
              searchPlaceholder="جستجوی نام یا تخصص…"
              selectedLabel={names.specialist}
              fetchOptions={fetchSpecialists}
              resolveOption={async (id) => specialistOption(await specialistsApi.get(id))}
              disabled={!values.patientId}
              invalid={Boolean(errors.specialistId)}
              onChange={(value, option) => selectSpecialist(value, option)}
            />
          </Field>

          <Field
            label="خدمت"
            required
            error={errors.serviceId}
            htmlFor="serviceId"
            description={
              !values.specialistId
                ? "ابتدا متخصص را انتخاب کنید."
                : "فقط خدمات فعال نمایش داده می‌شوند."
            }
          >
            <Combobox<Service>
              id="serviceId"
              value={values.serviceId}
              placeholder={values.specialistId ? "۳. انتخاب خدمت" : "در انتظار انتخاب متخصص"}
              searchPlaceholder="جستجوی خدمت…"
              selectedLabel={values.serviceTitle}
              fetchOptions={fetchServices}
              disabled={!values.specialistId}
              invalid={Boolean(errors.serviceId)}
              onChange={(value, option) => selectService(value, option)}
            />
          </Field>

          <Field
            label="تاریخ و ساعت برگزاری"
            required
            error={errors.startsAt}
            htmlFor="startsAt"
            className="sm:col-span-2"
          >
            <DateField
              id="startsAt"
              mode="datetime"
              value={values.startsAt || null}
              invalid={Boolean(errors.startsAt)}
              onChange={(iso) => set("startsAt", iso)}
            />
          </Field>

          <Field label="مدت جلسه (دقیقه)" htmlFor="durationMin">
            <TextInput
              id="durationMin"
              inputMode="numeric"
              value={values.durationMin}
              onChange={(event) => set("durationMin", event.target.value)}
            />
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection
        title="برنامه درمان"
        description="در صورت نیاز، همراه با ثبت نوبت یک برنامه درمان هم برای مراجع ایجاد کنید."
      >
        <label className="flex items-start justify-between gap-4 rounded-lg border border-line bg-field/50 px-4 py-3">
          <span className="flex flex-col gap-0.5">
            <span className="text-[13px] font-medium text-fg">
              ایجاد برنامه درمان برای این مراجع
            </span>
            <span className="text-[12px] text-mute">
              برنامه به‌صورت خودکار به این نوبت متصل می‌شود.
            </span>
          </span>
          <Switch checked={createPlan} onChange={setCreatePlan} />
        </label>

        {createPlan && (
          <FormGrid>
            <Field
              label="عنوان برنامه"
              required
              error={errors.planTitle}
              htmlFor="planTitle"
              className="sm:col-span-2"
            >
              <TextInput
                id="planTitle"
                placeholder="مثلاً برنامه درمان اضطراب"
                value={plan.title}
                invalid={Boolean(errors.planTitle)}
                onChange={(event) => {
                  setPlan((current) => ({ ...current, title: event.target.value }));
                  setErrors((current) => ({ ...current, planTitle: "" }));
                }}
              />
            </Field>

            <Field label="تعداد جلسات" required error={errors.planSessions} htmlFor="planSessions">
              <TextInput
                id="planSessions"
                inputMode="numeric"
                value={plan.sessions}
                invalid={Boolean(errors.planSessions)}
                onChange={(event) => {
                  setPlan((current) => ({ ...current, sessions: event.target.value }));
                  setErrors((current) => ({ ...current, planSessions: "" }));
                }}
              />
            </Field>

            <Field
              label="یادداشت درمانگر"
              htmlFor="planNotes"
              className="sm:col-span-2 xl:col-span-3"
            >
              <Textarea
                id="planNotes"
                placeholder="توضیحات و نکات مهم برنامه…"
                value={plan.notes}
                onChange={(event) =>
                  setPlan((current) => ({ ...current, notes: event.target.value }))
                }
              />
            </Field>
          </FormGrid>
        )}
      </FormSection>

      <FormSection
        title="وضعیت، پرداخت و اتصال‌ها"
        description="وضعیت برگزاری، فاکتور مرتبط و برنامه درمان فعلی"
      >
        <FormGrid>
          <Field label="وضعیت برگزاری" htmlFor="status">
            <Select
              id="status"
              options={optionsOf(APPOINTMENT_STATUS)}
              value={values.status}
              onChange={(event) => set("status", event.target.value as AppointmentStatus)}
            />
          </Field>

          <Field label="وضعیت پرداخت" htmlFor="paymentStatus">
            <Select
              id="paymentStatus"
              options={optionsOf(PAYMENT_STATUS)}
              value={values.paymentStatus}
              onChange={(event) => set("paymentStatus", event.target.value as PaymentStatus)}
            />
          </Field>

          <Field label="مبلغ این جلسه (تومان)" required error={errors.amount} htmlFor="amount">
            <TextInput
              id="amount"
              inputMode="numeric"
              value={values.amount}
              invalid={Boolean(errors.amount)}
              onChange={(event) => set("amount", event.target.value)}
            />
          </Field>

          <Field label="اتاق" htmlFor="roomId">
            <Combobox<Room>
              id="roomId"
              value={values.roomId}
              placeholder="بدون اتاق"
              searchPlaceholder="جستجوی اتاق…"
              selectedLabel={names.room}
              fetchOptions={fetchRooms}
              resolveOption={async (id) => roomOption(await roomsApi.get(id))}
              onChange={(value, option) => selectRoom(value, option)}
            />
          </Field>

          <Field
            label="فاکتور مرتبط"
            htmlFor="invoiceId"
            description={
              !values.patientId
                ? "ابتدا مراجع را انتخاب کنید."
                : "با انتخاب فاکتور، شماره و وضعیت پرداخت نوبت هم به‌روز می‌شود."
            }
          >
            <Combobox<Invoice>
              id="invoiceId"
              value={values.invoiceId}
              placeholder="بدون فاکتور"
              searchPlaceholder="جستجوی شماره فاکتور…"
              emptyText="برای این مراجع فاکتوری پیدا نشد."
              selectedLabel={values.invoiceNumber ? `فاکتور ${values.invoiceNumber}` : ""}
              fetchOptions={fetchInvoices}
              resolveOption={async (id) => invoiceOption(await financeApi.invoice(id))}
              disabled={!values.patientId}
              onChange={(value, option) => selectInvoice(value, option)}
            />
          </Field>

          <Field
            label="برنامه درمان"
            htmlFor="planId"
            description={
              createPlan
                ? "برنامه جدید در همین فرم ساخته می‌شود."
                : "اختیاری؛ نوبت را به یک برنامه درمان موجود متصل می‌کند."
            }
          >
            <Combobox<TreatmentPlan>
              id="planId"
              value={values.planId}
              placeholder="بدون برنامه درمان"
              searchPlaceholder="جستجوی برنامه درمان…"
              emptyText="برای این مراجع برنامه‌ای پیدا نشد."
              fetchOptions={fetchPlans}
              resolveOption={async (id) => planOption(await plansApi.get(id))}
              disabled={createPlan || !values.patientId}
              onChange={(value) => set("planId", value)}
            />
          </Field>
        </FormGrid>
      </FormSection>
    </FormPage>
  );
}
