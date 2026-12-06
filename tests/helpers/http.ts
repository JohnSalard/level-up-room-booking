import type { TestServer } from "./test-server.ts";

export interface ApiResponse<T = any> {
  status: number;
  body: T;
  headers: Headers;
}

/** JSON request to the test server, acting as `user` (sent as x-user-id) when given. */
export async function api<T = any>(
  server: TestServer,
  method: string,
  path: string,
  options: { user?: string; body?: unknown } = {},
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = {};
  if (options.user) headers["x-user-id"] = options.user;
  if (options.body !== undefined) headers["content-type"] = "application/json";
  const res = await fetch(`${server.url}${path}`, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await res.text();
  const type = res.headers.get("content-type") ?? "";
  return { status: res.status, body: type.includes("json") && text ? JSON.parse(text) : text, headers: res.headers };
}

/** "2030-01-15", "10:00" → Date in office time */
export const officeTime = (day: string, time: string) => new Date(`${day}T${time}:00+07:00`);
