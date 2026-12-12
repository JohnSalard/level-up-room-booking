import type { Metadata } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { NavLinks, type NavItem } from "@/components/NavLinks";
import { NotificationBell } from "@/components/NotificationBell";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { UserSwitcher } from "@/components/UserSwitcher";
import { getNotifications, getUsers } from "@/lib/api";
import { currentUserId } from "@/lib/session";
import { parseTheme, THEME_COOKIE, themeAttribute } from "@/lib/theme";
import type { User } from "@/lib/types";
import "./globals.css";

export const metadata: Metadata = {
  title: "Room Booking",
  description: "Book a meeting room at the office",
};

// Both fonts are open source (SIL OFL) and live in the repo, so a build needs no network.
// Source Serif 4 sets page titles and big figures, Inter everything you read or click.
const display = localFont({ src: "./fonts/source-serif-4.woff2", weight: "200 900", variable: "--font-display" });
const text = localFont({ src: "./fonts/inter.woff2", weight: "100 900", variable: "--font-text" });

const NAV: NavItem[] = [
  { href: "/", label: "Rooms", icon: "rooms" },
  { href: "/find", label: "Find a room", icon: "find" },
  { href: "/calendar", label: "Calendar", icon: "calendar" },
  { href: "/my-bookings", label: "My bookings", icon: "bookings" },
  { href: "/waitlist", label: "Waitlist", icon: "waitlist" },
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
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  const me = users.find((user) => user.id === userId);
  const nav = me?.role === "admin" ? [...NAV, { href: "/admin", label: "Admin", icon: "admin" as const }] : NAV;

  return (
    // data-theme is changed in the browser by the theme switch too
    <html lang="en" className={`${display.variable} ${text.variable}`} data-theme={themeAttribute(theme)} suppressHydrationWarning>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <header className="topbar">
          <div className="topbar-inner">
            <Link href="/" className="brand">
              {/* a room seen from above: three walls, the door open */}
              <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" focusable="false" className="brand-mark">
                <rect width="32" height="32" rx="9" />
                <path d="M9 22V9h14v13h-4.5 M9 22h4 M13 22a6 6 0 0 1 6-6v6" fill="none" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
              </svg>
              <span>Room Booking</span>
            </Link>
            <nav aria-label="Main">
              <NavLinks items={nav} />
            </nav>
            <div className="topbar-tools">
              <ThemeSwitch key={theme} initial={theme} />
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
