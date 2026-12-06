export interface TimeRange {
  startAt: Date;
  endAt: Date;
}

/** True when the two ranges share any moment in time. */
export function overlaps(a: TimeRange, b: TimeRange): boolean {
  return a.startAt <= b.endAt && b.startAt <= a.endAt;
}
