import Link from "next/link";
import { shiftDateKey } from "@/lib/calendar";
import { formatLongDate } from "@/lib/format";

/** previous / next / pick a date, as plain links and a GET form */
interface DateNavProps {
  basePath: string;
  date: string;
  /** the key that means "now" for this view: today, or the Monday of this week */
  today: string;
  step?: number;
  unit?: "day" | "week";
}

export function DateNav({ basePath, date, today, step = 1, unit = "day" }: DateNavProps) {
  const href = (key: string) => `${basePath}?date=${key}`;
  return (
    <div className="date-nav">
      <Link href={href(shiftDateKey(date, -step))} className="button ghost small" aria-label={`Previous ${unit}`}>
        ←
      </Link>
      <form action={basePath} className="date-pick">
        <label className="sr-only" htmlFor={`${unit}-date`}>
          Go to date
        </label>
        <input id={`${unit}-date`} type="date" name="date" defaultValue={date} />
        <button type="submit" className="button ghost small">
          Go
        </button>
      </form>
      <Link href={href(shiftDateKey(date, step))} className="button ghost small" aria-label={`Next ${unit}`}>
        →
      </Link>
      {date !== today && (
        <Link href={href(today)} className="button ghost small">
          {unit === "week" ? "This week" : "Today"}
        </Link>
      )}
      <span className="date-nav-label">
        {unit === "week" ? "Week of " : ""}
        {formatLongDate(date)}
      </span>
    </div>
  );
}
