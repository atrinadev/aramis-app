import { appConfig } from "@/lib/config";
import {
  createHttpTransport,
  type ApiTransport,
  buildQueryString,
  type RequestOptions,
} from "@/lib/api/http";
import { handleMockRequest } from "@/lib/api/mock/handlers";

const mockTransport: ApiTransport = {
  request: <T>(path: string, options: RequestOptions = {}) =>
    handleMockRequest<T>(`${path}${buildQueryString(options.query)}`, {
      ...options,
      query: undefined,
    }),
};

/**
 * The single API entry point used by every feature module.
 *
 * - `mock` mode (default): fully functional in-memory backend.
 * - `http` mode: set `NEXT_PUBLIC_API_MODE=http` and `NEXT_PUBLIC_API_BASE_URL`.
 *
 * Because all features talk to this client — never to `fetch` directly — the
 * switch requires no feature changes.
 */
export const apiClient: ApiTransport =
  appConfig.apiMode === "http" ? createHttpTransport(appConfig.apiBaseUrl) : mockTransport;
