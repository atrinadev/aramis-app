"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "@/lib/providers/session-provider";
import { canAccessPath } from "@/lib/rbac";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { AccessDenied } from "./access-denied";
import { Spinner } from "@/components/ui";

const SIDEBAR_KEY = "aramis.sidebar";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { ready, session } = useSession();
  const router = useRouter();
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setCollapsed(localStorage.getItem(SIDEBAR_KEY) === "collapsed");
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [path]);

  useEffect(() => {
    if (ready && !session) router.replace("/login");
  }, [ready, session, router]);

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      localStorage.setItem(SIDEBAR_KEY, current ? "expanded" : "collapsed");
      return !current;
    });
  };

  if (!ready || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page text-brand">
        <Spinner size={26} />
      </div>
    );
  }

  const allowed = canAccessPath(session.role, path);

  return (
    <div className="flex min-h-screen bg-page">
      <div className="sticky top-0 hidden h-screen shrink-0 lg:block">
        <Sidebar session={session} path={path} collapsed={collapsed} onToggle={toggleCollapsed} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMenu={() => setMobileOpen(true)} clinicName={session.clinic.name} />

        <main className="mx-auto w-full max-w-[1560px] flex-1 px-4 py-5 sm:px-6 lg:px-7">
          <div className="flex w-full flex-col gap-5">
            {allowed ? children : <AccessDenied role={session.role} />}
          </div>
        </main>

        <footer className="mx-auto flex w-full max-w-[1560px] flex-wrap items-center justify-between gap-2 px-4 pb-6 text-[11px] text-soft sm:px-6 lg:px-7">
          <p>© ۱۴۰۵ آرامیس — سامانه هوشمند و یکپارچه مدیریت کلینیک</p>
          <p className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-ok" />
            حالت نمایشی؛ داده‌ها از API آزمایشی خوانده می‌شوند
          </p>
        </footer>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="animate-fade-in absolute inset-0 bg-black/45"
            onClick={() => setMobileOpen(false)}
          />
          <div className="animate-pop absolute inset-y-0 start-0 shadow-lg">
            <Sidebar session={session} path={path} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
