import {
  addDays,
  atTime,
  fromJalaliISO,
  isSameDay,
  parseISO,
  startOfToday,
  toISO,
} from "@/lib/format/dates";
import { JALALI_MONTHS } from "@/lib/format/dates";
import type {
  Appointment,
  Assessment,
  ClinicAdmin,
  ContactGroup,
  DashboardSummary,
  FinancialAuditEntry,
  FinancialReport,
  FinancialSummary,
  Invoice,
  Notification,
  Patient,
  Room,
  Service,
  Settlement,
  SettlementLine,
  SmsAutomation,
  SmsMessage,
  Specialist,
  StaffMember,
  Transaction,
  TreatmentPlan,
} from "@/lib/api/types";
import {
  invoiceStatusOf,
  settlementStatusOf,
  specialistShare,
  sumMoney,
} from "@/lib/finance/calculations";

const TODAY = startOfToday();
const at = (dayOffset: number, hour = 10, minute = 0) =>
  toISO(atTime(addDays(TODAY, dayOffset), hour, minute));
const created = at(-240, 9);

export const db: {
  patients: Patient[];
  specialists: Specialist[];
  staff: StaffMember[];
  admins: ClinicAdmin[];
  rooms: Room[];
  services: Service[];
  appointments: Appointment[];
  assessments: Assessment[];
  plans: TreatmentPlan[];
  invoices: Invoice[];
  transactions: Transaction[];
  settlements: Settlement[];
  financialAudits: FinancialAuditEntry[];
  contactGroups: ContactGroup[];
  smsMessages: SmsMessage[];
  smsAutomations: SmsAutomation[];
  notifications: Notification[];
} = {
  patients: [
    {
      id: "p1",
      name: "سارا احمدی",
      phone: "۰۹۱۵۴۶۸۹۸۲۱",
      birthDate: fromJalaliISO(1372, 4, 12),
      gender: "female",
      address: "تهران، میدان ونک",
      job: "کارشناس بازاریابی",
      createdAt: created,
    },
    {
      id: "p2",
      name: "احسان محمدپور",
      phone: "۰۹۱۲۳۴۵۶۷۸۹",
      birthDate: fromJalaliISO(1368, 9, 3),
      gender: "male",
      address: "تهران، سعادت آباد",
      job: "مهندس نرم‌افزار",
      createdAt: created,
    },
    {
      id: "p3",
      name: "زامیاد حسن زاده",
      phone: "۰۹۱۵۴۶۸۹۸۲۱",
      birthDate: fromJalaliISO(1385, 1, 21),
      gender: "male",
      address: "کرج، گوهردشت",
      job: "دانشجو",
      createdAt: created,
    },
    {
      id: "p4",
      name: "مزدا مفاخری",
      phone: "۰۹۱۲۳۴۵۶۷۸۹",
      birthDate: fromJalaliISO(1360, 7, 8),
      gender: "female",
      address: "تهران، ولنجک",
      job: "مدیر منابع انسانی",
      createdAt: created,
    },
    {
      id: "p5",
      name: "مینا سعادت پیشه",
      phone: "۰۹۱۲۳۴۵۶۷۸۹",
      birthDate: fromJalaliISO(1375, 12, 2),
      gender: "female",
      address: "تهران، جنت آباد",
      job: "معلم",
      createdAt: created,
    },
    {
      id: "p6",
      name: "رضا علیپور",
      phone: "۰۹۱۵۴۶۸۹۸۲۱",
      birthDate: fromJalaliISO(1366, 3, 17),
      gender: "male",
      address: "تهران، شهرک غرب",
      job: "حسابدار",
      createdAt: created,
    },
    {
      id: "p7",
      name: "خاطره زیبایی",
      phone: "۰۹۱۲۳۴۵۶۷۸۹",
      birthDate: fromJalaliISO(1370, 6, 30),
      gender: "female",
      address: "تهران، تهرانپارس",
      job: "طراح گرافیک",
      createdAt: created,
    },
    {
      id: "p8",
      name: "علی مومنی",
      phone: "۰۹۱۵۴۶۸۹۸۲۱",
      birthDate: fromJalaliISO(1381, 2, 14),
      gender: "male",
      address: "تهران، نیاوران",
      job: "دانشجو",
      createdAt: created,
    },
    {
      id: "p9",
      name: "الهام حسینی",
      phone: "۰۹۱۲۳۴۵۶۷۸۹",
      birthDate: fromJalaliISO(1373, 10, 5),
      gender: "female",
      address: "تهران، پونک",
      job: "پرستار",
      createdAt: created,
    },
  ] satisfies Patient[],

  specialists: [
    {
      id: "s1",
      name: "سینا کاشی",
      specialty: "روانشناس بالینی",
      phone: "۰۹۱۲۳۴۵۶۷۸۹",
      licenseNo: "۱۲۴۵۸",
      clinicSharePct: 30,
      sessionsCount: 128,
      status: "active",
      createdAt: created,
    },
    {
      id: "s2",
      name: "سید محمد امین مغانلو",
      specialty: "روانپزشک",
      phone: "۰۹۱۵۴۶۸۹۸۲۱",
      licenseNo: "۸۸۲۱۳",
      clinicSharePct: 25,
      sessionsCount: 94,
      status: "active",
      createdAt: created,
    },
    {
      id: "s3",
      name: "ایمان صفا",
      specialty: "مشاور خانواده",
      phone: "۰۹۱۲۳۴۵۶۷۸۹",
      licenseNo: "۵۵۲۱۴",
      clinicSharePct: 20,
      sessionsCount: 67,
      status: "active",
      createdAt: created,
    },
    {
      id: "s4",
      name: "دکتر محمد علی نصر اصفهانی",
      specialty: "روانپزشک",
      phone: "۰۹۱۵۴۶۸۹۸۲۱",
      licenseNo: "۳۳۱۹۸",
      clinicSharePct: 35,
      sessionsCount: 112,
      status: "inactive",
      createdAt: created,
    },
    {
      id: "s5",
      name: "دکتر محمدی",
      specialty: "روانشناس کودک",
      phone: "۰۹۱۲۳۴۵۶۷۸۹",
      licenseNo: "۷۷۸۱۲",
      clinicSharePct: 25,
      sessionsCount: 88,
      status: "active",
      createdAt: created,
    },
  ] satisfies Specialist[],

  staff: [
    {
      id: "st1",
      name: "نگار رضایی",
      jobTitle: "مسئول پذیرش",
      phone: "۰۹۱۲۳۴۵۶۷۸۹",
      accessLevel: "reception",
      status: "active",
      joinedAt: fromJalaliISO(1402, 5, 1),
      createdAt: created,
    },
    {
      id: "st2",
      name: "کامران پارسا",
      jobTitle: "حسابدار",
      phone: "۰۹۱۵۴۶۸۹۸۲۱",
      accessLevel: "finance",
      status: "active",
      joinedAt: fromJalaliISO(1401, 11, 20),
      createdAt: created,
    },
    {
      id: "st3",
      name: "الهام حسینی",
      jobTitle: "منشی",
      phone: "۰۹۱۲۳۴۵۶۷۸۹",
      accessLevel: "reception",
      status: "inactive",
      joinedAt: fromJalaliISO(1403, 2, 10),
      createdAt: created,
    },
    {
      id: "st4",
      name: "بهزاد کریمی",
      jobTitle: "مسئول مالی",
      phone: "۰۹۱۵۴۶۸۹۸۲۱",
      accessLevel: "finance",
      status: "active",
      joinedAt: fromJalaliISO(1400, 8, 5),
      createdAt: created,
    },
  ] satisfies StaffMember[],

  admins: [
    {
      id: "a1",
      name: "دکتر علی محرابی",
      phone: "۰۹۱۲۱۲۳۴۵۶۷",
      role: "clinic-admin",
      status: "active",
      createdAt: created,
    },
    {
      id: "a2",
      name: "مریم موسی زاده",
      phone: "۰۹۱۲۳۴۵۶۷۸۹",
      role: "clinic-admin",
      status: "active",
      createdAt: created,
    },
    {
      id: "a3",
      name: "علی سیا",
      phone: "۰۹۱۵۴۶۸۹۸۲۱",
      role: "finance",
      status: "inactive",
      createdAt: created,
    },
  ] satisfies ClinicAdmin[],

  rooms: [
    {
      id: "r1",
      name: "اتاق یک",
      capacity: 2,
      usage: "مشاوره فردی",
      status: "free",
      createdAt: created,
    },
    {
      id: "r2",
      name: "اتاق دو",
      capacity: 4,
      usage: "مشاوره خانواده",
      status: "in-use",
      createdAt: created,
    },
    {
      id: "r3",
      name: "اتاق سه",
      capacity: 2,
      usage: "مشاوره فردی",
      status: "free",
      createdAt: created,
    },
    {
      id: "r4",
      name: "اتاق چهار",
      capacity: 8,
      usage: "جلسه گروهی",
      status: "free",
      createdAt: created,
    },
    {
      id: "r5",
      name: "اتاق پنج",
      capacity: 2,
      usage: "ارزیابی",
      status: "in-use",
      createdAt: created,
    },
    {
      id: "r6",
      name: "اتاق شش",
      capacity: 2,
      usage: "ارزیابی",
      status: "disabled",
      createdAt: created,
    },
  ] satisfies Room[],

  services: [
    {
      id: "sv1",
      specialistId: "s1",
      title: "جلسه مشاوره فردی",
      durationMin: 50,
      price: 900_000,
      status: "active",
      createdAt: created,
    },
    {
      id: "sv2",
      specialistId: "s1",
      title: "جلسه مشاوره خانواده",
      durationMin: 70,
      price: 1_400_000,
      status: "active",
      createdAt: created,
    },
    {
      id: "sv3",
      specialistId: "s2",
      title: "ویزیت روانپزشکی",
      durationMin: 30,
      price: 1_200_000,
      status: "active",
      createdAt: created,
    },
    {
      id: "sv4",
      specialistId: "s2",
      title: "ارزیابی شخصیت (MMPI)",
      durationMin: 90,
      price: 1_200_000,
      status: "active",
      createdAt: created,
    },
    {
      id: "sv5",
      specialistId: "s3",
      title: "جلسه زوج درمانی",
      durationMin: 70,
      price: 1_500_000,
      status: "active",
      createdAt: created,
    },
    {
      id: "sv6",
      specialistId: "s4",
      title: "ویزیت فوق تخصصی",
      durationMin: 45,
      price: 1_800_000,
      status: "active",
      createdAt: created,
    },
    {
      id: "sv7",
      specialistId: "s5",
      title: "بازی درمانی کودک",
      durationMin: 60,
      price: 950_000,
      status: "active",
      createdAt: created,
    },
    {
      id: "sv8",
      specialistId: "s5",
      title: "جلسه گروه درمانی",
      durationMin: 90,
      price: 500_000,
      status: "inactive",
      createdAt: created,
    },
  ] satisfies Service[],

  appointments: [
    {
      id: "ap1",
      patientId: "p1",
      patientName: "سارا احمدی",
      specialistId: "s1",
      specialistName: "سینا کاشی",
      serviceTitle: "جلسه مشاوره فردی",
      startsAt: at(-1, 9, 30),
      durationMin: 50,
      roomId: "r1",
      roomName: "اتاق یک",
      status: "canceled",
      paymentStatus: "paid",
      amount: 150_000,
      planId: "pl1",
      createdAt: created,
    },
    {
      id: "ap2",
      patientId: "p4",
      patientName: "مزدا مفاخری",
      specialistId: "s2",
      specialistName: "سید محمد امین مغانلو",
      serviceTitle: "ویزیت روانپزشکی",
      startsAt: at(-1, 10, 0),
      durationMin: 30,
      roomId: "r2",
      roomName: "اتاق دو",
      status: "done",
      paymentStatus: "partial",
      amount: 100_000,
      planId: "pl2",
      createdAt: created,
    },
    {
      id: "ap3",
      patientId: "p3",
      patientName: "زامیاد حسن زاده",
      specialistId: "s3",
      specialistName: "ایمان صفا",
      serviceTitle: "جلسه زوج درمانی",
      startsAt: at(0, 9, 30),
      durationMin: 70,
      roomId: "r3",
      roomName: "اتاق سه",
      status: "scheduled",
      paymentStatus: "partial",
      amount: 100_000,
      planId: "pl3",
      createdAt: created,
    },
    {
      id: "ap4",
      patientId: "p2",
      patientName: "احسان محمدپور",
      specialistId: "s4",
      specialistName: "دکتر محمد علی نصر اصفهانی",
      serviceTitle: "ویزیت فوق تخصصی",
      startsAt: at(0, 10, 0),
      durationMin: 45,
      roomId: "r5",
      roomName: "اتاق پنج",
      status: "done",
      paymentStatus: "paid",
      amount: 1_800_000,
      planId: "pl4",
      createdAt: created,
    },
    {
      id: "ap5",
      patientId: "p5",
      patientName: "مینا سعادت پیشه",
      specialistId: "s1",
      specialistName: "سینا کاشی",
      serviceTitle: "جلسه مشاوره فردی",
      startsAt: at(0, 11, 15),
      durationMin: 50,
      roomId: "r1",
      roomName: "اتاق یک",
      status: "scheduled",
      paymentStatus: "unpaid",
      amount: 900_000,
      planId: "pl5",
      createdAt: created,
    },
    {
      id: "ap6",
      patientId: "p6",
      patientName: "رضا علیپور",
      specialistId: "s3",
      specialistName: "ایمان صفا",
      serviceTitle: "جلسه زوج درمانی",
      startsAt: at(0, 12, 0),
      durationMin: 70,
      roomId: "r2",
      roomName: "اتاق دو",
      status: "scheduled",
      paymentStatus: "paid",
      amount: 1_500_000,
      planId: "pl4",
      createdAt: created,
    },
    {
      id: "ap7",
      patientId: "p7",
      patientName: "خاطره زیبایی",
      specialistId: "s5",
      specialistName: "دکتر محمدی",
      serviceTitle: "بازی درمانی کودک",
      startsAt: at(0, 16, 30),
      durationMin: 60,
      roomId: "r4",
      roomName: "اتاق چهار",
      status: "scheduled",
      paymentStatus: "paid",
      amount: 950_000,
      planId: "pl6",
      createdAt: created,
    },
    {
      id: "ap8",
      patientId: "p8",
      patientName: "علی مومنی",
      specialistId: "s2",
      specialistName: "سید محمد امین مغانلو",
      serviceTitle: "ویزیت روانپزشکی",
      startsAt: at(0, 17, 0),
      durationMin: 30,
      roomId: "r5",
      roomName: "اتاق پنج",
      status: "scheduled",
      paymentStatus: "unpaid",
      amount: 1_200_000,
      planId: "pl7",
      createdAt: created,
    },
    {
      id: "ap9",
      patientId: "p9",
      patientName: "الهام حسینی",
      specialistId: "s1",
      specialistName: "سینا کاشی",
      serviceTitle: "جلسه مشاوره فردی",
      startsAt: at(1, 9, 0),
      durationMin: 50,
      roomId: "r1",
      roomName: "اتاق یک",
      status: "scheduled",
      paymentStatus: "unpaid",
      amount: 900_000,
      planId: "pl8",
      createdAt: created,
    },
    {
      id: "ap10",
      patientId: "p1",
      patientName: "سارا احمدی",
      specialistId: "s1",
      specialistName: "سینا کاشی",
      serviceTitle: "جلسه مشاوره فردی",
      startsAt: at(2, 10, 30),
      durationMin: 50,
      roomId: "r3",
      roomName: "اتاق سه",
      status: "scheduled",
      paymentStatus: "paid",
      amount: 900_000,
      planId: "pl1",
      createdAt: created,
    },
    {
      id: "ap11",
      patientId: "p2",
      patientName: "احسان محمدپور",
      specialistId: "s4",
      specialistName: "دکتر محمد علی نصر اصفهانی",
      serviceTitle: "ویزیت فوق تخصصی",
      startsAt: at(-3, 11, 0),
      durationMin: 45,
      roomId: "r5",
      roomName: "اتاق پنج",
      status: "canceled",
      paymentStatus: "partial",
      amount: 1_800_000,
      planId: "pl4",
      createdAt: created,
    },
    {
      id: "ap12",
      patientId: "p4",
      patientName: "مزدا مفاخری",
      specialistId: "s2",
      specialistName: "سید محمد امین مغانلو",
      serviceTitle: "ارزیابی شخصیت (MMPI)",
      startsAt: at(-5, 15, 0),
      durationMin: 90,
      roomId: "r2",
      roomName: "اتاق دو",
      status: "done",
      paymentStatus: "paid",
      amount: 1_200_000,
      planId: "pl2",
      createdAt: created,
    },
  ] satisfies Appointment[],

  assessments: [
    {
      id: "as1",
      patientName: "سارا احمدی",
      phone: "۰۹۱۵۴۶۸۹۸۲۱",
      specialistId: "s1",
      specialistName: "سینا کاشی",
      type: "MMPI",
      startsAt: at(0, 13, 0),
      status: "scheduled",
      paymentStatus: "paid",
      amount: 1_200_000,
      createdAt: created,
    },
    {
      id: "as2",
      patientName: "مزدا مفاخری",
      phone: "۰۹۱۵۴۶۸۹۸۲۱",
      specialistId: "s2",
      specialistName: "سید محمد امین مغانلو",
      type: "بالینی",
      startsAt: at(1, 9, 30),
      status: "scheduled",
      paymentStatus: "unpaid",
      amount: 1_400_000,
      createdAt: created,
    },
    {
      id: "as3",
      patientName: "زامیاد حسن زاده",
      phone: "۰۹۱۲۳۴۵۶۷۸۹",
      specialistId: "s3",
      specialistName: "ایمان صفا",
      type: "MBTI",
      startsAt: at(-2, 11, 0),
      status: "done",
      paymentStatus: "partial",
      amount: 850_000,
      createdAt: created,
    },
    {
      id: "as4",
      patientName: "احسان محمدپور",
      phone: "۰۹۱۵۴۶۸۹۸۲۱",
      specialistId: "s4",
      specialistName: "دکتر محمد علی نصر اصفهانی",
      type: "هوش",
      startsAt: at(-4, 16, 0),
      status: "canceled",
      paymentStatus: "unpaid",
      amount: 1_000_000,
      createdAt: created,
    },
    {
      id: "as5",
      patientName: "مینا سعادت پیشه",
      phone: "۰۹۱۲۳۴۵۶۷۸۹",
      specialistId: "s1",
      specialistName: "سینا کاشی",
      type: "بالینی",
      startsAt: at(2, 10, 0),
      status: "scheduled",
      paymentStatus: "unpaid",
      amount: 1_200_000,
      createdAt: created,
    },
    {
      id: "as6",
      patientName: "رضا علیپور",
      phone: "۰۹۱۵۴۶۸۹۸۲۱",
      specialistId: "s3",
      specialistName: "ایمان صفا",
      type: "MMPI",
      startsAt: at(-6, 12, 30),
      status: "done",
      paymentStatus: "paid",
      amount: 1_200_000,
      createdAt: created,
    },
  ] satisfies Assessment[],

  plans: [
    {
      id: "pl1",
      title: "برنامه درمان اضطراب فراگیر",
      patientId: "p1",
      patientName: "سارا احمدی",
      specialistId: "s1",
      specialistName: "سینا کاشی",
      status: "active",
      sessionsCount: 12,
      completedSessions: 2,
      startsAt: fromJalaliISO(1405, 6, 21),
      notes: "تمرین‌های تنفسی و ثبت روزانه افکار ادامه پیدا می‌کند.",
      createdAt: created,
    },
    {
      id: "pl2",
      title: "برنامه پیشرفتی MSE",
      patientId: "p4",
      patientName: "مزدا مفاخری",
      specialistId: "s2",
      specialistName: "سید محمد امین مغانلو",
      status: "active",
      sessionsCount: 12,
      completedSessions: 8,
      startsAt: fromJalaliISO(1405, 5, 12),
      notes: "پاسخ خوب به دارودرمانی؛ پیگیری ماهانه.",
      createdAt: created,
    },
    {
      id: "pl3",
      title: "مورد خاص CBT",
      patientId: "p3",
      patientName: "زامیاد حسن زاده",
      specialistId: "s3",
      specialistName: "ایمان صفا",
      status: "active",
      sessionsCount: 8,
      completedSessions: 1,
      startsAt: fromJalaliISO(1405, 6, 10),
      notes: "تمرکز جلسات بر مهارت‌های ارتباطی.",
      createdAt: created,
    },
    {
      id: "pl4",
      title: "درمان سندرم فرسودگی شغلی",
      patientId: "p2",
      patientName: "احسان محمدپور",
      specialistId: "s4",
      specialistName: "دکتر محمد علی نصر اصفهانی",
      status: "completed",
      sessionsCount: 5,
      completedSessions: 5,
      startsAt: fromJalaliISO(1405, 2, 20),
      notes: "برنامه با موفقیت تکمیل شد.",
      createdAt: created,
    },
    {
      id: "pl5",
      title: "مورد خاص ADHD کودکان",
      patientId: "p5",
      patientName: "مینا سعادت پیشه",
      specialistId: "s1",
      specialistName: "سینا کاشی",
      status: "paused",
      sessionsCount: 7,
      completedSessions: 4,
      startsAt: fromJalaliISO(1405, 3, 15),
      notes: "به‌دلیل سفر مراجع موقتاً متوقف شد.",
      createdAt: created,
    },
    {
      id: "pl6",
      title: "افسردگی حاد نوجوان",
      patientId: "p7",
      patientName: "خاطره زیبایی",
      specialistId: "s5",
      specialistName: "دکتر محمدی",
      status: "active",
      sessionsCount: 10,
      completedSessions: 6,
      startsAt: fromJalaliISO(1405, 4, 2),
      notes: "همکاری خانواده در جلسات.",
      createdAt: created,
    },
    {
      id: "pl7",
      title: "بي خوابی مزمن بزرگسالان",
      patientId: "p8",
      patientName: "علی مومنی",
      specialistId: "s2",
      specialistName: "سید محمد امین مغانلو",
      status: "active",
      sessionsCount: 6,
      completedSessions: 2,
      startsAt: fromJalaliISO(1405, 7, 1),
      notes: "بهداشت خواب در حال آموزش است.",
      createdAt: created,
    },
    {
      id: "pl8",
      title: "CBT & ICP",
      patientId: "p9",
      patientName: "الهام حسینی",
      specialistId: "s1",
      specialistName: "سینا کاشی",
      status: "canceled",
      sessionsCount: 3,
      completedSessions: 0,
      startsAt: fromJalaliISO(1405, 8, 1),
      notes: "مراجع انصراف داد.",
      createdAt: created,
    },
  ] satisfies TreatmentPlan[],

  invoices: [
    {
      id: "inv1",
      number: "۲۰۴۱",
      patientId: "p1",
      patientName: "سارا احمدی",
      issuedAt: at(-30, 10),
      dueDate: at(-15, 10),
      sessions: 3,
      items: [],
      subtotal: 2_700_000,
      discountType: "fixed",
      discountValue: 0,
      discount: 0,
      total: 2_700_000,
      paid: 0,
      status: "unpaid",
      notes: "فاکتور جلسات مشاوره فردی و خانواده.",
      createdBy: "دکتر علی محرابی",
      createdAt: created,
    },
    {
      id: "inv2",
      number: "۲۰۴۲",
      patientId: "p1",
      patientName: "سارا احمدی",
      issuedAt: at(-24, 11),
      dueDate: at(-9, 11),
      sessions: 2,
      items: [],
      subtotal: 1_200_000,
      discountType: "fixed",
      discountValue: 0,
      discount: 0,
      total: 1_200_000,
      paid: 0,
      status: "unpaid",
      notes: "",
      createdBy: "دکتر علی محرابی",
      createdAt: created,
    },
    {
      id: "inv3",
      number: "۲۰۴۳",
      patientId: "p2",
      patientName: "احسان محمدپور",
      issuedAt: at(-18, 9),
      dueDate: at(-3, 9),
      sessions: 1,
      items: [],
      subtotal: 1_500_000,
      discountType: "fixed",
      discountValue: 0,
      discount: 0,
      total: 1_500_000,
      paid: 0,
      status: "unpaid",
      notes: "",
      createdBy: "دکتر علی محرابی",
      createdAt: created,
    },
    {
      id: "inv4",
      number: "۲۰۴۴",
      patientId: "p4",
      patientName: "مزدا مفاخری",
      issuedAt: at(-10, 14),
      dueDate: at(5, 14),
      sessions: 2,
      items: [],
      subtotal: 3_000_000,
      discountType: "fixed",
      discountValue: 0,
      discount: 0,
      total: 3_000_000,
      paid: 0,
      status: "unpaid",
      notes: "",
      createdBy: "دکتر علی محرابی",
      createdAt: created,
    },
    {
      id: "inv5",
      number: "۲۰۴۵",
      patientId: "p3",
      patientName: "زامیاد حسن زاده",
      issuedAt: at(-4, 16),
      dueDate: at(11, 16),
      sessions: 3,
      items: [],
      subtotal: 3_900_000,
      discountType: "fixed",
      discountValue: 0,
      discount: 0,
      total: 3_900_000,
      paid: 0,
      status: "unpaid",
      notes: "",
      createdBy: "دکتر علی محرابی",
      createdAt: created,
    },
    {
      id: "inv6",
      number: "۲۰۴۶",
      patientId: "p6",
      patientName: "رضا علیپور",
      issuedAt: at(-2, 12),
      dueDate: at(13, 12),
      sessions: 1,
      items: [],
      subtotal: 900_000,
      discountType: "fixed",
      discountValue: 0,
      discount: 0,
      total: 900_000,
      paid: 0,
      status: "unpaid",
      notes: "",
      createdBy: "دکتر علی محرابی",
      createdAt: created,
    },
  ] satisfies Invoice[],

  transactions: [
    {
      id: "t1",
      number: "۱۰۰۱",
      patientId: "p1",
      patientName: "سارا احمدی",
      counterpartyName: "سارا احمدی",
      occurredAt: at(-8, 9, 15),
      title: "دریافت نقدی جلسه مشاوره",
      amount: 900_000,
      method: "cash",
      invoiceNumber: "۲۰۴۱",
      direction: "in",
      createdBy: "زهرا رضایی",
      notes: "",
      allocations: [],
      createdAt: created,
    },
    {
      id: "t2",
      number: "۱۰۰۲",
      patientId: "p1",
      patientName: "سارا احمدی",
      counterpartyName: "سارا احمدی",
      occurredAt: at(-6, 10, 40),
      title: "پرداخت بخشی از ارزیابی",
      amount: 600_000,
      method: "pos",
      invoiceNumber: "۲۰۴۲",
      direction: "in",
      createdBy: "زهرا رضایی",
      notes: "",
      allocations: [],
      createdAt: created,
    },
    {
      id: "t3",
      number: "۱۰۰۳",
      patientId: "p2",
      patientName: "احسان محمدپور",
      counterpartyName: "احسان محمدپور",
      occurredAt: at(-5, 12, 5),
      title: "پرداخت آنلاین ویزیت",
      amount: 1_500_000,
      method: "online",
      invoiceNumber: "۲۰۴۳",
      direction: "in",
      createdBy: "زهرا رضایی",
      notes: "",
      allocations: [],
      createdAt: created,
    },
    {
      id: "t4",
      number: "۱۰۰۴",
      patientId: null,
      patientName: null,
      counterpartyName: "فروشگاه تجهیزات پزشکی",
      occurredAt: at(-4, 15, 0),
      title: "خرید تجهیزات اتاق درمان",
      amount: 1_500_000,
      method: "cash",
      invoiceNumber: null,
      direction: "out",
      createdBy: "امیر کریمی",
      notes: "",
      allocations: [],
      createdAt: created,
    },
    {
      id: "t5",
      number: "۱۰۰۵",
      patientId: "p4",
      patientName: "مزدا مفاخری",
      counterpartyName: "مزدا مفاخری",
      occurredAt: at(-3, 11, 20),
      title: "پرداخت کارت‌خوان ارزیابی MMPI",
      amount: 1_500_000,
      method: "pos",
      invoiceNumber: "۲۰۴۴",
      direction: "in",
      createdBy: "زهرا رضایی",
      notes: "",
      allocations: [],
      createdAt: created,
    },
    {
      id: "t6",
      number: "۱۰۰۶",
      patientId: null,
      patientName: null,
      counterpartyName: "پرسنل کلینیک",
      occurredAt: at(-2, 18, 0),
      title: "پرداخت حقوق پرسنل",
      amount: 12_000_000,
      method: "online",
      invoiceNumber: null,
      direction: "out",
      createdBy: "امیر کریمی",
      notes: "",
      allocations: [],
      createdAt: created,
    },
    {
      id: "t7",
      number: "۱۰۰۷",
      patientId: "p3",
      patientName: "زامیاد حسن زاده",
      counterpartyName: "زامیاد حسن زاده",
      occurredAt: at(-1, 9, 45),
      title: "پرداخت کارت‌خوان جلسه زوج درمانی",
      amount: 1_500_000,
      method: "pos",
      invoiceNumber: "۲۰۴۵",
      direction: "in",
      createdBy: "زهرا رضایی",
      notes: "",
      allocations: [],
      createdAt: created,
    },
    {
      id: "t8",
      number: "۱۰۰۸",
      patientId: "p6",
      patientName: "رضا علیپور",
      counterpartyName: "رضا علیپور",
      occurredAt: at(0, 10, 5),
      title: "پرداخت آنلاین جلسه",
      amount: 900_000,
      method: "online",
      invoiceNumber: "۲۰۴۶",
      direction: "in",
      createdBy: "زهرا رضایی",
      notes: "",
      allocations: [],
      createdAt: created,
    },
    {
      id: "t9",
      number: "۱۰۰۹",
      patientId: null,
      patientName: null,
      specialistId: "s1",
      specialistName: "سینا کاشی",
      counterpartyName: "سینا کاشی",
      occurredAt: at(-7, 16, 0),
      title: "پرداخت علی‌الحساب تسویه متخصص",
      amount: 3_000_000,
      method: "transfer",
      invoiceNumber: null,
      direction: "out",
      createdBy: "امیر کریمی",
      notes: "",
      allocations: [],
      createdAt: created,
    },
    {
      id: "t10",
      number: "۱۰۱۰",
      patientId: null,
      patientName: null,
      specialistId: "s2",
      specialistName: "سید محمد امین مغانلو",
      counterpartyName: "سید محمد امین مغانلو",
      occurredAt: at(-3, 13, 30),
      title: "پرداخت بخشی از تسویه متخصص",
      amount: 2_500_000,
      method: "card",
      invoiceNumber: null,
      direction: "out",
      createdBy: "امیر کریمی",
      notes: "",
      allocations: [],
      createdAt: created,
    },
    {
      id: "t11",
      number: "۱۰۱۱",
      patientId: "p1",
      patientName: "سارا احمدی",
      counterpartyName: "سارا احمدی",
      occurredAt: at(-1, 14, 15),
      title: "پیش‌پرداخت جلسات",
      amount: 1_000_000,
      method: "transfer",
      invoiceNumber: null,
      direction: "in",
      createdBy: "زهرا رضایی",
      notes: "مبلغ بدون تخصیص برای فاکتورهای بعدی.",
      allocations: [],
      createdAt: created,
    },
    {
      id: "t12",
      number: "۱۰۱۲",
      patientId: null,
      patientName: null,
      specialistId: "s1",
      specialistName: "سینا کاشی",
      counterpartyName: "سینا کاشی",
      occurredAt: at(-1, 15, 0),
      title: "پیش‌پرداخت تسویه متخصص",
      amount: 2_000_000,
      method: "transfer",
      invoiceNumber: null,
      direction: "out",
      createdBy: "امیر کریمی",
      notes: "مبلغ بدون تخصیص برای تسویه‌های بعدی.",
      allocations: [],
      createdAt: created,
    },
  ] satisfies Transaction[],

  settlements: [],
  financialAudits: [],

  contactGroups: [
    {
      id: "cg1",
      name: "همه مراجعان",
      patientIds: ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8", "p9"],
      system: true,
      createdAt: created,
    },
    {
      id: "cg2",
      name: "مراجعان دارای نوبت",
      patientIds: ["p1", "p2", "p3", "p4", "p5", "p6", "p9"],
      system: true,
      createdAt: created,
    },
    {
      id: "cg3",
      name: "مراجعان بدهکار",
      patientIds: ["p1", "p3", "p4", "p6"],
      system: true,
      createdAt: created,
    },
    {
      id: "cg4",
      name: "مراجعان ویژه",
      patientIds: ["p1", "p4"],
      system: false,
      createdAt: created,
    },
  ] satisfies ContactGroup[],

  smsMessages: [
    {
      id: "sm1",
      recipient: "همه مراجعان",
      text: "یادآوری نوبت فردا ساعت ۱۰ صبح",
      sentAt: at(-2, 19, 0),
      recipientsCount: 128,
      status: "sent",
      createdAt: created,
    },
    {
      id: "sm2",
      recipient: "مراجعان فعال",
      text: "تغییر ساعت کاری کلینیک در تعطیلات",
      sentAt: at(-5, 12, 30),
      recipientsCount: 84,
      status: "sent",
      createdAt: created,
    },
    {
      id: "sm3",
      recipient: "سارا احمدی",
      text: "فاکتور شما صادر شد",
      sentAt: at(-7, 10, 0),
      recipientsCount: 1,
      status: "queued",
      createdAt: created,
    },
  ] satisfies SmsMessage[],

  smsAutomations: [
    {
      id: "au1",
      title: "یادآوری نوبت فردا",
      text: "سلام [نام مخاطب]، نوبت شما فردا ساعت [ساعت نوبت] در کلینیک آرامیس برگزار می‌شود. لطفاً ۱۰ دقیقه پیش از موعد حاضر باشید.",
      category: "appointment",
      audience: "مراجعان دارای نوبت",
      scheduleLabel: "۲۴ ساعت پیش از نوبت",
      recurrence: null,
      enabled: true,
      system: true,
      createdAt: created,
    },
    {
      id: "au2",
      title: "پیگیری پس از جلسه",
      text: "سلام [نام مخاطب]، امیدواریم جلسه امروز برایتان مفید بوده باشد. برای هماهنگی جلسه بعد با ما در تماس باشید.",
      category: "session",
      audience: "مراجعان دارای نوبت",
      scheduleLabel: "۲ روز پس از جلسه",
      recurrence: null,
      enabled: true,
      system: true,
      createdAt: created,
    },
    {
      id: "au3",
      title: "پیگیری تسویه ماهانه",
      text: "سلام [نام مخاطب]، مبلغ مانده فاکتور شما سررسید شده است. لطفاً نسبت به تسویه اقدام فرمایید.",
      category: "financial",
      audience: "مراجعان بدهکار",
      scheduleLabel: "روز ۱ هر ماه ساعت ۱۰:۰۰",
      recurrence: { unit: "monthly", monthDay: 1, time: "10:00" },
      enabled: false,
      system: true,
      createdAt: created,
    },
    {
      id: "au4",
      title: "تبریک تولد",
      text: "سلام [نام مخاطب]، تولدتان مبارک! تیم کلینیک آرامیس بهترین‌ها را برایتان آرزو می‌کند.",
      category: "promotional",
      audience: "همه مراجعان",
      scheduleLabel: "روز تولد مراجع",
      recurrence: null,
      enabled: true,
      system: true,
      createdAt: created,
    },
    {
      id: "au5",
      title: "پیگیری پس از ارزیابی",
      text: "سلام [نام مخاطب]، نتیجه ارزیابی شما آماده است. برای دریافت گزارش با پذیرش کلینیک هماهنگ کنید.",
      category: "session",
      audience: "مراجعان ویژه",
      scheduleLabel: "هر شنبه ساعت ۱۱:۳۰",
      recurrence: { unit: "weekly", weekday: 0, time: "11:30" },
      enabled: true,
      system: false,
      createdAt: created,
    },
  ] satisfies SmsAutomation[],

  notifications: [
    {
      id: "n1",
      title: "نوبت جدید توسط سارا احمدی ثبت شد",
      description: "نوبت فردا ساعت ۹:۰۰ با سینا کاشی",
      readAt: null,
      href: "/appointments",
      createdAt: at(0, 8, 10),
    },
    {
      id: "n2",
      title: "فاکتور ۲۰۴۵ پرداخت شد",
      description: "۱٬۵۰۰٬۰۰۰ تومان به روش کارتخوان",
      readAt: null,
      href: "/financial-docs",
      createdAt: at(0, 9, 5),
    },
    {
      id: "n3",
      title: "ارزیابی مزدا مفاخری انجام شد",
      description: "نتیجه ارزیابی آماده بازبینی است",
      readAt: at(0, 9, 30),
      href: "/assessments",
      createdAt: at(-1, 17, 0),
    },
    {
      id: "n4",
      title: "۳ نوبت لغو شده در امروز",
      description: "بررسی و هماهنگی مجدد با مراجعان",
      readAt: at(-1, 11, 0),
      href: "/appointments",
      createdAt: at(-1, 10, 0),
    },
  ] satisfies Notification[],
};

