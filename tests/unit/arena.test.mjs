import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDateStrip,
  buildTimelineAxis,
  formatClock12,
  groupSlotsByPeriod,
  intervalDetails,
  isSamePendingRequest,
  isSlotValidForDuration,
  isTickInSelectedInterval,
  timePeriod,
  totalPricePkr,
} from "../../src/lib/bookings/arena.ts";

test("buildDateStrip builds 14 consecutive Karachi dates with today and selection markers", () => {
  const strip = buildDateStrip("2026-12-28", "2027-01-01", 14);
  assert.equal(strip.length, 14);
  assert.equal(strip[0].day, "2026-12-28");
  assert.equal(strip[0].isToday, true);
  assert.equal(strip[0].isSelected, false);
  assert.equal(strip[4].day, "2027-01-01");
  assert.equal(strip[4].isSelected, true);
  assert.equal(strip[4].month, "Jan");
});

test("groupSlotsByPeriod groups Karachi hours accurately and omits empty periods", () => {
  const starts = [
    { slot_ref: "s1", starts_at: "2026-12-20T04:00:00Z", max_minutes: 60 }, // 09:00 PKT -> Morning
    { slot_ref: "s2", starts_at: "2026-12-20T11:00:00Z", max_minutes: 90 }, // 16:00 PKT -> Afternoon
    { slot_ref: "s3", starts_at: "2026-12-20T14:00:00Z", max_minutes: 60 }, // 19:00 PKT -> Evening
    { slot_ref: "s4", starts_at: "2026-12-20T17:00:00Z", max_minutes: 30 }, // 22:00 PKT -> Night
  ];
  assert.equal(timePeriod(starts[0].starts_at), "Morning");
  assert.equal(timePeriod(starts[1].starts_at), "Afternoon");
  assert.equal(timePeriod(starts[2].starts_at), "Evening");
  assert.equal(timePeriod(starts[3].starts_at), "Night");

  const eveningOnly = groupSlotsByPeriod([starts[2]]);
  assert.deepEqual(
    eveningOnly.map((g) => g.period),
    ["Evening"],
  );
});

test("buildTimelineAxis creates continuous 30-minute ticks across multi-court gaps", () => {
  const courts = [
    {
      listing_ref: "v1",
      venue_name: "Demo Club",
      area: "Gulberg",
      sport: "Padel",
      court_name: "Court A",
      price_pkr: 1500,
      starts: [
        { slot_ref: "a1", starts_at: "2026-12-20T13:00:00Z", max_minutes: 60 },
        { slot_ref: "a2", starts_at: "2026-12-20T14:30:00Z", max_minutes: 30 },
      ],
    },
    {
      listing_ref: "v1",
      venue_name: "Demo Club",
      area: "Gulberg",
      sport: "Padel",
      court_name: "Court B",
      price_pkr: 1500,
      starts: [
        { slot_ref: "b1", starts_at: "2026-12-20T13:30:00Z", max_minutes: 90 },
      ],
    },
  ];
  const ticks = buildTimelineAxis(courts);
  assert.equal(ticks.length, 4); // 18:00, 18:30, 19:00, 19:30 PKT
  assert.deepEqual(
    ticks.map((t) => t.label),
    ["6:00 PM", "6:30 PM", "7:00 PM", "7:30 PM"],
  );
});

test("duration validation, consecutive interval highlight, PKR pricing, and cross-midnight end time", () => {
  assert.equal(isSlotValidForDuration({ max_minutes: 60 }, 30), true);
  assert.equal(isSlotValidForDuration({ max_minutes: 60 }, 60), true);
  assert.equal(isSlotValidForDuration({ max_minutes: 60 }, 90), false);
  assert.equal(isSlotValidForDuration(undefined, 30), false);

  const startIso = "2026-12-20T18:30:00Z"; // 23:30 PKT
  const startMs = new Date(startIso).getTime();
  assert.equal(isTickInSelectedInterval(startMs, startIso, 90), true);
  assert.equal(isTickInSelectedInterval(startMs + 30 * 60000, startIso, 90), true);
  assert.equal(isTickInSelectedInterval(startMs + 60 * 60000, startIso, 90), true);
  assert.equal(isTickInSelectedInterval(startMs + 90 * 60000, startIso, 90), false);

  assert.equal(totalPricePkr(1500, 30), 1500);
  assert.equal(totalPricePkr(1500, 60), 3000);
  assert.equal(totalPricePkr(1500, 90), 4500);

  const info = intervalDetails(startIso, 60);
  assert.equal(info.startLabel, "11:30 PM");
  assert.equal(info.endLabel, "12:30 AM");
  assert.equal(info.crossesMidnight, true);
  assert.equal(formatClock12("2026-12-20T19:00:00Z"), "12:00 AM");
});

test("duplicate pending request detection blocks identical active requests but ignores cancelled or different durations", () => {
  const activePending = {
    venue_name: "Demo Rally House",
    court_name: "Blue court",
    starts_at: "2026-12-21T11:00:00.000Z",
    minutes: 60,
    status: "pending",
  };
  assert.equal(
    isSamePendingRequest(activePending, {
      venue_name: "Demo Rally House",
      court_name: "Blue court",
      starts_at: "2026-12-21T11:00:00Z",
      minutes: 60,
    }),
    true,
  );
  assert.equal(
    isSamePendingRequest({ ...activePending, status: "cancelled" }, {
      venue_name: "Demo Rally House",
      court_name: "Blue court",
      starts_at: "2026-12-21T11:00:00Z",
      minutes: 60,
    }),
    false,
  );
  assert.equal(
    isSamePendingRequest(activePending, {
      venue_name: "Demo Rally House",
      court_name: "Blue court",
      starts_at: "2026-12-21T11:00:00Z",
      minutes: 90,
    }),
    false,
  );
});
