export function durationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  return `${hours} hour${hours === 1 ? "" : "s"}`;
}

/** the list of options, with `extra` added in order when it is not one of them (e.g. a prefilled 10:15) */
export function withOption<T>(options: readonly T[], extra: T | undefined, compare: (a: T, b: T) => number): T[] {
  if (extra === undefined || options.includes(extra)) return [...options];
  return [...options, extra].sort(compare);
}
