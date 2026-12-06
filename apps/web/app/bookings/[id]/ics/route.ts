import { callApi } from "@/lib/api";
import { currentUserId } from "@/lib/session";

// GET /bookings/:id/ics → calendar file for one of the current demo user's bookings
export async function GET(_request: Request, context: RouteContext<"/bookings/[id]/ics">) {
  const { id } = await context.params;
  const result = await callApi<string>("GET", `/bookings/${encodeURIComponent(id)}/ics`, { userId: await currentUserId() });
  if (!result.ok) return new Response("Booking not found", { status: result.status === 403 ? 404 : result.status });
  return new Response(result.body, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": result.headers.get("content-disposition") ?? 'attachment; filename="booking.ics"',
      "cache-control": "no-store",
    },
  });
}
