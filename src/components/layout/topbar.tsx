"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/providers/session-provider";
import { useTheme } from "@/lib/providers/theme-provider";
import { Icon } from "@/components/icons";
import { IconButton } from "@/components/ui";
import { NotificationsMenu } from "@/features/notifications/notifications-menu";
import { ProfileMenu } from "@/features/notifications/profile-menu";

export function Topbar({ onOpenMenu, clinicName }: { onOpenMenu: () => void; clinicName: string }) {
  const router = useRouter();
  const { session } = useSession();
  const { resolved, toggle } = useTheme();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const role = session?.role;
  const searchable =
    role === "clinic-admin" || role === "reception" || role === "finance" || role === "specialist";
  const searchTarget = role === "specialist" ? "/doctor/patients" : "/patients";
  const placeholder = role === "specialist" ? "جستجوی مراجع…" : "جستجوی مراجع، نوبت یا فاکتور…";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if (event.key === "/" && !typing && searchable) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [searchable]);

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-line bg-card/85 px-3 backdrop-blur-md sm:px-5 lg:px-7">
      <IconButton
        icon="menu"
        label="باز کردن منو"
        size="md"
        className="lg:hidden"
        onClick={onOpenMenu}
      />

      {searchable && (
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            router.push(
              query.trim() ? `${searchTarget}?q=${encodeURIComponent(query.trim())}` : searchTarget,
            );
          }}
          className="relative hidden w-full max-w-[360px] md:block"
        >
          <Icon
            name="search"
            size={17}
            className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-soft"
          />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={placeholder}
            aria-label="جستجو"
            className="h-9 w-full rounded-lg border border-transparent bg-field ps-9 pe-12 text-[13px] text-fg transition-colors placeholder:text-soft hover:border-fieldline focus:border-brand focus:bg-card focus-visible:outline-none"
          />
          <kbd className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 rounded border border-line-strong bg-card px-1.5 py-0.5 text-[10px] font-medium text-soft">
            /
          </kbd>
        </form>
      )}

      <div className="min-w-0 flex-1 md:hidden">
        <p className="truncate text-[13px] font-medium text-fg">{clinicName}</p>
        <p className="text-[10.5px] text-mute">پنل اختصاصی</p>
      </div>

      <div className="ms-auto flex shrink-0 items-center gap-1">
        <IconButton
          icon={resolved === "dark" ? "sun" : "moon"}
          label={resolved === "dark" ? "حالت روشن" : "حالت تیره"}
          onClick={toggle}
        />
        {role !== "patient" && <NotificationsMenu />}
        <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden />
        <ProfileMenu />
      </div>
    </header>
  );
}
