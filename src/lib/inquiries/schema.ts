import { z } from "zod";
import { timingSafeEqual } from "node:crypto";

export function trusted(value: string | null, secret?: string) {
  if (!secret || secret.length < 32 || !value) return false;
  const supplied = Buffer.from(value),
    expected = Buffer.from("Bearer " + secret);
  return (
    supplied.length === expected.length && timingSafeEqual(supplied, expected)
  );
}

const id = z.string().regex(/^[a-f0-9]{64}$/);
export const inquiry = z
  .strictObject({
    id,
    pickup: z.iso.date(),
    drop: z.iso.date(),
    lang: z.enum(["ru", "sr", "en"]),
    total: z.number().int().positive().max(2147483647),
    summary: z
      .string()
      .trim()
      .min(1)
      .max(12000)
      .refine((s) => !s.includes("\0")),
  })
  .refine(
    (v) =>
      v.pickup <= v.drop &&
      Date.parse(v.drop) - Date.parse(v.pickup) <= 365 * 86400000,
  );

export const transition = z.strictObject({
  id,
  version: z.coerce.number().int().min(1),
  action: z.enum(["close", "reopen"]),
});
