import type { Metadata } from "next";
import Link from "next/link";
import { HoursChart, StatTile, UtilisationMeters } from "@/components/admin/Charts";
import { PageHeader } from "@/components/PageHeader";
import { getUsageStats } from "@/lib/api";
import { formatHours, formatPercent } from "@/lib/format";
import { adminUserId } from "@/lib/session";

export const metadata: Metadata = { title: "Usage dashboard · Room Booking" };

const PERIODS = [7, 30, 90];

export default async function DashboardPage({ searchParams }: PageProps<"/admin/dashboard">) {
  const userId = await adminUserId();
  if (!userId) return null;
  const { days: daysParam } = await searchParams;
  const days = PERIODS.includes(Number(daysParam)) ? Number(daysParam) : 7;
  const stats = await getUsageStats(userId, days);
  const { totals } = stats;
  const started = totals.noShows + totals.checkedIn;
  const busiest = stats.hours.reduce((best, h) => (h.bookedMinutes > best.bookedMinutes ? h : best), stats.hours[0]);

  return (
    <>
      <PageHeader
        title="Usage dashboard"
        intro={`The last ${days} days, today included: ${stats.workingDays} working days, office hours 08:00 to 18:00.`}
        actions={
          <nav aria-label="Period" className="segmented">
            {PERIODS.map((period) => (
              <Link key={period} href={`/admin/dashboard?days=${period}`} aria-current={period === days ? "page" : undefined}>
                {period} days
              </Link>
            ))}
          </nav>
        }
      />

      <section className="kpi-row" aria-label="Totals">
        <StatTile label="Bookings" value={String(totals.bookings)} note={`${totals.cancelled} cancelled on top`} />
        <StatTile label="Booked time" value={formatHours(totals.bookedMinutes)} note="confirmed bookings" />
        <StatTile label="Average utilisation" value={formatPercent(totals.utilisation)} note="of office hours, all rooms" />
        <StatTile
          label="No-show rate"
          value={totals.noShowRate === null ? "–" : formatPercent(totals.noShowRate)}
          note={`${totals.noShows} of ${started} started bookings released`}
        />
      </section>

      <div className="two-columns dashboard-columns">
        <section className="card" aria-labelledby="per-room-heading">
          <h2 id="per-room-heading">Utilisation by room</h2>
          <p className="muted small">Share of office hours booked, busiest first.</p>
          <UtilisationMeters rooms={stats.rooms} />
        </section>
        <section className="card" aria-labelledby="hours-heading">
          <h2 id="hours-heading">Busiest hours</h2>
          <p className="muted small">
            Booked time per hour of the day, all rooms.{" "}
            {busiest.bookedMinutes > 0 && `Peak: ${String(busiest.hour).padStart(2, "0")}:00.`}
          </p>
          <HoursChart hours={stats.hours} />
          <details className="table-view">
            <summary>Show as a table</summary>
            <table className="table compact">
              <thead>
                <tr>
                  <th scope="col">Hour</th>
                  <th scope="col">Booked</th>
                  <th scope="col">Of room time</th>
                </tr>
              </thead>
              <tbody>
                {stats.hours.map((h) => (
                  <tr key={h.hour}>
                    <td>{String(h.hour).padStart(2, "0")}:00</td>
                    <td className="num">{formatHours(h.bookedMinutes)}</td>
                    <td className="num">{formatPercent(h.occupancy)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
      </div>

      <section className="card" aria-labelledby="rooms-table-heading">
        <details className="table-view">
          <summary id="rooms-table-heading">Rooms as a table</summary>
          <table className="table compact">
            <thead>
              <tr>
                <th scope="col">Room</th>
                <th scope="col">Building</th>
                <th scope="col">Bookings</th>
                <th scope="col">Booked</th>
                <th scope="col">Utilisation</th>
              </tr>
            </thead>
            <tbody>
              {stats.rooms.map((room) => (
                <tr key={room.roomId}>
                  <td>{room.name}</td>
                  <td>{room.building}</td>
                  <td className="num">{room.bookings}</td>
                  <td className="num">{formatHours(room.bookedMinutes)}</td>
                  <td className="num">{formatPercent(room.utilisation)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>
    </>
  );
}