export type MockDb = typeof db;

/* ------------------------------------------------------------------ */
/* Demo financial history                                              */
/* ------------------------------------------------------------------ */

const DEMO_ACTOR = "سیستم نمایشی";

function audit(
  documentType: "invoice" | "settlement" | "transaction",
  documentId: string,
  documentNumber: string,
  action: "created" | "updated" | "payment_allocated" | "approved" | "cancelled",
  description: string,
  actor = DEMO_ACTOR,
) {
  db.financialAudits.push({
    id: `fa${db.financialAudits.length + 1}`,
    documentType,
    documentId,
    documentNumber,
    action,
    description,
    actor,
    createdAt: created,
  });
}

/**
 * Attaches historical completed sessions to seeded invoices. In a real backend
 * these rows come from the appointments table; the demo builds them once so the
 * invoice detail and session selector have real appointment IDs.
 */
function seedInvoiceSessions() {
  const serviceCycle = ["جلسه مشاوره فردی", "جلسه خانواده", "ارزیابی روان‌شناختی"];
  const specialist = db.specialists[0];
  const room = db.rooms[0];

  for (const invoice of db.invoices) {
    const count = Math.max(1, invoice.sessions);
    const perSession = Math.floor(invoice.total / count);
    let allocatedTotal = 0;

    for (let index = 0; index < count; index += 1) {
      const isLast = index === count - 1;
      const amount = isLast ? invoice.total - allocatedTotal : perSession;
      allocatedTotal += amount;
      const serviceTitle =
        count === 1 ? serviceCycle[0] : serviceCycle[index % serviceCycle.length];
      const appointmentId = `ap-${invoice.id}-${index + 1}`;
      const startsAt = toISO(atTime(addDays(parseISO(invoice.issuedAt), -(index * 3 + 2)), 10, 0));
      const plan = db.plans.find((item) => item.patientId === invoice.patientId);

      db.appointments.push({
        id: appointmentId,
        patientId: invoice.patientId,
        patientName: invoice.patientName,
        specialistId: specialist.id,
        specialistName: specialist.name,
        serviceTitle,
        startsAt,
        durationMin: 50,
        roomId: room.id,
        roomName: room.name,
        status: "done",
        paymentStatus:
          invoice.paid >= invoice.total ? "paid" : invoice.paid > 0 ? "partial" : "unpaid",
        amount,
        planId: plan?.id ?? null,
        invoiceId: invoice.id,
        invoiceNumber: invoice.number,
        createdAt: created,
      });

      invoice.items.push({
        appointmentId,
        serviceTitle,
        specialistId: specialist.id,
        specialistName: specialist.name,
        startsAt,
        amount,
      });
    }

    invoice.subtotal = invoice.total;
    invoice.discountType = "fixed";
    invoice.discountValue = 0;
    invoice.discount = 0;
    audit("invoice", invoice.id, invoice.number, "created", "فاکتور نمایشی ایجاد شد.");
  }
}

