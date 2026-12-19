import { z } from "zod";
import { getDb } from "@/lib/db";
import { getStaffSession } from "@/lib/require-staff";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await getStaffSession())) return new Response(null, { status: 401 });
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  const photo = await getDb().bookingPhoto.findUnique({
    where: { id },
    select: { jpeg: true },
  });
  if (!photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(photo.jpeg), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
