"use client";

import { ThemeProvider } from "@/lib/providers/theme-provider";
import { SessionProvider } from "@/lib/providers/session-provider";
import { ConfirmProvider, ToastViewport } from "@/components/ui";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <SessionProvider>
        <ConfirmProvider>
          {children}
          <ToastViewport />
        </ConfirmProvider>
      </SessionProvider>
    </ThemeProvider>
  );
}
