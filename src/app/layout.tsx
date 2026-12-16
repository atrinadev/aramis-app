import type { Metadata, Viewport } from "next";
import { Vazirmatn } from "next/font/google";
import { AppProviders } from "@/components/layout/app-providers";
import { themeInitScript } from "@/lib/providers/theme-provider";
import "./globals.css";

const vazir = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700"],
  variable: "--font-vazir",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "آرامیس | مدیریت هوشمند کلینیک", template: "%s | آرامیس" },
  description: "سامانه یکپارچه مدیریت نوبت، مراجع، درمان و حسابداری کلینیک",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#3c5bf6" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl" className={vazir.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="font-sans">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
