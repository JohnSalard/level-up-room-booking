import { callApi } from "@/lib/api";
import { currentUserId } from "@/lib/session";

// GET /my-bookings/export → CSV of every booking of the current demo user
export async function GET() {
  const result = await callApi<string>("GET", "/me/bookings.csv", { userId: await currentUserId() });
  if (!result.ok) return new Response("Could not export your bookings", { status: result.status });
  return new Response(result.body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": result.headers.get("content-disposition") ?? 'attachment; filename="my-bookings.csv"',
      "cache-control": "no-store",
    },
  });
}
