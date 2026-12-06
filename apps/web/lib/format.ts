const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

export function formatTime(iso: string): string {
  return timeFormat.format(new Date(iso));
}

export function formatRange(startAt: string, endAt: string): string {
  return `${dayFormat.format(new Date(startAt))}, ${formatTime(startAt)}–${formatTime(endAt)}`;
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

const longDayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const shortDateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** "Mon 7 Dec" */
export function formatDay(iso: string): string {
  return dayFormat.format(new Date(iso));
}

/** "Monday 7 December 2026" for a YYYY-MM-DD key */
export function formatLongDate(key: string): string {
  return longDayFormat.format(new Date(`${key}T12:00:00`));
}

/** "Mon 7 Dec, 10:00" */
export function formatDateTime(iso: string): string {
  return shortDateTimeFormat.format(new Date(iso));
}

/** "5 min ago", "3 h ago", "2 days ago" */
export function formatAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function formatHours(minutes: number): string {
  const hours = minutes / 60;
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} h`;
}
