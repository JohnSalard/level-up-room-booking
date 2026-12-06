import type { TimeRange } from "./overlap.ts";
import { addDays } from "./rules.ts";

export const REPEATS = ["daily", "weekly"] as const;
export type Repeat = (typeof REPEATS)[number];

export function isRepeat(value: unknown): value is Repeat {
  return typeof value === "string" && (REPEATS as readonly string[]).includes(value);
}

/** The first range and the next `count - 1` ones, one day or one week apart, at the same office time. */
export function expandOccurrences(first: TimeRange, repeat: Repeat, count: number): TimeRange[] {
  const step = repeat === "daily" ? 1 : 7;
  return Array.from({ length: count }, (_, index) => ({
    startAt: addDays(first.startAt, index * step),
    endAt: addDays(first.endAt, index * step),
  }));
}
