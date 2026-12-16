import type { ReactNode } from "react";

/**
 * A screen route owned by a feature module. Segment names starting with `:`
 * capture the matching part of the URL (`:id` → `params.id`).
 */
export interface RouteDefinition {
  pattern: string;
  render: (params: Record<string, string>) => ReactNode;
}
