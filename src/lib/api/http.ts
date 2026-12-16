export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  query?: QueryParams;
  signal?: AbortSignal;
}

export interface ApiTransport {
  request<T>(path: string, options?: RequestOptions): Promise<T>;
}

/** Normalised error thrown by every transport. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function buildQueryString(query?: QueryParams): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

/**
 * REST transport. Kept intentionally thin: auth headers, refresh-token retry
 * and error mapping belong here once the backend is connected.
 */
export function createHttpTransport(baseUrl: string): ApiTransport {
  return {
    async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
      const { method = "GET", body, query, signal } = options;

      const response = await fetch(`${baseUrl}${path}${buildQueryString(query)}`, {
        method,
        signal,
        headers: {
          Accept: "application/json",
          ...(body ? { "Content-Type": "application/json" } : {}),
          // TODO(backend): attach `Authorization: Bearer <token>` here.
        },
        body: body ? JSON.stringify(body) : undefined,
      });

      if (!response.ok) {
        let details: unknown;
        try {
          details = await response.json();
        } catch {
          details = await response.text().catch(() => undefined);
        }
        throw new ApiError(response.status, "درخواست به سرور ناموفق بود.", details);
      }

      if (response.status === 204) return undefined as T;
      return (await response.json()) as T;
    },
  };
}
