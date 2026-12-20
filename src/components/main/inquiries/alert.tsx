"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { InboxIcon } from "@/icons";
export default function InquiryAlert() {
  const [count, setCount] = useState(0);
  const path = usePathname(),
    t = useTranslations("inquiries");
  useEffect(() => {
    if (path === "/inquiries") return;
    const controller = new AbortController();
    async function refresh() {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/web-inquiries", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (res.ok) setCount((await res.json()).count);
      } catch {
        /* The next scheduled check retries transient errors. */
      }
    }
    void refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      controller.abort();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [path]);
  if (!count || path === "/inquiries") return null;
  return (
    <div role="status" className="mb-4">
      <Link
        href="/inquiries"
        className="flex items-center gap-3 rounded-xl bg-orange-100 p-4 font-semibold text-orange-950 dark:bg-orange-950 dark:text-orange-100"
      >
        <InboxIcon className="size-5" />
        {t("pending", { count })}
      </Link>
    </div>
  );
}
