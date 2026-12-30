import { getTariff } from "@/lib/equipment/tariffs";
import { bookingLineTotals, fixedDiscountFor } from "@/lib/bookings/pricing";
import type { getBookingCard } from "@/lib/bookings/share";
import { formatBookingDate } from "@/lib/bookings/types";
import type messages from "@/messages/ru.json";

type Card = NonNullable<Awaited<ReturnType<typeof getBookingCard>>>;
export type CardLabels = typeof messages.bookingShare.ru;

async function loadImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

const ink = "#142134";
const muted = "#526279";
const orange = "#ff8525";
const white = "#ffffff";
const money = (amount: number) => amount.toLocaleString("ru-RU") + " RSD";

export async function renderBookingImages(card: Card, labels: CardLabels) {
  const [mountain, logo] = await Promise.all([
    loadImage("/alpine-night.webp"),
    loadImage("/topride-mark.svg"),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  const ctx = context;

  function font(size: number, bold = false) {
    ctx.font = (bold ? "700 " : "400 ") + size + "px Arial, sans-serif";
  }

  function text(
    value: string,
    x: number,
    y: number,
    size: number,
    color = ink,
    bold = false,
    right = false,
    maxWidth = 952,
  ) {
    font(size, bold);
    ctx.fillStyle = color;
    ctx.textAlign = right ? "right" : "left";
    ctx.fillText(value, x, y, maxWidth);
  }

  function lines(value: string, width: number, size: number, bold = false) {
    font(size, bold);
    const result: string[] = [];
    let line = "";
    for (const word of value.trim().split(/\s+/)) {
      if (line && ctx.measureText(line + " " + word).width > width) {
        result.push(line);
        line = "";
      }
      if (line) line += " ";
      for (const char of word) {
        if (ctx.measureText(line + char).width > width) {
          result.push(line);
          line = "";
        }
        line += char;
      }
    }
    return [...result, line];
  }

  const name = lines(card.name, 952, 46, true);
  const contacts = lines(card.address + "   ·   " + card.phone, 952, 30);
  const totals = bookingLineTotals(card.items.map(item => item.amount), card.total);
  const rows = card.items.map((item, index) => {
    const title = lines(item.equipmentName, 620, 36, true);
    const size = item.equipment.size.trim();
    const tariff = getTariff(item.equipment.tariff);
    // Wrist guards share a tariff with other protective gear.
    const category = /^wrist (protector|guard)s?$/i.test(item.equipmentName.trim())
      ? labels.categories.wrist
      : labels.categories[tariff?.code ?? "other"];
    const detail = lines(
      [
        category,
        size && !/^(не указан[ао]?|[-—–])$/i.test(size) ? labels.size + " " + size : "",
        labels.quantity + " " + item.quantity,
      ]
        .filter(Boolean)
        .join("   ·   "),
      952,
      29,
    );
    return {
      title,
      detail,
      price: item.complimentary ? labels.free : money(totals[index]),
      height: 36 + title.length * 44 + detail.length * 36,
    };
  });

  // Render the entire booking as one continuous, vertically sized PNG.
  const tableTop = 598 + name.length * 54 + (card.travelDay ? 48 : 0);
  const tableEnd = tableTop + rows.reduce((sum, row) => sum + row.height, 0);
  const showBalance = card.status !== "CANCELLED" && card.paid !== 0;
  // The travel day is already excluded from subtotal. Other free days are included.
  const freeDays = card.discountDays + Number(card.travelDay);
  const dailyCost = card.subtotal / Math.max(1, card.paidDays + card.discountDays);
  const original = card.subtotal + (card.travelDay ? dailyCost : 0);
  const daySavings = dailyCost * freeDays;
  const discount = card.discountAmount - dailyCost * card.discountDays;
  const breakdown: [string, string][] = [];
  if (original > card.total) {
    breakdown.push([labels.original, money(original)]);
    if (daySavings > 0) {
      breakdown.push([labels.freeDays + " (" + freeDays + ")", "−" + money(daySavings)]);
    }
    if (discount > 0) {
      const fixed = fixedDiscountFor(card);
      const rate = card.discountPercent
        ? card.discountPercent + "%" + (fixed > 0 ? " + " + money(fixed) : "")
        : ((discount / (original - daySavings)) * 100).toLocaleString("ru-RU", {
            maximumFractionDigits: 2,
          }) + "%";
      breakdown.push([labels.discount + " (" + rate + ")", "−" + money(discount)]);
    }
    if (daySavings > 0 && discount > 0) {
      breakdown.push([labels.saved, money(original - card.total)]);
    }
  }
  const summary = 130 + breakdown.length * 52 + (showBalance ? 58 : 0);
  canvas.height = tableEnd + summary + 78 + contacts.length * 39;

  ctx.fillStyle = white;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(mountain, 0, 0, 1080, 360);
  const shade = ctx.createLinearGradient(0, 0, 0, 360);
  shade.addColorStop(0, "rgba(6,14,25,.46)");
  shade.addColorStop(0.42, "rgba(6,14,25,.08)");
  shade.addColorStop(1, "#0e1b2d");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1080, 360);
  ctx.drawImage(logo, 56, 40, 108, 108);
  text("TOP RIDE", 186, 93, 45, white, true);
  text("B E O G R A D", 188, 130, 23, white, true);
  text("#" + card.reference, 1016, 101, 35, white, true, true);
  text(labels.title, 64, 306, 58, white, true);
  text(labels[card.status], 1016, 303, 34, orange, true, true);
  ctx.fillStyle = orange;
  ctx.fillRect(0, 352, 1080, 8);

  name.forEach((line, i) => text(line, 64, 426 + i * 54, 46, ink, true));
  const dateY = tableTop - 155 - (card.travelDay ? 48 : 0);
  text(labels.pickup, 64, dateY, 27, muted);
  text(labels.return, 422, dateY, 27, muted);
  text(labels.days, 1016, dateY, 27, muted, false, true);
  text(formatBookingDate(card.start), 64, dateY + 51, 42, ink, true);
  text(formatBookingDate(card.end), 422, dateY + 51, 42, ink, true);
  text(String(card.paidDays), 1016, dateY + 51, 42, ink, true, true);
  if (card.travelDay) text(labels.travel, 64, dateY + 101, 29, muted);

  ctx.fillStyle = "#eef2f6";
  ctx.fillRect(0, tableTop - 66, 1080, 66);
  text(labels.gear, 64, tableTop - 22, 29, muted, true);
  text(breakdown.length ? labels.finalAmount : labels.amount, 1016, tableTop - 22, 29, muted, true, true);

  let y = tableTop;
  for (const row of rows) {
    text(row.price, 1016, y + 50, 33, ink, true, true, 316);
    for (const line of row.title) {
      text(line, 64, y + 50, 36, ink, true);
      y += 44;
    }
    for (const line of row.detail) {
      text(line, 64, y + 45, 29, muted);
      y += 36;
    }
    y += 36;
    ctx.fillStyle = "#e2e7ef";
    ctx.fillRect(64, y - 2, 952, 2);
  }

  ctx.fillStyle = ink;
  ctx.fillRect(0, y, 1080, summary);
  for (const [label, value] of breakdown) {
    text(label, 64, y + 57, 31, white, false, false, 600);
    text(value, 1016, y + 57, 31, white, true, true, 336);
    y += 52;
  }
  text(labels.total, 64, y + 82, 43, white, true);
  text(money(card.total), 1016, y + 84, 54, orange, true, true);
  if (showBalance) {
    const balance = card.total - card.paid;
    text(labels.paid + " " + money(card.paid), 64, y + 144, 31, white, false, false, 462);
    text(
      (balance < 0 ? labels.credit : labels.balance) +
        " " +
        money(Math.abs(balance)),
      1016,
      y + 144,
      31,
      white,
      true,
      true,
      462,
    );
  }

  contacts.forEach((line, i) =>
    text(line, 64, tableEnd + summary + 67 + i * 39, 30, muted),
  );
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error("PNG export failed");
  const files = [
    new File([blob], `TopRide-${card.reference}.png`, {
      type: blob.type,
    }),
  ];
  return files;
}
