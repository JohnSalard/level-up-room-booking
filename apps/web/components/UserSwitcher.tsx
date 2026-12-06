"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { switchUserAction } from "@/app/actions";
import type { User } from "@/lib/types";

/** Demo only: there is no login, so anyone can act as any seeded user. */
export function UserSwitcher({ users, currentId }: { users: User[]; currentId: string }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  return (
    <form action={switchUserAction} className="user-switcher">
      <input type="hidden" name="returnTo" value={search ? `${pathname}?${search}` : pathname} />
      <label htmlFor="acting-as" className="muted small">
        Acting as
      </label>
      <select id="acting-as" name="userId" defaultValue={currentId}>
        {users.map((user) => (
          <option key={user.id} value={user.id}>
            {user.name}
            {user.role === "admin" ? " (admin)" : ""}
          </option>
        ))}
      </select>
      <button type="submit" className="button small">
        Switch
      </button>
    </form>
  );
}
