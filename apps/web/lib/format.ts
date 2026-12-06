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
