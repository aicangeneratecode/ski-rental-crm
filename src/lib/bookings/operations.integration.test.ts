import "dotenv/config";

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import { getDb } from "@/lib/db";
import { createBookingRecord, BookingError } from "./repository";
import { changeBookingStatusRecord, StatusChangeError } from "./status-repository";
import { setBookingArchivedRecord, ArchiveBookingError } from "./archive-repository";
import { savePaymentRecord, PaymentOperationError } from "@/lib/payments/repository";
import { recordEquipmentInspection } from "@/lib/equipment/maintenance-repository";
import { purgeBooking, PurgeError } from "./permanent-delete-repository";

test("real PostgreSQL: create, issue, payment history, return, archive and restore", {
  skip: process.env.CI_TEST_DATABASE_URL !== "1",
}, async () => {
  const db = getDb();
  const token = randomUUID();
  const actorId = "ci-" + token;
  const equipmentCode = "CI" + token.slice(0, 12).replace(/-/g, "").toUpperCase();
  const bookingIds: string[] = [];
  let customerId: string | undefined;
  let equipmentId: string | undefined;

  try {
    await db.user.create({ data: {
      id: actorId, name: "Database test user", email: token + "@example.invalid", emailVerified: true,
    } });
    const customer = await db.customer.create({ data: {
      name: "Database test client", phone: "", email: "", notes: "",
    } });
    customerId = customer.id;
    const item = await db.equipment.create({ data: {
      code: equipmentCode, name: "Test ski", size: "170", tariff: "ski-premium",
      status: "READY", dailyRate: 2000, notes: "",
    } });
    equipmentId = item.id;

    const values = {
      customerId: customer.id,
      startDate: "2027-01-10",
      endDate: "2027-01-11",
      travelDay: false,
      discountPercent: 0,
      discountFixed: 0,
      notes: "",
      items: [{ equipmentId: item.id, complimentary: false }],
    };
    const bookingId = await createBookingRecord(values, actorId);
    bookingIds.push(bookingId);

    let booking = await db.booking.findUniqueOrThrow({ where: { id: bookingId } });
    assert.equal(booking.status, "RESERVED");
    assert.equal(booking.total, 4000);
    assert.equal(booking.version, 1);

    await assert.rejects(
      changeBookingStatusRecord(bookingId, 1, "issue", actorId, "2027-01-08"),
      (error: unknown) => error instanceof StatusChangeError && error.code === "outsideDates",
    );
    await assert.rejects(
      changeBookingStatusRecord(bookingId, 1, "issue", actorId, "2027-01-09"),
      (error: unknown) => error instanceof StatusChangeError && error.code === "earlyReasonRequired",
    );
    assert.equal((await db.booking.findUniqueOrThrow({ where: { id: bookingId } })).status, "RESERVED");

    await changeBookingStatusRecord(bookingId, 1, "issue", actorId, values.startDate, "", 4000);
    booking = await db.booking.findUniqueOrThrow({ where: { id: bookingId } });
    assert.equal(booking.status, "ISSUED");
    assert.equal(booking.version, 2);

    await assert.rejects(
      createBookingRecord(values, actorId),
      (error: unknown) => error instanceof BookingError && error.code === "datesUnavailable",
    );
    const payment = {
      bookingId,
      version: 2,
      requestId: randomUUID(),
      kind: "PAYMENT" as const,
      method: "CASH" as const,
      amount: 2000,
      note: "integration test",
    };
    const paymentId = await savePaymentRecord(payment, actorId);
    // A repeated network request must not charge a client twice.
    assert.equal(await savePaymentRecord(payment, actorId), paymentId);
    assert.equal(await db.payment.count({ where: { bookingId } }), 1);
    await assert.rejects(
      savePaymentRecord({ ...payment, requestId: randomUUID(), version: 3, amount: 3000 }, actorId),
      (error: unknown) => error instanceof PaymentOperationError && error.code === "overpayment",
    );
    await assert.rejects(
      savePaymentRecord({ ...payment, requestId: randomUUID(), version: 3, kind: "REFUND", amount: 3000 }, actorId),
      (error: unknown) => error instanceof PaymentOperationError && error.code === "refundTooLarge",
    );

    await changeBookingStatusRecord(bookingId, 3, "return", actorId, values.endDate);
    booking = await db.booking.findUniqueOrThrow({ where: { id: bookingId } });
    assert.equal(booking.status, "RETURNED");
    assert.equal(booking.version, 4);

    await setBookingArchivedRecord(bookingId, 4, "archive", actorId);
    booking = await db.booking.findUniqueOrThrow({ where: { id: bookingId } });
    assert.ok(booking.archivedAt);
    assert.equal(booking.version, 5);
    assert.equal(await db.payment.count({ where: { bookingId } }), 1);
    await assert.rejects(
      setBookingArchivedRecord(bookingId, 4, "archive", actorId),
      (error: unknown) => error instanceof ArchiveBookingError && error.code === "conflict",
    );

    await setBookingArchivedRecord(bookingId, 5, "restore", actorId);
    booking = await db.booking.findUniqueOrThrow({ where: { id: bookingId } });
    assert.equal(booking.archivedAt, null);
    assert.equal(booking.version, 6);
    assert.deepEqual(
      (await db.bookingEvent.findMany({
        where: { bookingId }, orderBy: { bookingVersion: "asc" }, select: { kind: true },
      })).map((event) => event.kind),
      ["CREATED", "ISSUED", "RETURNED", "ARCHIVED", "RESTORED"],
    );
    assert.equal(await db.payment.count({ where: { bookingId } }), 1);

    const itemAfterReturn = await db.equipment.findUniqueOrThrow({ where: { id: item.id } });
    assert.equal(itemAfterReturn.status, "READY");
    await recordEquipmentInspection({equipmentId:item.id,version:itemAfterReturn.version,kind:"INSPECTION",condition:"OK",note:"Проверено после возврата"},actorId);
    await assert.rejects(
      purgeBooking(bookingId, 6),
      (error: unknown) => error instanceof PurgeError && error.code === "notArchived",
    );
    await setBookingArchivedRecord(bookingId, 6, "archive", actorId);
    await assert.rejects(
      purgeBooking(bookingId, 6),
      (error: unknown) => error instanceof PurgeError && error.code === "conflict",
    );
    await purgeBooking(bookingId, 7);
    assert.equal(await db.booking.count({ where: { id: bookingId } }), 0);
    assert.equal(await db.payment.count({ where: { bookingId } }), 0);
    assert.equal(await db.bookingEvent.count({ where: { bookingId } }), 0);
    assert.equal(await db.bookingItem.count({ where: { bookingId } }), 0);
    assert.equal(await db.equipmentMaintenance.count({ where: { bookingId } }), 0);
    assert.ok(await db.equipmentMaintenance.count({ where: { equipmentId: item.id } }) >= 3);
    const reserved = await createBookingRecord(values, actorId);
    bookingIds.push(reserved);
    await assert.rejects(
      purgeBooking(reserved, 1),
      (error: unknown) => error instanceof PurgeError && error.code === "notArchived",
    );
    await assert.rejects(
      setBookingArchivedRecord(reserved, 1, "archive", actorId),
      (error: unknown) => error instanceof ArchiveBookingError && error.code === "activeBooking",
    );
    await changeBookingStatusRecord(reserved, 1, "cancel", actorId, values.startDate);
    await setBookingArchivedRecord(reserved, 2, "archive", actorId);
    assert.ok((await db.booking.findUniqueOrThrow({ where: { id: reserved } })).archivedAt);

    // Early issue is a distinct, auditable exception limited to one calendar day.
    const early = await createBookingRecord({
      ...values, startDate: "2027-02-10", endDate: "2027-02-11",
    }, actorId);
    bookingIds.push(early);
    await changeBookingStatusRecord(
      early, 1, "issue", actorId, "2027-02-09",
      "Клиент уезжает на гору вечером", 1500, "CARD",
    );
    const collected = await db.payment.findMany({
      where: { bookingId: early }, select: { amount: true, method: true },
    });
    assert.deepEqual(collected, [{ amount: 2500, method: "CARD" }]);
    const earlyEvent = await db.bookingEvent.findFirstOrThrow({
      where: { bookingId: early, kind: "ISSUED" }, select: { details: true },
    });
    assert.match(earlyEvent.details, /Досрочная выдача/);
    assert.match(earlyEvent.details, /Клиент уезжает/);
    await assert.rejects(purgeBooking(early, 1), (error: unknown) =>
      error instanceof PurgeError && error.code === "conflict");
    await purgeBooking(early, 2);
    assert.equal(await db.payment.count({ where: { bookingId: early } }), 0);
    assert.equal(await db.bookingItem.count({ where: { bookingId: early } }), 0);
    assert.equal(await db.booking.count({ where: { id: early } }), 0);

    const missed = await createBookingRecord(values, actorId);
    bookingIds.push(missed);
    await assert.rejects(
      changeBookingStatusRecord(missed, 1, "complete", actorId, values.endDate, "", 0, "TRANSFER", values.startDate),
      (error: unknown) => error instanceof StatusChangeError && error.code === "outsideDates",
    );
    await savePaymentRecord({
      bookingId: missed, version: 1, requestId: randomUUID(),
      kind: "PAYMENT", amount: 1000, method: "CASH", note: "",
    }, actorId);
    const close = () => changeBookingStatusRecord(
      missed, 2, "complete", actorId, "2027-01-15", "", 500, "TRANSFER", values.startDate,
    );
    await close();
    await assert.rejects(close(), (error: unknown) =>
      error instanceof StatusChangeError && error.code === "conflict");
    const closed = await db.booking.findUniqueOrThrow({
      where: { id: missed }, include: { payments: true },
    });
    assert.equal(closed.status, "RETURNED");
    assert.equal(closed.payments.length, 2);
    const paid = closed.payments.find(payment => payment.method === "TRANSFER");
    assert.equal(paid?.amount, 2500);
    assert.equal(paid?.createdAt.toISOString().slice(0, 10), values.startDate);
  } finally {
    if (bookingIds.length) {
      await db.payment.deleteMany({ where: { bookingId: { in: bookingIds } } });
      await db.bookingEvent.deleteMany({ where: { bookingId: { in: bookingIds } } });
      await db.bookingItem.deleteMany({ where: { bookingId: { in: bookingIds } } });
      await db.booking.deleteMany({ where: { id: { in: bookingIds } } });
    }
    if (equipmentId) {
      await db.equipmentMaintenance.deleteMany({ where: { equipmentId } });
      await db.equipment.deleteMany({ where: { id: equipmentId } });
    }
    if (customerId) await db.customer.deleteMany({ where: { id: customerId } });
    await db.user.deleteMany({ where: { id: actorId } });
    await db.$disconnect();
  }
});

