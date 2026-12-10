const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
const month = new Intl.DateTimeFormat("en-GB", { month: "short" });

/** A calendar leaf with the day of an item. Decorative: the full date stands in the text next to it. */
export function DateTile({ iso }: { iso: string }) {
  const date = new Date(iso);
  return (
    <span className="date-tile" aria-hidden="true">
      <span>{weekday.format(date)}</span>
      <strong>{date.getDate()}</strong>
      <span>{month.format(date)}</span>
    </span>
  );
}
