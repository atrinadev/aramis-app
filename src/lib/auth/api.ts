import {
  AUTH_ROLES,
  CLINICS,
  ROLE_PROFILES,
  type AuthUser,
  type LoginMode,
  type Role,
  type Session,
} from "./types";

/**
 * Auth boundary. The mock accepts any credentials; when the backend is ready,
 * replace the bodies with `apiClient.request(...)` calls and nothing else moves.
 */
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const authApi = {
  async signIn(input: { phone: string; secret: string; mode: LoginMode }): Promise<AuthUser> {
    await wait(320);
    if (!input.phone.trim()) throw new Error("شماره موبایل را وارد کنید.");
    if (!input.secret.trim()) throw new Error("رمز عبور یا کد یکبارمصرف را وارد کنید.");
    return { id: "u1", name: "کاربر آرامیس", phone: input.phone.trim() };
  },

  async createSession(user: AuthUser, clinicId: string, role: Role): Promise<Session> {
    await wait(180);
    const clinic = CLINICS.find((c) => c.id === clinicId) ?? CLINICS[0];
    if (!AUTH_ROLES.some((r) => r.value === role)) throw new Error("نقش انتخاب‌شده معتبر نیست.");
    const profile = ROLE_PROFILES[role];
    return {
      user: { id: user.id, name: profile.name, phone: profile.phone },
      clinic,
      role,
      specialistId: profile.specialistId,
      patientId: profile.patientId,
    };
  },

  profileForRole(role: Role) {
    return ROLE_PROFILES[role];
  },
};