test("numbered equipment: overdue handover requires actual return and preserves service holds", {
  skip: process.env.CI_TEST_DATABASE_URL !== "1",
}, async () => {
  const db = getDb();
  const token = randomUUID();
  const actorId = "custody-" + token;
  const bookingIds: string[] = [];
  let customerId: string | undefined;
  let equipmentId: string | undefined;
  try {
    await db.user.create({ data: {
      id: actorId, name: "Custody test", email: token + "@example.invalid",
    } });
    const customer = await db.customer.create({ data: {
      name: "Custody test client", phone: "",
    } });
    customerId = customer.id;
    const board = await db.equipment.create({ data: {
      code: "C" + token.slice(0, 12), name: "Synthetic board",
      size: "155", tariff: "board-premium", dailyRate: 2000, status: "READY",
    } });
    equipmentId = board.id;
    const values = {
      customerId: customer.id, travelDay: false, discountPercent: 0,
      discountFixed: 0, notes: "",
      items: [{ equipmentId: board.id, complimentary: false }],
    };
    const prior = await createBookingRecord({
      ...values, startDate: "2027-01-10", endDate: "2027-01-11",
    }, actorId);
    bookingIds.push(prior);
    const next = await createBookingRecord({
      ...values, startDate: "2027-01-12", endDate: "2027-01-14",
    }, actorId);
    bookingIds.push(next);
    await changeBookingStatusRecord(prior, 1, "issue", actorId, "2027-01-10");

    const assertBlocked = async (today: string, errorCode: string, actualDate?: string) => {
      await assert.rejects(
        changeBookingStatusRecord(next, 1, "issue", actorId, today, "", 0, "CASH", actualDate),
        (error: unknown) => error instanceof StatusChangeError && error.code === errorCode,
      );
      const unchanged = await db.booking.findUniqueOrThrow({ where: { id: next } });
      assert.equal(unchanged.status, "RESERVED");
      assert.equal(unchanged.version, 1);
      assert.equal(await db.payment.count({ where: { bookingId: next } }), 0);
      assert.equal(await db.equipmentMaintenance.count({ where: { bookingId: next } }), 0);
      assert.equal(await db.bookingEvent.count({ where: { bookingId: next } }), 1);
    };

    // An overdue date is not a return, even when entering yesterday's handover.
    await assertBlocked("2027-01-12", "stillIssued");
    await assertBlocked("2027-01-15", "stillIssued", "2027-01-12");

    // An unrelated check-in cannot clear this booking's outstanding custody.
    await db.equipmentMaintenance.create({ data: {
      equipmentId: board.id, actorId, bookingId: randomUUID(), kind: "CHECK_IN",
      createdAt: new Date(Date.now() + 60_000),
    } });
    await assertBlocked("2027-01-12", "stillIssued");

    // Only the genuine return releases the item. The service hold stays in place
    // even if a reservation is waiting or staff enter a historical date.
    await changeBookingStatusRecord(prior, 2, "return", actorId, "2027-01-15", "", 0, "CASH", "2027-01-11");
    await recordEquipmentInspection({
      equipmentId: board.id, version: board.version, kind: "DAMAGE",
      condition: "NEEDS_SERVICE", note: "Synthetic maintenance hold",
    }, actorId);
    await assertBlocked("2027-01-12", "equipmentUnavailable");
    await assertBlocked("2027-01-15", "equipmentUnavailable", "2027-01-12");
    const onService = await db.equipment.findUniqueOrThrow({ where: { id: board.id } });
    assert.equal(onService.status, "MAINTENANCE");
    await recordEquipmentInspection({
      equipmentId: board.id, version: onService.version, kind: "SERVICE",
      condition: "OK", note: "Synthetic service complete",
    }, actorId);

    // Backdated recording remains available after an actual, serviceable return.
    await changeBookingStatusRecord(next, 1, "issue", actorId, "2027-01-15", "", 0, "CASH", "2027-01-12");
    assert.equal((await db.booking.findUniqueOrThrow({ where: { id: next } })).status, "ISSUED");
    assert.equal(await db.payment.count({ where: { bookingId: next } }), 1);
    assert.equal(await db.equipmentMaintenance.count({ where: { bookingId: next, kind: "CHECK_OUT" } }), 1);
    await changeBookingStatusRecord(next, 2, "return", actorId, "2027-01-15", "", 0, "CASH", "2027-01-14");
    assert.equal((await db.booking.findUniqueOrThrow({ where: { id: next } })).status, "RETURNED");
  } finally {
    if (bookingIds.length) {
      await db.payment.deleteMany({ where: { bookingId: { in: bookingIds } } });
      await db.bookingEvent.deleteMany({ where: { bookingId: { in: bookingIds } } });
      await db.bookingItem.deleteMany({ where: { bookingId: { in: bookingIds } } });
      await db.booking.deleteMany({ where: { id: { in: bookingIds } } });
    }
    if (equipmentId) {
      await db.equipmentMaintenance.deleteMany({ where: { equipmentId } });
      await db.equipment.deleteMany({ where: { id: equipmentId } });
    }
    if (customerId) await db.customer.deleteMany({ where: { id: customerId } });
    await db.user.deleteMany({ where: { id: actorId } });
    await db.$disconnect();
  }
});
