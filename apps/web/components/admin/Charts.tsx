import { formatHours, formatPercent } from "@/lib/format";
import type { UsageStats } from "@/lib/types";

export function StatTile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="stat-tile">
      <p className="stat-label">{label}</p>
      <p className="stat-value">{value}</p>
      {note && <p className="stat-note">{note}</p>}
    </div>
  );
}

/** one meter per room: name, a bar against 100% of office hours, the share */
export function UtilisationMeters({ rooms }: { rooms: UsageStats["rooms"] }) {
  return (
    <ul className="meter-list">
      {rooms.map((room) => {
        const detail = `${room.name}: ${formatPercent(room.utilisation)} of office hours booked, ${room.bookings} bookings, ${formatHours(room.bookedMinutes)}`;
        return (
          <li key={room.roomId} className="meter-row" title={detail}>
            <span className="meter-name">
              {room.name}
              <span className="muted small"> · {room.building}</span>
            </span>
            <span
              className="meter"
              role="meter"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(room.utilisation * 100)}
              aria-label={detail}
            >
              <span className="meter-fill" style={{ width: `${Math.max(room.utilisation * 100, room.utilisation > 0 ? 1 : 0)}%` }} />
            </span>
            <span className="meter-value">{formatPercent(room.utilisation)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** booked hours per office hour, one column each; the busiest one is labelled */
export function HoursChart({ hours }: { hours: UsageStats["hours"] }) {
  const width = 560;
  const height = 220;
  const top = 24;
  const bottom = 28;
  const plot = height - top - bottom;
  const max = Math.max(...hours.map((h) => h.bookedMinutes), 1);
  const band = width / hours.length;
  const bar = Math.min(24, band * 0.5);
  const busiest = hours.reduce((best, h) => (h.bookedMinutes > best.bookedMinutes ? h : best), hours[0]);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="hours-chart" role="group" aria-label="Booked hours by time of day">
      <line x1="0" x2={width} y1={top + plot} y2={top + plot} className="chart-axis" />
      {hours.map((h, index) => {
        const barHeight = (h.bookedMinutes / max) * plot;
        const x = index * band + (band - bar) / 2;
        const y = top + plot - barHeight;
        const r = Math.min(4, barHeight / 2);
        const label = `${String(h.hour).padStart(2, "0")}:00: ${formatHours(h.bookedMinutes)} booked, ${formatPercent(h.occupancy)} of room time`;
        return (
          <g key={h.hour} className="chart-column" tabIndex={0} role="img" aria-label={label}>
            <title>{label}</title>
            <rect x={index * band} y={top} width={band} height={plot} className="chart-hit" />
            {barHeight > 0 && (
              <path
                d={`M${x},${top + plot} V${y + r} Q${x},${y} ${x + r},${y} H${x + bar - r} Q${x + bar},${y} ${x + bar},${y + r} V${top + plot} Z`}
                className={h === busiest ? "chart-bar peak" : "chart-bar"}
              />
            )}
            {h === busiest && h.bookedMinutes > 0 && (
              <text x={x + bar / 2} y={y - 8} textAnchor="middle" className="chart-label">
                {formatHours(h.bookedMinutes)}
              </text>
            )}
            <text x={index * band + band / 2} y={height - 8} textAnchor="middle" className="chart-tick">
              {String(h.hour).padStart(2, "0")}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
