import { getTranslations, setRequestLocale } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { Link } from "@/i18n/navigation";
import { getDb } from "@/lib/db";
import { requireStaff } from "@/lib/require-staff";
import { transition } from "@/lib/inquiries/schema";
import ComponentCard from "@/components/common/component-card";
import PageBreadcrumb from "@/components/common/page-breadcrumb";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Заявки с сайта | TopRide" };
export const dynamic = "force-dynamic";
async function handle(form: FormData) {
  "use server";
  await requireStaff();
  const input = transition.parse({
    id: form.get("id"),
    version: form.get("version"),
    action: form.get("action"),
  });
  await getDb().webInquiry.updateMany({
    where: { id: input.id, version: input.version },
    data: {
      handledAt: input.action === "close" ? new Date() : null,
      version: { increment: 1 },
    },
  });
  revalidatePath("/inquiries");
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ done?: string; page?: string }>;
}) {
  await requireStaff();
  setRequestLocale("ru");
  const t = await getTranslations("inquiries"),
    query = await searchParams,
    done = query.done === "1",
    page = Math.max(1, Math.min(10000, Math.floor(Number(query.page) || 1)));
  const href = (n: number) => "/inquiries?done=" + Number(done) + "&page=" + n;
  const rows = await getDb()
    .webInquiry.findMany({
      where: { handledAt: done ? { not: null } : null },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 21,
      skip: (page - 1) * 20,
    })
    .catch(() => null);
  return (
    <div className="space-y-5 text-gray-800 dark:text-gray-100">
      <PageBreadcrumb pageTitle={t("title")} />
      <div className="flex flex-wrap justify-between gap-4">
        <p>{t("hint")}</p>
        <Link
          className="font-semibold underline"
          href={done ? "/inquiries" : "/inquiries?done=1"}
        >
          {t(done ? "open" : "archive")}
        </Link>
      </div>
      {!rows ? (
        <p>{t("offline")}</p>
      ) : !rows.length ? (
        <p>{t("empty")}</p>
      ) : (
        rows.slice(0, 20).map((row) => (
          <ComponentCard
            key={row.id}
            title={
              row.pickup +
              " → " +
              row.drop +
              " · " +
              row.total.toLocaleString("ru-RU") +
              " RSD"
            }
            desc={
              new Intl.DateTimeFormat("ru-RU", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Europe/Belgrade",
              }).format(row.createdAt) +
              " · " +
              row.lang.toUpperCase()
            }
          >
            <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
              {row.summary}
            </p>
            <form action={handle} className="flex flex-wrap items-center gap-4">
              <input type="hidden" name="id" value={row.id} />
              <input type="hidden" name="version" value={row.version} />
              <input
                type="hidden"
                name="action"
                value={done ? "reopen" : "close"}
              />
              <Button type="submit" variant="outline">
                {t(done ? "reopen" : "close")}
              </Button>
              {!done && (
                <Link
                  className="underline"
                  href={
                    "/bookings?new=1&startDate=" +
                    row.pickup +
                    "&endDate=" +
                    row.drop
                  }
                >
                  {t("check")}
                </Link>
              )}
            </form>
          </ComponentCard>
        ))
      )}
      <div className="flex gap-5">
        {page > 1 && <Link href={href(page - 1)}>{t("prev")}</Link>}
        {rows && rows.length > 20 && (
          <Link href={href(page + 1)}>{t("next")}</Link>
        )}
      </div>
    </div>
  );
}
