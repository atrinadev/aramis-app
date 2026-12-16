/**
 * App configuration.
 * Everything that changes between mock mode and a real backend lives here,
 * so wiring the API is a matter of environment variables — not code edits.
 */
export const appConfig = {
  /** `mock` serves everything from the in-memory adapter. `http` calls the REST API. */
  apiMode: (process.env.NEXT_PUBLIC_API_MODE === "http" ? "http" : "mock") as "mock" | "http",
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api",
  /** Simulated network latency in mock mode (ms). */
  mockLatency: Number(process.env.NEXT_PUBLIC_MOCK_LATENCY ?? 220),
  /** How long a cached query is considered fresh (ms). */
  queryStaleTime: Number(process.env.NEXT_PUBLIC_QUERY_STALE_TIME ?? 30_000),
  appName: "آرامیس",
  appTagline: "سامانه یکپارچه مدیریت کلینیک",
} as const;