/** 50 completed, uninvoiced sessions for p1 across three service types. */
function seedInvoiceableSessions() {
  const specialist = db.specialists[0];
  const room = db.rooms[0];
  const plan = db.plans.find((item) => item.patientId === "p1");
  const specs = [
    { service: "جلسه مشاوره فردی", count: 20, amount: 800_000 },
    { service: "جلسه خانواده", count: 15, amount: 1_200_000 },
    { service: "ارزیابی روان‌شناختی", count: 15, amount: 800_000 },
  ];

  let index = 0;
  for (const spec of specs) {
    for (let i = 0; i < spec.count; i += 1) {
      const startsAt = at(-120 + index * 2, 9 + (index % 8), 0);
      db.appointments.push({
        id: `ap-fin-${index + 1}`,
        patientId: "p1",
        patientName: "سارا احمدی",
        specialistId: specialist.id,
        specialistName: specialist.name,
        serviceTitle: spec.service,
        startsAt,
        durationMin: 50,
        roomId: room.id,
        roomName: room.name,
        status: "done",
        paymentStatus: "unpaid",
        amount: spec.amount,
        planId: plan?.id ?? null,
        createdAt: created,
      });
      index += 1;
    }
  }
}

function seedSettlements() {
  const specs: {
    id: string;
    number: string;
    specialistId: string;
    status: "approved" | "pending";
    paid: number;
    services: { title: string; count: number; amount: number }[];
  }[] = [
    {
      id: "set1",
      number: "ST-۱۰۰۱",
      specialistId: "s1",
      status: "approved",
      paid: 1_000_000,
      services: [
        { title: "جلسه مشاوره فردی", count: 4, amount: 900_000 },
        { title: "جلسه خانواده", count: 3, amount: 1_200_000 },
      ],
    },
    {
      id: "set2",
      number: "ST-۱۰۰۲",
      specialistId: "s2",
      status: "approved",
      paid: 1_000_000,
      services: [
        { title: "ویزیت روان‌پزشکی", count: 3, amount: 1_000_000 },
        { title: "ارزیابی روان‌شناختی", count: 2, amount: 1_400_000 },
      ],
    },
    {
      id: "set3",
      number: "ST-۱۰۰۳",
      specialistId: "s1",
      status: "pending",
      paid: 0,
      services: [{ title: "جلسه مشاوره فردی", count: 3, amount: 900_000 }],
    },
  ];

  const patients = db.patients;
  let sessionIndex = 0;

  for (const spec of specs) {
    const specialist = db.specialists.find((item) => item.id === spec.specialistId);
    if (!specialist) continue;
    const commissionPct = 100 - specialist.clinicSharePct;
    const lines: SettlementLine[] = [];

    for (const service of spec.services) {
      for (let i = 0; i < service.count; i += 1) {
        const patient = patients[sessionIndex % patients.length];
        const appointmentId = `ap-${spec.id}-${lines.length + 1}`;
        const startsAt = at(-70 + sessionIndex * 2, 11, 0);
        db.appointments.push({
          id: appointmentId,
          patientId: patient.id,
          patientName: patient.name,
          specialistId: specialist.id,
          specialistName: specialist.name,
          serviceTitle: service.title,
          startsAt,
          durationMin: 50,
          roomId: "r1",
          roomName: "اتاق یک",
          status: "done",
          paymentStatus: "paid",
          amount: service.amount,
          planId: null,
          settlementId: spec.id,
          settlementNumber: spec.number,
          createdAt: created,
        });
        lines.push({
          appointmentId,
          patientId: patient.id,
          patientName: patient.name,
          serviceTitle: service.title,
          startsAt,
          serviceAmount: service.amount,
          commissionPct,
          share: specialistShare(service.amount, commissionPct),
        });
        sessionIndex += 1;
      }
    }

    const totalRevenue = sumMoney(lines.map((line) => line.serviceAmount));
    const totalEntitlement = sumMoney(lines.map((line) => line.share));
    const settlement: Settlement = {
      id: spec.id,
      number: spec.number,
      specialistId: specialist.id,
      specialistName: specialist.name,
      periodStart: at(-75, 0, 0),
      periodEnd: at(-2, 23, 59),
      lines,
      totalRevenue,
      totalEntitlement,
      paid: spec.paid,
      status: settlementStatusOf(spec.status, totalEntitlement, spec.paid),
      notes: "تسویه نمایشی برای بررسی سهم متخصص.",
      createdBy: "امیر کریمی",
      approvedAt: spec.status === "approved" ? at(-10, 12, 0) : null,
      createdAt: created,
    };
    db.settlements.push(settlement);
    audit("settlement", settlement.id, settlement.number, "created", "تسویه متخصص ایجاد شد.");
    if (spec.status === "approved") {
      audit("settlement", settlement.id, settlement.number, "approved", "تسویه تأیید شد.");
    }
  }
}

