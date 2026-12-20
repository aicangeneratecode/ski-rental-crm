import { getDb } from "@/lib/db";
import { getStaffSession } from "@/lib/require-staff";
import { inquiry, trusted } from "@/lib/inquiries/schema";
import { getBelgradeDate } from "@/lib/bookings/today";

export async function POST(request: Request) {
  if (
    !trusted(
      request.headers.get("authorization"),
      process.env.TOPRIDE_INBOX_TOKEN,
    )
  )
    return new Response(null, { status: 401 });
  if (
    !request.headers.get("content-type")?.includes("application/json") ||
    Number(request.headers.get("content-length")) > 48000
  )
    return new Response(null, { status: 400 });
  const data = inquiry.safeParse(await request.json().catch(() => null));
  if (!data.success || data.data.pickup < getBelgradeDate())
    return new Response(null, { status: 400 });
  try {
    const result = await getDb().webInquiry.createMany({
      data: [data.data],
      skipDuplicates: true,
    });
    return Response.json({ ok: true, created: result.count === 1 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
export async function GET() {
  if (!(await getStaffSession())) return new Response(null, { status: 401 });
  const count = await getDb().webInquiry.count({ where: { handledAt: null } });
  return Response.json(
    { count },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
