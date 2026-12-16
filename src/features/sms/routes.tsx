import type { RouteDefinition } from "@/lib/route-types";
import { SmsPanel } from "./sms-panel";

export const smsRoutes: RouteDefinition[] = [{ pattern: "sms", render: () => <SmsPanel /> }];
