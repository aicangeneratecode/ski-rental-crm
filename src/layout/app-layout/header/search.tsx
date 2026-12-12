"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SearchIcon, UsersIcon, TaskIcon } from "@/icons";
import { quickSearch } from "@/lib/bookings/quick-search";

export default function Search() {
  const t = useTranslations("crm");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{
    query: string;
    rows: Awaited<ReturnType<typeof quickSearch>> | null;
  }>();
  const term = query.trim();
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector('[role="dialog"],[role="alertdialog"]')
      ) {
        e.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (!open || term.length < 2) return;
    let current = true;
    const timer = setTimeout(() => {
      quickSearch(term)
        .then((rows) => {
          if (current) setResult({ query: term, rows });
        })
        .catch(() => {
          if (current) setResult({ query: term, rows: null });
        });
    }, 260);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [term, open]);
  function close() {
    setOpen(false);
    setQuery("");
    setResult(undefined);
  }
  return (
    <>
      <button
        type="button"
        aria-label={t("search")}
        onClick={() => setOpen(true)}
        className="flex h-10 min-w-0 items-center gap-3 rounded-xl border border-divider bg-surface px-3 text-sm text-gray-500 hover:border-brand-500 sm:w-96"
      >
        <SearchIcon className="size-5 shrink-0" />
        <span className="hidden truncate sm:block">{t("search")}</span>
        <kbd className="ms-auto hidden rounded-md border border-divider px-1.5 text-xs lg:block">
          Ctrl K
        </kbd>
      </button>
      <Dialog
        open={open}
        onOpenChange={(value) => (value ? setOpen(true) : close())}
      >
        <DialogContent>
          <DialogTitle className="pe-9">{t("search")}</DialogTitle>
          <DialogDescription>{t("type")}</DialogDescription>
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("find")}
            aria-label={t("find")}
            maxLength={80}
          />
          <div aria-live="polite">
            {term.length < 2
              ? null
              : result?.query !== term
                ? "…"
                : !result.rows
                  ? t("error")
                  : !result.rows.length
                    ? t("none")
                    : result.rows.map((r) => (
                        <Link
                          key={r.href}
                          onClick={close}
                          href={r.href}
                          prefetch={false}
                          className="flex items-center gap-3 rounded-lg p-2.5 hover:bg-gray-100 dark:hover:bg-gray-800"
                        >
                          {r.kind === "customers" ? (
                            <UsersIcon />
                          ) : (
                            <TaskIcon />
                          )}
                          <span className="min-w-0">
                            <strong className="block truncate">{r.name}</strong>
                            <span className="text-xs text-gray-500">
                              {r.info}
                            </span>
                          </span>
                        </Link>
                      ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
