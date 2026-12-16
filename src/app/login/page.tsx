"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { LoginMode } from "@/lib/auth/types";
import { useSession } from "@/lib/providers/session-provider";
import { ROLE_HOME } from "@/lib/rbac";
import { Alert, Button, Field, SegmentedTabs, TextInput } from "@/components/ui";
import { Icon } from "@/components/icons";
import { AuthShell } from "@/features/auth/auth-shell";

export default function LoginPage() {
  const router = useRouter();
  const { ready, session, pendingUser, signIn, isSigningIn, error } = useSession();
  const [mode, setMode] = useState<LoginMode>("password");
  const [phone, setPhone] = useState("");
  const [secret, setSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (!ready) return;
    if (session) router.replace(ROLE_HOME[session.role]);
    else if (pendingUser) router.replace("/choose-role");
  }, [ready, session, pendingUser, router]);

  const submit = async () => {
    setLocalError("");
    if (!phone.trim()) {
      setLocalError("شماره موبایل را وارد کنید.");
      return;
    }
    if (!secret.trim()) {
      setLocalError(mode === "password" ? "رمز عبور را وارد کنید." : "کد یکبارمصرف را وارد کنید.");
      return;
    }

    const ok = await signIn({ phone: phone.trim(), secret, mode });
    if (ok) router.push("/choose-role");
  };

  const message = localError || error;

  return (
    <AuthShell>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-[11px] font-medium text-brand">
            <Icon name="shield" size={13} />
            ورود امن به پنل
          </span>
          <h1 className="text-[26px] font-bold leading-9 text-fg">خوش آمدید</h1>
          <p className="text-[13px] leading-6 text-mute">
            برای مدیریت کلینیک وارد شوید. با شماره موبایل و رمز عبور یا کد یکبارمصرف.
          </p>
        </div>

        <SegmentedTabs
          fullWidth
          ariaLabel="روش ورود"
          value={mode}
          onChange={(next) => {
            setMode(next);
            setSecret("");
            setLocalError("");
          }}
          items={[
            { value: "password", label: "رمز عبور" },
            { value: "otp", label: "کد یکبارمصرف" },
          ]}
        />

        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <Field label="شماره موبایل" required htmlFor="phone">
            <TextInput
              id="phone"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              className="text-left tracking-wide"
              placeholder="۰۹۱۲ ۱۲۳ ۴۵۶۷"
              leadingIcon="phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </Field>

          <Field
            label={mode === "password" ? "رمز عبور" : "کد یکبارمصرف"}
            required
            htmlFor="secret"
            description={mode === "otp" ? "کد ارسال‌شده به شماره موبایل را وارد کنید." : undefined}
          >
            <TextInput
              id="secret"
              type={mode === "password" && !showSecret ? "password" : "text"}
              dir="ltr"
              className="text-left tracking-wide"
              autoComplete={mode === "password" ? "current-password" : "one-time-code"}
              placeholder={mode === "password" ? "••••••••" : "کد ۶ رقمی"}
              leadingIcon={mode === "password" ? "lock" : "shield"}
              value={secret}
              onChange={(event) => setSecret(event.target.value)}
              trailing={
                mode === "password" ? (
                  <button
                    type="button"
                    aria-label={showSecret ? "پنهان کردن رمز" : "نمایش رمز"}
                    onClick={() => setShowSecret((current) => !current)}
                    className="flex size-7 items-center justify-center rounded-md text-soft transition hover:bg-sec hover:text-fg"
                  >
                    <Icon name={showSecret ? "eyeOff" : "eye"} size={16} />
                  </button>
                ) : undefined
              }
            />
          </Field>

          {message && (
            <Alert tone="danger" title="ورود انجام نشد">
              {message}
            </Alert>
          )}

          <Button type="submit" size="lg" fullWidth loading={isSigningIn} iconEnd="left">
            ورود به پنل
          </Button>
        </form>

        <Alert tone="info" title="نسخه نمایشی">
          در این نسخه هر شماره موبایل و رمزی پذیرفته می‌شود و داده‌ها از API آزمایشی خوانده می‌شوند.
        </Alert>
      </div>
    </AuthShell>
  );
}
