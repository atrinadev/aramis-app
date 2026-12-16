"use client";

import { useRouter } from "next/navigation";
import { AUTH_ROLES, roleLabel } from "@/lib/auth/types";
import { useSession } from "@/lib/providers/session-provider";
import { useTheme } from "@/lib/providers/theme-provider";
import { ROLE_HOME } from "@/lib/rbac";
import {
  Avatar,
  Badge,
  Dropdown,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator,
} from "@/components/ui";
import { Icon } from "@/components/icons";
import { toast } from "@/lib/toast-store";
import { cn } from "@/lib/cn";

export function ProfileMenu() {
  const { session, switchRole, signOut } = useSession();
  const { mode, setMode } = useTheme();
  const router = useRouter();
  if (!session) return null;

  const profileHref = session.role === "patient" ? "/portal/profile" : "/settings";

  return (
    <Dropdown
      align="end"
      ariaLabel="حساب کاربری"
      panelClassName="w-[300px] p-0"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label="حساب کاربری"
          className="flex items-center gap-2 rounded-lg p-0.5 transition hover:bg-field"
        >
          <Avatar name={session.user.name} size="sm" />
          <span className="hidden flex-col items-start leading-4 sm:flex">
            <span className="text-[12.5px] font-medium text-fg">{session.user.name}</span>
            <span className="text-[10.5px] text-mute">{roleLabel(session.role)}</span>
          </span>
          <Icon name="down" size={14} className="hidden text-soft sm:block" />
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <Avatar name={session.user.name} size="md" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold text-fg">{session.user.name}</p>
              <p className="text-[11px] text-mute">{session.clinic.name}</p>
            </div>
          </div>

          <div className="p-1.5">
            <DropdownLabel>تعویض نقش در این کلینیک</DropdownLabel>
            <div role="tablist" className="grid grid-cols-2 gap-1 rounded-lg bg-sec p-1">
              {AUTH_ROLES.map((role) => (
                <button
                  key={role.value}
                  type="button"
                  role="tab"
                  aria-selected={session.role === role.value}
                  onClick={() => {
                    close();
                    void switchRole(role.value).then(() => {
                      toast(`نقش شما به «${role.label}» تغییر کرد.`, { tone: "success" });
                      router.push(ROLE_HOME[role.value]);
                    });
                  }}
                  className={cn(
                    "rounded-md py-1.5 text-[11.5px] font-medium transition",
                    session.role === role.value
                      ? "bg-brand text-brand-fg shadow-xs"
                      : "text-mute hover:bg-field hover:text-fg",
                  )}
                >
                  {role.short}
                </button>
              ))}
            </div>
          </div>

          <div className="p-1.5">
            <DropdownLabel>نمایش</DropdownLabel>
            <div className="flex gap-1 px-1 pb-1">
              {[
                { value: "light", label: "روشن", icon: "sun" },
                { value: "dark", label: "تیره", icon: "moon" },
                { value: "system", label: "سیستم", icon: "monitor" },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setMode(option.value as "light" | "dark" | "system")}
                  className={cn(
                    "flex flex-1 flex-col items-center gap-1 rounded-lg border px-2 py-2 text-[10.5px] transition",
                    mode === option.value
                      ? "border-brand/30 bg-brand-soft text-brand"
                      : "border-line text-mute hover:bg-field hover:text-fg",
                  )}
                >
                  <Icon name={option.icon as "sun"} size={15} />
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <DropdownSeparator />
          <div className="p-1.5">
            <DropdownItem
              icon="user"
              label="اطلاعات حساب کاربری"
              description="مشاهده و ویرایش اطلاعات شخصی"
              onClick={() => {
                close();
                router.push(profileHref);
              }}
            />
            <DropdownItem
              icon="lock"
              label="امنیت و رمز عبور"
              description="تغییر رمز و تنظیمات امنیتی"
              onClick={() => {
                close();
                router.push(profileHref);
              }}
            />
            <DropdownItem
              icon="help"
              label="راهنما و پشتیبانی"
              description="۰۲۱-۱۲۳۴۵۶۷۸"
              onClick={() => {
                toast("پشتیبانی: ۰۲۱-۱۲۳۴۵۶۷۸", { tone: "info" });
                close();
              }}
            />
          </div>
          <DropdownSeparator />
          <div className="p-1.5">
            <DropdownItem
              icon="logout"
              label="خروج از حساب"
              tone="danger"
              onClick={() => {
                signOut();
                close();
                router.replace("/login");
              }}
            />
          </div>
          <div className="px-4 pb-3">
            <Badge tone="neutral" className="w-full justify-center">
              نسخه نمایشی · داده‌ها آزمایشی هستند
            </Badge>
          </div>
        </>
      )}
    </Dropdown>
  );
}
