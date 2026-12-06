import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NavLinks, type NavItem } from "@/components/NavLinks";
import { NotificationBell } from "@/components/NotificationBell";
import { UserSwitcher } from "@/components/UserSwitcher";
import { getNotifications, getUsers } from "@/lib/api";
import { currentUserId } from "@/lib/session";
import type { User } from "@/lib/types";
import "./globals.css";

export const metadata: Metadata = {
  title: "Room Booking",
  description: "Book a meeting room at the office",
};

const NAV: NavItem[] = [
  { href: "/", label: "Rooms" },
  { href: "/find", label: "Find a room" },
  { href: "/calendar", label: "Calendar" },
  { href: "/my-bookings", label: "My bookings" },
  { href: "/waitlist", label: "Waitlist" },
];

/** header data; the page still renders when the API is down */
async function loadHeader(userId: string): Promise<{ users: User[]; unread: number }> {
  const [users, notifications] = await Promise.allSettled([getUsers(), getNotifications(userId, 1)]);
  return {
    users: users.status === "fulfilled" ? users.value : [],
    unread: notifications.status === "fulfilled" ? notifications.value.unread : 0,
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const userId = await currentUserId();
  const { users, unread } = await loadHeader(userId);
  const me = users.find((user) => user.id === userId);
  const nav = me?.role === "admin" ? [...NAV, { href: "/admin", label: "Admin" }] : NAV;

  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <header className="topbar">
          <div className="topbar-inner">
            <Link href="/" className="brand">
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
                <rect x="3" y="4" width="18" height="17" rx="3" fill="currentColor" opacity="0.15" />
                <path d="M3 9h18 M8 2v4 M16 2v4 M7 13h4v4H7z" fill="none" stroke="currentColor" strokeWidth="1.8" />
              </svg>
              Room Booking
            </Link>
            <nav aria-label="Main">
              <NavLinks items={nav} />
            </nav>
            <div className="topbar-tools">
              <NotificationBell unread={unread} />
              {users.length > 0 && (
                <Suspense>
                  <UserSwitcher users={users} currentId={userId} />
                </Suspense>
              )}
            </div>
          </div>
        </header>
        <main id="main" className="container">
          {children}
        </main>
      </body>
    </html>
  );
}