function seedAllocations() {
  const invoiceByNumber = new Map(db.invoices.map((invoice) => [invoice.number, invoice]));

  for (const transaction of db.transactions) {
    if (transaction.direction !== "in" || !transaction.invoiceNumber) continue;
    const invoice = invoiceByNumber.get(transaction.invoiceNumber);
    if (!invoice) continue;
    const remaining = Math.max(0, invoice.total - invoice.paid);
    const amount = Math.min(remaining, transaction.amount);
    if (amount <= 0) continue;
    transaction.allocations.push({
      id: `al-${transaction.id}-${invoice.id}`,
      documentType: "invoice",
      documentId: invoice.id,
      documentNumber: invoice.number,
      amount,
    });
    invoice.paid += amount;
    audit(
      "transaction",
      transaction.id,
      transaction.number,
      "payment_allocated",
      `مبلغ ${amount.toLocaleString("en-US")} تومان به فاکتور ${invoice.number} تخصیص یافت.`,
      transaction.createdBy,
    );
    audit(
      "invoice",
      invoice.id,
      invoice.number,
      "payment_allocated",
      `مبلغ ${amount.toLocaleString("en-US")} تومان از تراکنش ${transaction.number} تخصیص یافت.`,
      transaction.createdBy,
    );
  }

  for (const invoice of db.invoices) {
    invoice.status = invoiceStatusOf(invoice.total, invoice.paid);
  }

  const settlementBySpecialist = new Map(
    db.settlements.map((settlement) => [settlement.specialistId, settlement]),
  );
  for (const transaction of db.transactions) {
    if (transaction.direction !== "out" || !transaction.specialistId) continue;
    if (!["t9", "t10"].includes(transaction.id)) continue;
    const settlement =
      db.settlements.find(
        (entry) =>
          entry.specialistId === transaction.specialistId &&
          entry.status !== "pending" &&
          entry.status !== "cancelled" &&
          entry.paid < entry.totalEntitlement,
      ) ?? settlementBySpecialist.get(transaction.specialistId);
    if (!settlement) continue;
    const remaining = Math.max(0, settlement.totalEntitlement - settlement.paid);
    const amount = Math.min(remaining, transaction.amount);
    if (amount <= 0) continue;
    transaction.allocations.push({
      id: `al-${transaction.id}-${settlement.id}`,
      documentType: "settlement",
      documentId: settlement.id,
      documentNumber: settlement.number,
      amount,
    });
    settlement.paid += amount;
    audit(
      "transaction",
      transaction.id,
      transaction.number,
      "payment_allocated",
      `مبلغ ${amount.toLocaleString("en-US")} تومان به تسویه ${settlement.number} تخصیص یافت.`,
      transaction.createdBy,
    );
    audit(
      "settlement",
      settlement.id,
      settlement.number,
      "payment_allocated",
      `مبلغ ${amount.toLocaleString("en-US")} تومان از تراکنش ${transaction.number} تخصیص یافت.`,
      transaction.createdBy,
    );
  }

  for (const settlement of db.settlements) {
    settlement.status = settlementStatusOf(
      settlement.status,
      settlement.totalEntitlement,
      settlement.paid,
    );
  }
}

