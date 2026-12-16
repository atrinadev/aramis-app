import type { RouteDefinition } from "@/lib/route-types";
import { SettingsView } from "./settings-view";

export const settingsRoutes: RouteDefinition[] = [
  { pattern: "settings", render: () => <SettingsView /> },
];
