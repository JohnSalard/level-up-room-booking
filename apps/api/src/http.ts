import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { Repository } from "./bookings/repository.ts";
import { EQUIPMENT, type Equipment, type User } from "./bookings/types.ts";

export type Clock = () => Date;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** Sends `{ error }` with the status; every route added after the starter uses this shape. */
export function fail(res: Response, status: number, error: string, extra: Record<string, unknown> = {}) {
  res.status(status).json({ error, ...extra });
}

/**
 * Loads the user named by the `x-user-id` header (there is no login yet, the header is trusted)
 * and keeps it for `currentUser(res)`. 401 when the header is missing or names nobody.
 */
export function requireUser(repo: Repository): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    const userId = req.header("x-user-id");
    if (!userId) {
      fail(res, 401, "Missing x-user-id header");
      return;
    }
    const user = isUuid(userId) ? await repo.findUser(userId) : undefined;
    if (!user) {
      fail(res, 401, "Unknown user");
      return;
    }
    res.locals.user = user;
    next();
  };
}

export const requireAdmin: RequestHandler = (_req, res, next) => {
  if (currentUser(res).role !== "admin") {
    fail(res, 403, "Only admins can do this");
    return;
  }
  next();
};

export function currentUser(res: Response): User {
  return res.locals.user as User;
}

/** a route `:id` value; 404 with `what not found` when it cannot be an id */
export function idParam(req: Request, res: Response, name: string, what: string): string | undefined {
  const value = req.params[name];
  if (!isUuid(value)) {
    fail(res, 404, `${what} not found`);
    return undefined;
  }
  return value;
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseDateTime(value: unknown, field: string): Parsed<Date> {
  if (typeof value !== "string" || value.trim() === "") return { ok: false, error: `${field} is required` };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { ok: false, error: `${field} must be an ISO 8601 date` };
  return { ok: true, value: date };
}

export function parseInteger(value: unknown, field: string, min: number, max: number): Parsed<number> {
  const number = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  if (!Number.isInteger(number) || number < min || number > max) {
    return { ok: false, error: `${field} must be a whole number from ${min} to ${max}` };
  }
  return { ok: true, value: number };
}

export function parseText(value: unknown, field: string, max: number, options: { required?: boolean } = {}): Parsed<string> {
  if (value === undefined || value === null) {
    return options.required ? { ok: false, error: `${field} is required` } : { ok: true, value: "" };
  }
  if (typeof value !== "string") return { ok: false, error: `${field} must be text` };
  const text = value.trim();
  if (options.required && text === "") return { ok: false, error: `${field} is required` };
  if (text.length > max) return { ok: false, error: `${field} can be at most ${max} characters` };
  return { ok: true, value: text };
}

/** "projector,tv", ["projector", "tv"] or undefined → a list of known equipment */
export function parseEquipment(value: unknown): Parsed<Equipment[]> {
  if (value === undefined || value === "") return { ok: true, value: [] };
  const items = (Array.isArray(value) ? value : String(value).split(","))
    .map((item) => String(item).trim())
    .filter(Boolean);
  const unknown = items.filter((item) => !(EQUIPMENT as readonly string[]).includes(item));
  if (unknown.length > 0) {
    return { ok: false, error: `Unknown equipment: ${unknown.join(", ")}. Use ${EQUIPMENT.join(", ")}` };
  }
  return { ok: true, value: [...new Set(items)] as Equipment[] };
}

/** a single query-string value (Express gives arrays for repeated keys) */
export function queryValue(value: unknown): string | undefined {
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : undefined;
  return typeof value === "string" ? value : undefined;
}