seedInvoiceSessions();
seedInvoiceableSessions();
seedSettlements();
seedAllocations();

/* ------------------------------------------------------------------ */
/* Derived projections                                                 */
/* ------------------------------------------------------------------ */

const trendLabels = JALALI_MONTHS;

export function buildDashboardSummary(): DashboardSummary {
  const todaysAppointments = db.appointments
    .filter((a) => isSameDay(a.startsAt, new Date()))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const todaysRevenue = db.transactions
    .filter((t) => t.direction === "in" && isSameDay(t.occurredAt, new Date()))
    .reduce((sum, t) => sum + t.amount, 0);
  const outstanding = db.invoices.reduce((sum, i) => sum + (i.total - i.paid), 0);
  const outstandingCount = db.invoices.filter((i) => i.total > i.paid).length;

  return {
    generatedAt: toISO(new Date()),
    kpis: [
      {
        id: "patients-today",
        label: "مراجعان امروز",
        value: 128,
        format: "number",
        deltaPct: 9.4,
        note: "نسبت به دیروز",
        tone: "brand",
        icon: "users",
        sparkline: [22, 28, 24, 34, 30, 42, 38, 46, 52, 49, 58, 64],
      },
      {
        id: "canceled-today",
        label: "نوبت‌های لغو شده امروز",
        value: todaysAppointments.filter((a) => a.status === "canceled").length || 3,
        format: "number",
        deltaPct: -2.1,
        note: "۱٪ از نوبت‌های امروز",
        tone: "warning",
        icon: "calendar",
        sparkline: [6, 8, 5, 7, 4, 6, 5, 3, 5, 4, 3, 3],
      },
      {
        id: "payments-today",
        label: "پرداخت‌های امروز",
        value: todaysRevenue || 18_400_000,
        format: "money-compact",
        deltaPct: 21.8,
        note: "نسبت به دیروز",
        tone: "success",
        icon: "wallet",
        sparkline: [8, 12, 10, 16, 13, 18, 15, 21, 19, 24, 22, 28],
      },
      {
        id: "outstanding",
        label: "مطالبات معوق",
        value: outstanding || 24_800_000,
        format: "money-compact",
        deltaPct: -4.3,
        note: `${outstandingCount || 7} فاکتور پرداخت نشده`,
        tone: "violet",
        icon: "file",
        sparkline: [32, 30, 31, 28, 29, 27, 26, 27, 25, 24, 25, 23],
      },
    ],
    appointmentTrend: {
      labels: trendLabels,
      current: {
        id: "current",
        label: "همین سال",
        color: "var(--chart-1)",
        data: [69, 51, 62, 44, 58, 47, 71, 63, 82, 76, 88, 81],
      },
      previous: {
        id: "previous",
        label: "سال گذشته",
        color: "var(--chart-2)",
        data: [42, 50, 35, 48, 40, 33, 53, 46, 64, 70, 62, 58],
      },
    },
    revenueTrend: {
      labels: trendLabels,
      current: {
        id: "current",
        label: "همین سال",
        data: [350, 290, 320, 260, 300, 240, 330, 310, 420, 400, 460, 430],
      },
      previous: {
        id: "previous",
        label: "سال گذشته",
        data: [300, 340, 280, 320, 250, 230, 320, 290, 380, 360, 390, 370],
      },
    },
    appointmentStatus: {
      total: todaysAppointments.length || 120,
      centerLabel: "درصد انجام شده",
      segments: [
        { id: "done", label: "انجام شده", value: 83, color: "var(--chart-1)" },
        { id: "pending", label: "در انتظار", value: 17, color: "var(--chart-muted)" },
      ],
    },
    paymentStatus: {
      total: 1750,
      centerLabel: "مجموع",
      segments: [
        { id: "paid", label: "پرداخت شده", value: 780, color: "var(--chart-1)" },
        { id: "overdue", label: "معوقات", value: 180, color: "var(--chart-4)" },
        { id: "pending", label: "در انتظار پرداخت", value: 260, color: "var(--chart-3)" },
        { id: "canceled", label: "لغو شده", value: 74, color: "var(--chart-muted)" },
      ],
    },
    specialistPerformance: {
      names: [
        "علی سیا",
        "زهرا مهرپور",
        "مریم موسی زاده",
        "شهناز نیمافر",
        "مینا مومن پیشه",
        "ابوالفضل میرمیرانی",
        "سینا ایمان زاده",
        "دکتر میانه جوی",
        "دکتر حسن زاده",
        "دکتر محمدی",
      ],
      current: {
        id: "current",
        label: "همین ماه",
        color: "var(--chart-1)",
        data: [10, 11, 15, 45, 30, 36, 57, 93, 91, 79],
      },
      previous: {
        id: "previous",
        label: "ماه گذشته",
        color: "var(--chart-2)",
        data: [11, 13, 19, 15, 45, 60, 62, 38, 67, 88],
      },
    },
    newPatientRate: {
      total: 100,
      centerLabel: "مراجعان بازگشتی",
      segments: [
        { id: "returning", label: "مراجعان بازگشتی", value: 66, color: "var(--chart-1)" },
        { id: "new", label: "مراجعان جدید", value: 34, color: "var(--chart-muted)" },
      ],
    },
    todayAppointments: todaysAppointments,
    recentPatients: db.patients.slice(0, 5),
  };
}

