import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { getAuditLog } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { adminUserId } from "@/lib/session";
import type { AuditEntry } from "@/lib/types";

export const metadata: Metadata = { title: "Audit log · Room Booking" };

const ACTIONS: Record<AuditEntry["action"], { label: string; className: string }> = {
  created: { label: "Created", className: "badge success" },
  updated: { label: "Changed", className: "badge" },
  cancelled: { label: "Cancelled", className: "badge danger" },
  checked_in: { label: "Checked in", className: "badge info" },
  released: { label: "Released", className: "badge warning" },
};

export default async function AuditPage() {
  const userId = await adminUserId();
  if (!userId) return null;
  const entries = await getAuditLog(userId, 100);

  return (
    <>
      <PageHeader title="Audit log" intro="Every change to a booking, newest first (the last 100). Releases are done by the no-show job." />
      <div className="card table-card">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Who</th>
              <th scope="col">What</th>
              <th scope="col">Booking</th>
              <th scope="col">Details</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id}>
                <td className="nowrap">
                  <time dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time>
                </td>
                <td>{entry.actorName}</td>
                <td>
                  <span className={ACTIONS[entry.action].className}>{ACTIONS[entry.action].label}</span>
                </td>
                <td>
                  {entry.bookingTitle}
                  <span className="muted small"> · {entry.roomName}</span>
                </td>
                <td className="small">{entry.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {entries.length === 0 && <p className="muted">Nothing has changed yet.</p>}
      </div>
    </>
  );
}
