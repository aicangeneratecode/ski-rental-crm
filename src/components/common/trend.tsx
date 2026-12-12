"use client";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/context/theme-context";
import { formatRsd } from "@/lib/equipment/tariffs";
import { formatBookingDate } from "@/lib/bookings/types";

interface Props {
  points: { day: string; value: number; end?: string; detail?: string }[];
  label: string;
  money: boolean;
}

export default function Trend({ points, label, money }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const { theme } = useTheme();
  const index =
    !points.length || cursor === null
      ? null
      : Math.min(cursor, points.length - 1);
  const active = index === null ? null : points[index];
  const values = points.map((p) => p.value);
  const high = Math.max(0, ...values),
    low = Math.min(0, ...values);
  const span = Math.max(1, high - low);
  const power = 10 ** Math.floor(Math.log10(span / 4));
  const step = Math.max(1, Math.ceil(span / 4 / power) * power);
  const top = Math.max(Math.ceil(high / step) * step, low === 0 ? step : 0),
    bottom = Math.floor(low / step) * step;
  const ticks = Array.from(
    { length: (top - bottom) / step + 1 },
    (_, i) => top - i * step,
  );
  const compact = new Intl.NumberFormat("ru", {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    function paint() {
      if (!node || !ctx) return;
      const { width: w, height: h } = node.getBoundingClientRect();
      if (!w || !h) return;
      const scale = window.devicePixelRatio || 1;
      node.width = Math.round(w * scale);
      node.height = Math.round(h * scale);
      ctx.scale(scale, scale);
      const x = (i: number) =>
        points.length === 1 ? w / 2 : 5 + (i * (w - 10)) / (points.length - 1);
      const y = (n: number) => 6 + ((top - n) / (top - bottom)) * (h - 12);
      const style = getComputedStyle(node);
      const ink = style
        .getPropertyValue(
          theme === "dark" ? "--color-brand-500" : "--color-brand-700",
        )
        .trim();
      ctx.lineWidth = 1;
      ctx.strokeStyle = style.getPropertyValue("--tr-line");
      for (let n = bottom; n <= top; n += step) {
        ctx.setLineDash(n === 0 ? [] : [4, 4]);
        ctx.beginPath();
        ctx.moveTo(0, y(n));
        ctx.lineTo(w, y(n));
        ctx.stroke();
      }
      ctx.setLineDash([]);
      const line = new Path2D();
      points.forEach((p, i) => {
        if (i === 0) line.moveTo(x(i), y(p.value));
        else line.lineTo(x(i), y(p.value));
      });
      const fill = new Path2D(line);
      fill.lineTo(x(points.length - 1), y(0));
      fill.lineTo(x(0), y(0));
      fill.closePath();
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, ink + "42");
      grad.addColorStop(1, ink + "03");
      ctx.fillStyle = grad;
      ctx.fill(fill);
      ctx.strokeStyle = ink;
      ctx.lineJoin = "round";
      ctx.lineWidth = 2.5;
      ctx.stroke(line);
      if (index !== null) {
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x(index), 6);
        ctx.lineTo(x(index), h - 6);
        ctx.stroke();
      }
      points.forEach((p, i) => {
        if (points.length > 14 && index !== i && i !== points.length - 1)
          return;
        ctx.beginPath();
        ctx.arc(x(i), y(p.value), index === i ? 4 : 3, 0, Math.PI * 2);
        ctx.fillStyle = style.getPropertyValue("--tr-surface");
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    }
    const observer = new ResizeObserver(paint);
    observer.observe(node);
    paint();
    return () => observer.disconnect();
  }, [points, theme, index, top, bottom, step]);
  if (!points.length) return null;
  const format = (n: number) => (money ? formatRsd(n) : String(n));
  const caption =
    active?.detail ??
    (active
      ? formatBookingDate(active.day) + " · " + format(active.value)
      : "");
  const labels = points.length === 7 ? 4 : Math.min(5, points.length);
  return (
    <div className="mt-4 grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 text-xs text-gray-500">
      <div aria-hidden className="flex flex-col justify-between text-end">
        {ticks.map((n) => (
          <span key={n}>{compact.format(n)}</span>
        ))}
      </div>
      <div className="relative">
        <canvas
          className="block h-40 w-full touch-pan-y rounded-md sm:h-48"
          ref={ref}
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={1}
          aria-valuemax={points.length}
          aria-valuenow={(index ?? points.length - 1) + 1}
          aria-valuetext={caption || format(points.at(-1)!.value)}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setCursor(
              Math.max(
                0,
                Math.round(
                  ((e.clientX - r.left) / r.width) * (points.length - 1),
                ),
              ),
            );
          }}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setCursor(
              Math.max(
                0,
                Math.round(
                  ((e.clientX - r.left) / r.width) * (points.length - 1),
                ),
              ),
            );
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") setCursor(null);
          }}
          onBlur={() => setCursor(null)}
          onKeyDown={(e) => {
            const i = index ?? points.length - 1;
            if (e.key === "ArrowRight")
              setCursor(Math.min(i + 1, points.length - 1));
            else if (e.key === "ArrowLeft") setCursor(Math.max(0, i - 1));
            else if (e.key === "Home") setCursor(0);
            else if (e.key === "End") setCursor(points.length - 1);
            else if (e.key === "Escape") setCursor(null);
            else return;
            e.preventDefault();
          }}
        />
        {active && (
          <span className="pointer-events-none absolute inset-x-0 top-1 mx-auto w-fit max-w-full rounded-lg border border-divider bg-surface px-2 py-1 text-center text-gray-900 shadow-theme-md dark:text-white">
            {caption}
          </span>
        )}
      </div>
      <div className="relative col-start-2 mx-[5px] h-4">
        {Array.from({ length: labels }, (_, i) => {
          const pointIndex = Math.round(
            (i * (points.length - 1)) / Math.max(1, labels - 1),
          );
          const p = points[pointIndex];
          const ratio =
            points.length === 1 ? 0.5 : pointIndex / (points.length - 1);
          return (
            <span
              key={p.day}
              className="absolute w-max whitespace-nowrap"
              style={{
                left: ratio * 100 + "%",
                transform:
                  "translateX(" +
                  (ratio === 0 ? 0 : ratio === 1 ? -100 : -50) +
                  "%)",
              }}
            >
              {formatBookingDate(p.day).slice(0, 5)}
            </span>
          );
        })}
      </div>
    </div>
  );
}
