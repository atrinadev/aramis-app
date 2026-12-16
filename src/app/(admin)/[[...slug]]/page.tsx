"use client";

import { usePathname } from "next/navigation";
import { resolveRoute } from "@/lib/routes";

export default function AdminPage() {
  return <>{resolveRoute(usePathname())}</>;
}
