"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DownloadIcon, SendIcon } from "@/icons";
import { getBookingCard } from "@/lib/bookings/share";
import { renderBookingImages } from "./booking-image";

type Language = "ru" | "sr";

function Preview({ id, language }: { id: string; language: Language }) {
  const t = useTranslations("bookingShare");
  const [pages, setPages] = useState<{ file: File; url: string }[]>([]);
  const [failed, setFailed] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    let active = true;
    const urls: string[] = [];
    async function prepare() {
      const data = await getBookingCard(id);
      if (!active) return;
      if (!data) throw new Error("Booking unavailable");
      const files = await renderBookingImages(data, t.raw(language));
      if (!active) return;
      setPages(
        files.map((file) => {
          const url = URL.createObjectURL(file);
          urls.push(url);
          return { file, url };
        }),
      );
    }
    prepare().catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [id, language, t]);

  if (failed) return <p role="alert">{t("failed")}</p>;
  if (!pages.length) return <p role="status">{t("loading")}</p>;
  const files = pages.map(({ file }) => file);
  const canShare = navigator.canShare?.({ files });

  async function share() {
    setSharing(true);
    try {
      await navigator.share({ files });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setFallback(true);
    } finally {
      setSharing(false);
    }
  }

  return (
    <>
      <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain">
        {pages.map(({ file, url }, index) => (
          <div key={url} className="space-y-2">
            {/* Blob URLs are local to this preview and cannot use the image optimizer. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={t("preview") + " " + (index + 1)}
              className="w-full rounded-xl border border-divider"
            />
            {pages.length > 1 && (
              <a
                href={url}
                download={file.name}
                className={buttonVariants({ variant: "outline" })}
              >
                <DownloadIcon /> {t("download")} · {index + 1}/{pages.length}
              </a>
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {canShare && (
          <Button type="button" disabled={sharing} onClick={share}>
            <SendIcon /> {t("share")}
          </Button>
        )}
        {pages.length === 1 && (
          <a
            href={pages[0].url}
            download={pages[0].file.name}
            className={buttonVariants({
              variant: canShare ? "outline" : "default",
            })}
          >
            <DownloadIcon /> {t("download")}
          </a>
        )}
        {(!canShare || fallback) && (
          <p role="status" className="text-xs">
            {t("fallback")}
          </p>
        )}
      </div>
    </>
  );
}

export default function ShareBooking({ id }: { id: string }) {
  const t = useTranslations("bookingShare");
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<Language>("ru");
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <SendIcon /> {t("button")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[90dvh] flex-col gap-3 overflow-hidden p-4 dark:bg-surface">
          <DialogHeader className="pe-8">
            <DialogTitle>{t("button")}</DialogTitle>
            <DialogDescription>{t("info")}</DialogDescription>
          </DialogHeader>
          <div role="group" aria-label={t("language")} className="flex gap-2">
            {(["ru", "sr"] as const).map((value) => (
              <Button
                key={value}
                type="button"
                size="sm"
                aria-pressed={language === value}
                variant={language === value ? "default" : "outline"}
                onClick={() => setLanguage(value)}
              >
                {value === "ru" ? "Русский" : "Srpski"}
              </Button>
            ))}
          </div>
          {open && <Preview key={language} id={id} language={language} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