export function buildFinancialReport(): FinancialReport {
  const incoming = sumMoney(
    db.transactions.filter((item) => item.direction === "in").map((item) => item.amount),
  );
  const outgoing = sumMoney(
    db.transactions.filter((item) => item.direction === "out").map((item) => item.amount),
  );
  const receivables = sumMoney(
    db.invoices
      .filter((invoice) => invoice.status !== "cancelled")
      .map((invoice) => Math.max(0, invoice.total - invoice.paid)),
  );
  const payables = sumMoney(
    db.settlements
      .filter((settlement) => settlement.status !== "cancelled")
      .map((settlement) => Math.max(0, settlement.totalEntitlement - settlement.paid)),
  );

  return {
    kpis: [
      {
        id: "income",
        label: "درآمد ثبت‌شده",
        value: incoming,
        format: "money-compact",
        deltaPct: 12,
        note: "جمع تراکنش‌های ورودی",
        tone: "success",
        icon: "wallet",
        sparkline: [12, 15, 14, 18, 20, 19, 23, 26, 24, 27, 29, 31],
      },
      {
        id: "expenses",
        label: "هزینه‌ها",
        value: outgoing,
        format: "money-compact",
        deltaPct: 5.2,
        note: `${formatReportCount(db.transactions.filter((item) => item.direction === "out").length)} سند`,
        tone: "danger",
        icon: "file",
        sparkline: [18, 16, 17, 15, 16, 14, 15, 14, 13, 14, 13, 12],
      },
      {
        id: "receivable",
        label: "مطالبات از مراجعان",
        value: receivables,
        format: "money-compact",
        deltaPct: -4.3,
        note: `${formatReportCount(db.invoices.filter((invoice) => invoice.status !== "cancelled" && invoice.total > invoice.paid).length)} فاکتور باز`,
        tone: "warning",
        icon: "receipt",
        sparkline: [30, 29, 30, 28, 27, 28, 26, 27, 25, 24, 25, 24],
      },
      {
        id: "payable",
        label: "بدهی به متخصصان",
        value: payables,
        format: "money-compact",
        deltaPct: 3.1,
        note: `${formatReportCount(db.settlements.filter((item) => item.status !== "cancelled" && item.totalEntitlement > item.paid).length)} تسویه باز`,
        tone: "violet",
        icon: "steth",
        sparkline: [12, 14, 13, 15, 17, 16, 18, 19, 20, 21, 22, 24],
      },
    ],
    monthlyRevenue: {
      labels: trendLabels,
      current: {
        id: "current",
        label: "درآمد",
        data: [96, 112, 104, 128, 136, 121, 148, 152, 171, 164, 184, 178],
      },
      previous: {
        id: "previous",
        label: "سال گذشته",
        data: [82, 90, 88, 96, 108, 101, 118, 124, 132, 128, 140, 138],
      },
    },
    bySpecialist: db.specialists.map((specialist) => {
      const settlements = db.settlements.filter(
        (settlement) =>
          settlement.specialistId === specialist.id && settlement.status !== "cancelled",
      );
      const revenue = sumMoney(settlements.map((settlement) => settlement.totalRevenue));
      const entitlement = sumMoney(settlements.map((settlement) => settlement.totalEntitlement));
      return {
        specialistId: specialist.id,
        name: specialist.name,
        sessions: sumMoney(settlements.map((settlement) => settlement.lines.length)),
        revenue,
        clinicShare: Math.max(0, revenue - entitlement),
      };
    }),
  };
}

