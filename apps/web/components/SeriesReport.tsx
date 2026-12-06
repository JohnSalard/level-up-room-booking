import { formatRange } from "@/lib/format";
import type { SeriesOccurrence } from "@/lib/types";

const STATUS: Record<SeriesOccurrence["status"], { label: string; className: string }> = {
  booked: { label: "Booked", className: "badge success" },
  free: { label: "Free", className: "badge success" },
  conflict: { label: "Not booked", className: "badge danger" },
  invalid: { label: "Not booked", className: "badge danger" },
};

/** one row per date of a recurring booking */
export function SeriesReport({ occurrences }: { occurrences: SeriesOccurrence[] }) {
  return (
    <div className="series-report">
      <h3>Dates</h3>
      <table className="table compact">
        <thead>
          <tr>
            <th scope="col">When</th>
            <th scope="col">Result</th>
            <th scope="col">Why</th>
          </tr>
        </thead>
        <tbody>
          {occurrences.map((occurrence) => (
            <tr key={occurrence.startAt}>
              <td>{formatRange(occurrence.startAt, occurrence.endAt)}</td>
              <td>
                <span className={STATUS[occurrence.status].className}>{STATUS[occurrence.status].label}</span>
              </td>
              <td className="muted">{occurrence.reason ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
