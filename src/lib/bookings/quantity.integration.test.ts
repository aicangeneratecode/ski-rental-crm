import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { getDb } from "@/lib/db";
import { saveEquipmentRecord } from "@/lib/equipment/repository";
import { loadDebt, loadOverview } from "@/lib/reports/overview";
import { loadReportData } from "@/lib/reports/report-data";
import { createBookingRecord, BookingError } from "./repository";
import { updateBookingRecord } from "./update-repository";
import { rescheduleBookingRecord } from "./reschedule-repository";
import { changeBookingStatusRecord } from "./status-repository";
import { createBookingSchema } from "./schema";

test(
  "pooled inventory: quantities survive edits, moves, simultaneous issues and returns",
  {
    skip: process.env.CI_TEST_DATABASE_URL !== "1",
  },
  async () => {
    const db = getDb();
    const token = randomUUID();
    const actorId = "quantity-" + token;
    const ids: string[] = [];
    const equipmentIds: string[] = [];
    let customerId: string | undefined;
    try {
      await db.user.create({
        data: {
          id: actorId,
          name: "Quantity test",
          email: token + "@example.invalid",
        },
      });
      customerId = (
        await db.customer.create({ data: { name: "Quantity test", phone: "" } })
      ).id;
      const helmet = await db.equipment.create({
        data: {
          code: "QH" + token.slice(0, 8),
          name: "Helmet",
          size: "Все",
          tariff: "helmet",
          dailyRate: 500,
          pooled: true,
        },
      });
      equipmentIds.push(helmet.id);
      const ski = await db.equipment.create({
        data: {
          code: "QS" + token.slice(0, 8),
          name: "Ski",
          size: "170",
          tariff: "ski-premium",
          dailyRate: 2000,
        },
      });
      equipmentIds.push(ski.id);
      const values = createBookingSchema.parse({
        customerId,
        startDate: "2027-02-10",
        endDate: "2027-02-12",
        travelDay: false,
        discountPercent: 0,
        discountFixed: 0,
        notes: "",
        items: [{ equipmentId: helmet.id, complimentary: false, quantity: 2 }],
      });
      const first = await createBookingRecord(values, actorId);
      ids.push(first);
      const second = await createBookingRecord(values, actorId);
      ids.push(second);
      let booking = await db.booking.findUniqueOrThrow({
        where: { id: first },
        include: { items: true },
      });
      assert.equal(booking.total, 3000);
      assert.equal(booking.items[0].quantity, 2);
      await updateBookingRecord(
        {
          id: first,
          version: 1,
          values: { ...values, items: [{ ...values.items[0], quantity: 3 }] },
        },
        actorId,
        "2027-02-10",
      );
      await rescheduleBookingRecord(
        { id: first, version: 2, startDate: "2027-02-11" },
        actorId,
      );
      booking = await db.booking.findUniqueOrThrow({
        where: { id: first },
        include: { items: true },
      });
      assert.equal(booking.total, 4500);
      assert.equal(booking.items[0].quantity, 3);
      assert.equal(booking.endDate.toISOString().slice(0, 10), "2027-02-13");
      const modeChange = await saveEquipmentRecord({
        id: helmet.id,
        version: helmet.version,
        values: {
          code: helmet.code,
          name: helmet.name,
          size: helmet.size,
          tariff: helmet.tariff,
          dailyRate: 500,
          notes: "",
          status: "READY",
          pooled: false,
        },
      });
      assert.deepEqual(modeChange, { ok: false, error: "activePool" });
      await changeBookingStatusRecord(first, 3, "issue", actorId, "2027-02-11");
      await changeBookingStatusRecord(
        second,
        1,
        "issue",
        actorId,
        "2027-02-11",
      );
      await updateBookingRecord({
        id: first, version: 4,
        values: { ...values, startDate: "2027-02-11", endDate: "2027-02-14" },
      }, actorId, "2027-02-11");
      const edited = await db.booking.findUniqueOrThrow({
        where: { id: first }, include: { items: true, payments: true },
      });
      assert.equal(edited.status, "ISSUED");
      assert.equal(edited.items[0].quantity, 2);
      assert.equal(edited.total, 4000);
      assert.equal(edited.payments[0].amount, 4500);
      await changeBookingStatusRecord(
        first,
        5,
        "return",
        actorId,
        "2027-02-13",
      );
      assert.equal(
        (await db.equipment.findUniqueOrThrow({ where: { id: helmet.id } }))
          .status,
        "READY",
      );
      const third = await createBookingRecord(values, actorId);
      ids.push(third);
      await changeBookingStatusRecord(third, 1, "issue", actorId, "2027-02-11");
      const skiValues = {
        ...values,
        items: [{ equipmentId: ski.id, complimentary: false, quantity: 1 }],
      };
      await assert.rejects(
        createBookingRecord(
          { ...skiValues, items: [{ ...skiValues.items[0], quantity: 2 }] },
          actorId,
        ),
        (e: unknown) => e instanceof BookingError && e.code === "invalid",
      );
      ids.push(await createBookingRecord(skiValues, actorId));
      await assert.rejects(
        createBookingRecord(skiValues, actorId),
        (e: unknown) =>
          e instanceof BookingError && e.code === "datesUnavailable",
      );
      const report = await loadReportData({
        from: "2027-02-01",
        to: "2027-02-28",
        days: 28,
      });
      const popular = report.popular.find(
        (item) => item.equipmentId === helmet.id,
      );
      assert.equal(popular?.unitDays, 20); // 2×4 + 2×3 + 2×3
      assert.equal(popular?.bookings, 3);
      assert.equal(
        report.categories.find((item) => item.tariff === "helmet")?.units,
        0,
      );
      const period = { from: "2027-03-01", to: "2027-03-31", days: 31 };
      const before = await loadOverview(period.from);
      const previousDebt = await loadDebt(period);
      for (const tariff of [
        "protection-top",
        "protection-bottom",
        "kneepads",
      ]) {
        const unit = await db.equipment.create({
          data: {
            code: tariff.slice(-3) + token.slice(0, 8),
            name: tariff,
            size: "Все",
            tariff,
            dailyRate: 300,
            pooled: true,
          },
        });
        equipmentIds.push(unit.id);
        const full = {
          ...values,
          startDate: period.from,
          endDate: "2027-03-02",
          items: [{ equipmentId: unit.id, complimentary: false, quantity: 4 }],
        };
        const current = await createBookingRecord(full, actorId);
        ids.push(current);
        const next = {
          ...full,
          startDate: "2027-03-03",
          endDate: "2027-03-04",
        };
        const upcoming = await createBookingRecord(next, actorId);
        ids.push(upcoming);
        await assert.rejects(
          changeBookingStatusRecord(
            upcoming,
            1,
            "issue",
            actorId,
            full.endDate,
            "Requested early pickup",
          ),
          { code: "equipmentReservedToday" },
        );
        await assert.rejects(
          createBookingRecord({ ...full, startDate: full.endDate }, actorId),
          (e: unknown) =>
            e instanceof BookingError && e.code === "datesUnavailable",
        );
        await assert.rejects(
          rescheduleBookingRecord(
            { id: current, version: 1, startDate: full.endDate },
            actorId,
          ),
          (e: unknown) =>
            e instanceof BookingError && e.code === "datesUnavailable",
        );
        if (tariff === "kneepads") {
          assert.equal(await loadDebt(period), previousDebt);
          await changeBookingStatusRecord(
            current,
            1,
            "issue",
            actorId,
            period.from,
            "",
            800,
          );
          assert.equal(
            (await loadOverview(period.from)).issued,
            before.issued + 4,
          );
          assert.equal(await loadDebt(period), previousDebt + 800);
          await assert.rejects(
            changeBookingStatusRecord(
              upcoming,
              1,
              "issue",
              actorId,
              next.startDate,
            ),
            { code: "stillIssued" },
          );
          await changeBookingStatusRecord(
            current,
            2,
            "return",
            actorId,
            full.endDate,
          );
          assert.equal((await loadOverview(period.from)).issued, before.issued);
          assert.equal(await loadDebt(period), previousDebt + 800);
        }
      }
    } finally {
      if (ids.length) {
        await db.payment.deleteMany({ where: { bookingId: { in: ids } } });
        await db.equipmentMaintenance.deleteMany({
          where: { bookingId: { in: ids } },
        });
        await db.bookingEvent.deleteMany({ where: { bookingId: { in: ids } } });
        await db.booking.deleteMany({ where: { id: { in: ids } } });
      }
      await db.equipment.deleteMany({ where: { id: { in: equipmentIds } } });
      if (customerId) await db.customer.delete({ where: { id: customerId } });
      await db.user.deleteMany({ where: { id: actorId } });
      await db.$disconnect();
    }
  },
);
