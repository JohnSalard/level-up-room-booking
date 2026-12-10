"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { switchUserAction } from "@/app/actions";
import type { User } from "@/lib/types";

const initials = (name: string) =>
  name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2);

/** Demo only: there is no login, so anyone can act as any seeded user. */
export function UserSwitcher({ users, currentId }: { users: User[]; currentId: string }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const me = users.find((user) => user.id === currentId);
  return (
    <form action={switchUserAction} className="user-switcher">
      <input type="hidden" name="returnTo" value={search ? `${pathname}?${search}` : pathname} />
      <span className="avatar" aria-hidden="true">
        {me ? initials(me.name) : "?"}
      </span>
      <div className="user-switcher-pick">
        <label htmlFor="acting-as" className="small">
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
      </div>
      <button type="submit" className="button small">
        Switch
      </button>
    </form>
  );
}