const formatReportCount = (value: number) => value.toLocaleString("fa-IR");

export function buildFinancialSummary(
  scope: "patient" | "specialist",
  id: string,
): FinancialSummary {
  if (scope === "patient") {
    const invoices = db.invoices.filter((invoice) => invoice.patientId === id);
    const transactions = db.transactions.filter(
      (transaction) =>
        transaction.patientId === id ||
        (transaction.direction === "in" && transaction.patientId === id),
    );
    const total = sumMoney(invoices.map((invoice) => invoice.total));
    const paid = sumMoney(invoices.map((invoice) => invoice.paid));
    const owed = Math.max(0, total - paid);
    const sessions = sumMoney(invoices.map((invoice) => invoice.items.length));

    return {
      kpis: [
        {
          id: "sessions",
          label: "جلسات صورت‌حساب‌شده",
          value: sessions,
          format: "number",
          deltaPct: null,
          note: "جلسه",
          tone: "brand",
          icon: "calendar",
          sparkline: [],
        },
        {
          id: "total",
          label: "مبلغ کل فاکتورها",
          value: total,
          format: "money-compact",
          deltaPct: null,
          note: `${invoices.length} فاکتور`,
          tone: "violet",
          icon: "file",
          sparkline: [],
        },
        {
          id: "paid",
          label: "جمع پرداختی‌ها",
          value: paid,
          format: "money-compact",
          deltaPct: null,
          note: `${transactions.filter((transaction) => transaction.direction === "in").length} تراکنش ورودی`,
          tone: "success",
          icon: "wallet",
          sparkline: [],
        },
        {
          id: "owed",
          label: "مانده بدهی",
          value: owed,
          format: "money-compact",
          deltaPct: null,
          note: "مانده قابل پرداخت",
          tone: owed > 0 ? "danger" : "success",
          icon: "info",
          sparkline: [],
        },
      ],
      invoices,
      transactions,
    };
  }

  const settlements = db.settlements.filter((settlement) => settlement.specialistId === id);
  const transactions = db.transactions.filter(
    (transaction) => transaction.direction === "out" && transaction.specialistId === id,
  );
  const total = sumMoney(settlements.map((settlement) => settlement.totalEntitlement));
  const paid = sumMoney(settlements.map((settlement) => settlement.paid));
  const owed = Math.max(0, total - paid);
  const sessions = sumMoney(settlements.map((settlement) => settlement.lines.length));

  return {
    kpis: [
      {
        id: "sessions",
        label: "جلسات تسویه‌شده",
        value: sessions,
        format: "number",
        deltaPct: null,
        note: "جلسه",
        tone: "brand",
        icon: "calendar",
        sparkline: [],
      },
      {
        id: "total",
        label: "جمع سهم متخصص",
        value: total,
        format: "money-compact",
        deltaPct: null,
        note: `${settlements.length} تسویه`,
        tone: "violet",
        icon: "file",
        sparkline: [],
      },
      {
        id: "paid",
        label: "جمع پرداختی‌ها",
        value: paid,
        format: "money-compact",
        deltaPct: null,
        note: `${transactions.length} تراکنش خروجی`,
        tone: "success",
        icon: "wallet",
        sparkline: [],
      },
      {
        id: "owed",
        label: "مانده قابل پرداخت",
        value: owed,
        format: "money-compact",
        deltaPct: null,
        note: "بدهی کلینیک به متخصص",
        tone: owed > 0 ? "warning" : "success",
        icon: "info",
        sparkline: [],
      },
    ],
    invoices: [],
    transactions,
    settlements,
  };
}
