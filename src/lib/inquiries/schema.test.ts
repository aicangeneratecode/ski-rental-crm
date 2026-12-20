import assert from "node:assert/strict";
import test from "node:test";
import { inquiry, trusted, transition } from "./schema";
test("website intake is authenticated and never takes booking or payment fields", () => {
  const secret = "s".repeat(48);
  assert.ok(trusted("Bearer " + secret, secret));
  assert.ok(!trusted("Bearer " + secret, "x".repeat(48)));
  assert.ok(!trusted(null, undefined));
  const valid = {
    id: "a".repeat(64),
    lang: "ru",
    total: 5000,
    pickup: "2027-01-01",
    drop: "2027-01-02",
    summary: "Test",
  };
  assert.ok(inquiry.safeParse(valid).success);
  for (const patch of [
    { total: -1 },
    { paid: true },
    { status: "RESERVED" },
    { drop: "2026-12-01" },
    { pickup: "2026-02-31" },
    { summary: "" },
  ])
    assert.ok(!inquiry.safeParse({ ...valid, ...patch }).success);
  assert.ok(
    transition.safeParse({ id: valid.id, version: "1", action: "close" })
      .success,
  );
  assert.ok(
    !transition.safeParse({ id: valid.id, version: 0, action: "confirm" })
      .success,
  );
});
