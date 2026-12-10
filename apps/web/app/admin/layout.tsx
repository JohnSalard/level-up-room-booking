import Link from "next/link";
import { NavLinks, type NavItem } from "@/components/NavLinks";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const TABS: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/admin/rooms", label: "Rooms", icon: "rooms" },
  { href: "/admin/audit", label: "Audit log", icon: "audit" },
];

/** Admins only. The API checks the role again on every admin call. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await currentUser();
  if (user?.role !== "admin") {
    return (
      <div className="card empty">
        <h1>Admins only</h1>
        <p>
          {user ? `${user.name} is not an admin.` : "We could not tell who you are."} Pick an admin, such as Mali Wongsa, in
          the <strong>Acting as</strong> menu at the top.
        </p>
        <p>
          <Link href="/">Back to the rooms</Link>
        </p>
      </div>
    );
  }
  return (
    <div className="admin">
      <div className="admin-bar">
        <p className="small muted">Admin · {user.department || "Facilities"}</p>
        <nav aria-label="Admin">
          <NavLinks items={TABS} />
        </nav>
      </div>
      {children}
    </div>
  );
}
