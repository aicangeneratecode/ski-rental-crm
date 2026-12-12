import {cookies} from "next/headers";
import AppLayout from "@/layout/app-layout";
import { requireStaff } from "@/lib/require-staff";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireStaff();
  const open = (await cookies()).get("sidebar_state")?.value !== "false";

  return <AppLayout name={session!.user.name} open={open}>{children}</AppLayout>;
}