"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

type Photo = { id: string } | null | undefined;

export function BookingPhoto({
  photo,
  compact = false,
  preview,
}: {
  photo?: Photo;
  compact?: boolean;
  preview?: string;
}) {
  const t = useTranslations("bookingPhoto");
  const [open, setOpen] = useState(false);
  const src = preview || (photo && "/bookings/photo/" + photo.id);
  if (!src) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`relative block shrink-0 cursor-zoom-in overflow-hidden rounded-xl border border-divider bg-black/5 hover:border-brand-500 ${compact ? "size-11" : "h-40 w-full max-w-xs"}`}
      >
        <Image
          unoptimized
          fill
          src={src}
          alt={t("preview")}
          className={compact ? "object-cover" : "object-contain"}
        />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogTitle>{t("preview")}</DialogTitle>
          {open && (
            <div className="relative h-[70dvh]">
              <Image
                unoptimized
                fill
                src={src}
                alt={t("preview")}
                className="object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

// Re-encode the pixels without camera metadata and keep the action below 1 MB.
async function compressPhoto(file: File) {
  if (file.size > 25 * 1024 * 1024 || file.type === "image/svg+xml")
    throw new Error("Invalid photo");
  const url = URL.createObjectURL(file);
  try {
    const image = new window.Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    for (const edge of [1600, 1280, 960, 640]) {
      const scale = Math.min(
        1,
        edge / Math.max(image.naturalWidth, image.naturalHeight),
      );
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.fillStyle = "white";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const jpeg = canvas.toDataURL("image/jpeg", 0.82);
      if (
        jpeg.startsWith("data:image/jpeg;base64,/9j/") &&
        jpeg.length <= 560000
      ) {
        return jpeg.split(",")[1];
      }
    }
    throw new Error("Photo too large");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function BookingPhotoInput({
  photo,
  value,
  busy,
  setBusy,
  onChange,
}: {
  photo: Photo;
  value?: string | null;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  onChange: (jpeg: string | null) => void;
}) {
  const t = useTranslations("bookingPhoto");
  const input = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);
  const present = value === undefined ? !!photo : !!value;
  async function select(file: File) {
    setBusy(true);
    setFailed(false);
    try {
      onChange(await compressPhoto(file));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2">
      {present && (
        <BookingPhoto
          photo={photo}
          preview={value ? "data:image/jpeg;base64," + value : undefined}
        />
      )}
      <input
        hidden
        ref={input}
        type="file"
        accept="image/*"
        disabled={busy}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void select(file);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {t(busy ? "busy" : present ? "replace" : "add")}
        </Button>
        {present && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              setFailed(false);
              onChange(null);
            }}
          >
            {t("remove")}
          </Button>
        )}
      </div>
      {failed && (
        <p role="alert" className="text-sm text-red-500">
          {t("error")}
        </p>
      )}
    </div>
  );
}
