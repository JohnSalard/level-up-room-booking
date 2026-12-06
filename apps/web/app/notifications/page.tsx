import type { Metadata } from "next";
import Link from "next/link";
import { markAllNotificationsReadAction, markNotificationReadAction } from "@/app/actions";
import { ActionButton } from "@/components/ActionButton";
import { PageHeader } from "@/components/PageHeader";
import { getNotifications } from "@/lib/api";
import { formatAgo, formatDateTime } from "@/lib/format";
import { currentUserId } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Notifications · Room Booking" };

/** only links inside this app are shown */
const internalLink = (link: string | null) => (link && link.startsWith("/") && !link.startsWith("//") ? link : null);

const KIND_LABEL = {
  waitlist_slot_free: "Waitlist",
  booking_released: "No-show",
} as const;

export default async function NotificationsPage() {
  const { unread, items } = await getNotifications(await currentUserId(), 50);
  const now = new Date();

  return (
    <>
      <PageHeader
        title="Notifications"
        intro={unread === 0 ? "You are all caught up." : `${unread} unread`}
        actions={
          unread > 0 && (
            <ActionButton action={markAllNotificationsReadAction} className="button ghost" pendingLabel="Marking…">
              Mark all as read
            </ActionButton>
          )
        }
      />
      {items.length === 0 ? (
        <div className="card empty">
          <p>No notifications yet. Join a waitlist and we will tell you here when a slot opens up.</p>
        </div>
      ) : (
        <ul className="notification-list">
          {items.map((item) => (
            <li key={item.id} className={`card notification${item.readAt ? "" : " unread"}`}>
              <span className={`dot${item.readAt ? "" : " on"}`} aria-hidden="true" />
              <div className="notification-body">
                <p className="notification-meta small muted">
                  <span className="badge">{KIND_LABEL[item.kind] ?? "Update"}</span>{" "}
                  <time dateTime={item.createdAt} title={formatDateTime(item.createdAt)}>
                    {formatAgo(item.createdAt, now)}
                  </time>
                  {!item.readAt && <span className="sr-only"> unread</span>}
                </p>
                <h2 className="notification-title">{item.title}</h2>
                <p>{item.body}</p>
              </div>
              <div className="notification-actions">
                {internalLink(item.link) && (
                  <Link href={internalLink(item.link) as string} className="button small">
                    {item.kind === "waitlist_slot_free" ? "Book it" : "Open"}
                  </Link>
                )}
                {!item.readAt && (
                  <ActionButton action={markNotificationReadAction.bind(null, item.id)} className="button ghost small" pendingLabel="…">
                    Mark as read
                  </ActionButton>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
