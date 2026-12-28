import test from "node:test";
import assert from "node:assert/strict";
import { parseCalendarFeed } from "../applications/_shared/calendar-feed.js";
import handler, {
  buildPlan,
  eventsToMeals,
  normalizeMealTitle,
  parseMealTitle,
  planRange,
  slotForTime,
} from "../applications/meal-plan-calendar/api/data.js";

const ICS = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "X-WR-CALNAME:Essensplan",
  "BEGIN:VEVENT",
  "UID:1",
  "DTSTART;VALUE=DATE:20260929",
  "DTEND;VALUE=DATE:20260930",
  "SUMMARY:Mittag: Spaghetti Bolognese",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:2",
  "DTSTART;VALUE=DATE:20260929",
  "DTEND;VALUE=DATE:20260930",
  "SUMMARY:Würstchen vom Grill\\, Nudelsalat",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:3",
  "DTSTART;TZID=Europe/Berlin:20260930T123000",
  "DTEND;TZID=Europe/Berlin:20260930T133000",
  "SUMMARY:Gyoza- Auflauf",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:4",
  "DTSTART;TZID=Europe/Berlin:20260930T183000",
  "DTEND;TZID=Europe/Berlin:20260930T193000",
  "SUMMARY:Linsensalat",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

test("meal titles accept slot prefixes without eating compound words", () => {
  assert.deepEqual(parseMealTitle("Mittag: Pasta"), { slot: "lunch", title: "Pasta" });
  assert.deepEqual(parseMealTitle("Abendessen – Curry"), { slot: "dinner", title: "Curry" });
  assert.deepEqual(parseMealTitle("[Frühstück] Müsli"), { slot: "breakfast", title: "Müsli" });
  assert.deepEqual(parseMealTitle("🌙 Suppe"), { slot: "dinner", title: "Suppe" });
  assert.deepEqual(parseMealTitle("Lunch - Tacos"), { slot: "lunch", title: "Tacos" });
  assert.deepEqual(parseMealTitle("Abendbrot mit Käse"), { slot: "dinner", title: "mit Käse" });
  assert.deepEqual(parseMealTitle("Abendbrotplatte"), { slot: "", title: "Abendbrotplatte" });
  assert.deepEqual(parseMealTitle("Mittagstisch"), { slot: "", title: "Mittagstisch" });
  assert.deepEqual(parseMealTitle("Mittag:"), { slot: "", title: "Mittag:" });
});

test("titles normalize punctuation, case and diacritics for duplicate detection", () => {
  assert.equal(normalizeMealTitle("Gyoza- Auflauf"), normalizeMealTitle("gyoza-auflauf"));
  assert.equal(normalizeMealTitle("Käse-Spätzle"), "kasespatzle");
  assert.equal(normalizeMealTitle("Grießbrei"), "griessbrei");
});

test("timed entries are assigned by local start time", () => {
  assert.equal(slotForTime(8, 0), "breakfast");
  assert.equal(slotForTime(10, 59), "breakfast");
  assert.equal(slotForTime(11, 0), "lunch");
  assert.equal(slotForTime(15, 59), "lunch");
  assert.equal(slotForTime(16, 0), "dinner");
});

test("iCloud feed events become a meal plan with placeholders", () => {
  const timeZone = "Europe/Berlin";
  const range = planRange({ now: "2026-09-29T15:28:00Z", timeZone, days: 3, startDay: "today" });
  assert.deepEqual(range, { today: "2026-09-29", start: "2026-09-29", endExclusive: "2026-10-02" });
  const { events, calendarName } = parseCalendarFeed(ICS, {
    from: range.start,
    to: range.endExclusive,
    timeZone,
  });
  assert.equal(calendarName, "Essensplan");
  const meals = eventsToMeals(events, { timeZone, allDayMeal: "dinner" });
  const plan = buildPlan(meals, { ...range, days: 3, slots: "lunch-dinner" });

  assert.deepEqual(
    plan[0].meals.map(({ slot, title }) => [slot, title]),
    [
      ["lunch", "Spaghetti Bolognese"],
      ["dinner", "Würstchen vom Grill, Nudelsalat"],
    ],
  );
  assert.deepEqual(
    plan[1].meals,
    [
      { slot: "lunch", title: "Gyoza- Auflauf" },
      { slot: "dinner", title: "Linsensalat" },
    ],
  );
  assert.deepEqual(plan[2].meals, [
    { slot: "lunch", title: "", empty: true },
    { slot: "dinner", title: "", empty: true },
  ]);
});

test("duplicate dishes in one slot are merged and meals are sorted by slot", () => {
  const meals = [
    { date: "2026-10-01", slot: "dinner", title: "Pizza", sort: -1 },
    { date: "2026-10-01", slot: "dinner", title: "Pizza!", sort: -1 },
    { date: "2026-10-01", slot: "lunch", title: "Suppe", sort: 720 },
    { date: "2026-10-01", slot: "breakfast", title: "Müsli", sort: 480 },
  ];
  const plan = buildPlan(meals, { start: "2026-09-29", days: 3, slots: "none" });
  assert.deepEqual(plan[0].meals, [], "no placeholders when slots is none");
  assert.deepEqual(
    plan[2].meals.map(({ slot, title }) => [slot, title]),
    [
      ["breakfast", "Müsli"],
      ["lunch", "Suppe"],
      ["dinner", "Pizza"],
    ],
  );
});

test("multi-day all-day entries repeat and week mode starts on Monday", () => {
  const meals = eventsToMeals(
    [{ title: "Chili", start: { date: "2026-09-28" }, end: { date: "2026-09-30" } }],
    { timeZone: "Europe/Berlin", allDayMeal: "other" },
  );
  assert.deepEqual(
    meals.map(({ date, slot }) => [date, slot]),
    [
      ["2026-09-28", "other"],
      ["2026-09-29", "other"],
    ],
  );
  const range = planRange({ now: "2026-09-29T15:28:00Z", timeZone: "Europe/Berlin", days: 7, startDay: "monday" });
  assert.equal(range.start, "2026-09-28");
  assert.equal(range.endExclusive, "2026-10-05");
});

test("sample mode is labelled, deterministic and respects meal settings", async () => {
  const data = await handler({
    query: { now: "2026-09-29T15:28:00Z", language: "de", days: "5" },
  });
  assert.equal(data.sample, true);
  assert.equal(data.today, "2026-09-29");
  assert.equal(data.days.length, 5);
  assert.deepEqual(data.slots, ["lunch", "dinner"]);
  assert.equal(data.days[0].meals[0].title, "Spaghetti Bolognese");
  assert.equal(data.days[2].meals[0].empty, true);
  assert.ok(data.days.every((day) => day.meals.every((meal) => !("lastEatenDays" in meal))));

  const dinnerOnly = await handler({
    query: { now: "2026-09-29T15:28:00Z", language: "en", slots: "dinner", days: "20" },
  });
  assert.equal(dinnerOnly.days.length, 14, "day count is bounded");
  // Planned lunches stay visible; only the empty lunch gets no placeholder.
  assert.ok(dinnerOnly.days.every((day) => day.meals.some((meal) => meal.slot === "dinner")));
  assert.equal(dinnerOnly.days[0].meals[0].slot, "lunch");
  assert.deepEqual(
    dinnerOnly.days[2].meals.map((meal) => meal.slot),
    ["dinner"],
  );
});

test("private or non-HTTPS calendar links are rejected before fetching", async () => {
  await assert.rejects(handler({ query: { calendarUrl: "http://example.org/cal.ics" } }), /https/);
  await assert.rejects(handler({ query: { calendarUrl: "https://127.0.0.1/cal.ics" } }));
});

test("long all-day plans include the displayed range even after their first month", () => {
  const { events } = parseCalendarFeed([
    "BEGIN:VCALENDAR", "VERSION:2.0", "BEGIN:VEVENT", "UID:seasonal-menu",
    "DTSTART;VALUE=DATE:20260901", "DTEND;VALUE=DATE:20261130",
    "SUMMARY:Mittag: Suppe", "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n"), { from: "2026-11-01", to: "2026-11-05", timeZone: "Europe/Berlin" });
  const meals = eventsToMeals(events, {
    timeZone: "Europe/Berlin", rangeStart: "2026-11-01", rangeEndExclusive: "2026-11-05",
  });
  assert.deepEqual(meals.map(meal => meal.date), ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04"]);
});

test("invalid slot names always select the default, including inherited properties", async () => {
  for (const slots of ["constructor", "toString", "__proto__", "unknown"]) {
    assert.deepEqual((await handler({ query: { slots } })).slots, ["lunch", "dinner"]);
  }
});

test("local day, slot and week boundaries follow the configured time zone", () => {
  const timeZone = "Europe/Berlin";
  const range = planRange({ now: "2026-03-29T22:30:00Z", timeZone, days: 7, startDay: "monday" });
  assert.deepEqual(range, { today: "2026-03-30", start: "2026-03-30", endExclusive: "2026-04-06" });
  const meals = eventsToMeals([
    { title: "Suppe", start: { dateTime: "2026-03-30T09:00:00Z" } },
    { title: "Obst", start: { dateTime: "2026-03-30T22:05:00Z" } },
  ], { timeZone });
  assert.deepEqual(meals.map(m => [m.date, m.slot]), [["2026-03-30", "lunch"], ["2026-03-31", "breakfast"]]);
});

test("dense days are bounded, count only distinct dishes and preserve emoji-only meals", () => {
  const start = "2026-12-28";
  const titles = ["🍎", "🍌", "🍎", ...Array.from({ length: 20 }, (_, i) => i + "a".repeat(200))];
  const meals = titles.map((title, sort) => ({ title, slot: "dinner", date: start, sort }));
  const [day] = buildPlan(meals, { start, days: 1, slots: "none" });
  assert.equal(day.meals.length, 16);
  assert.equal(day.omitted, 6);
  assert.ok(day.meals.every(meal => meal.title.length <= 121));
  assert.deepEqual(day.meals.slice(0, 2).map(meal => meal.title), ["🍎", "🍌"]);
});

test("calendar failures never return the private link or switch to sample data", async () => {
  const token = "private-feed-fixture";
  for (const calendarUrl of [
    "http://example.test/" + token, "webcal://localhost/" + token,
    "https://user:" + token + "@example.test/feed", "https://[::1]/" + token,
  ]) {
    await assert.rejects(handler({ query: { calendarUrl } }), error =>
      !error.message.includes(token) && error.cause === undefined && /calendar/i.test(error.message));
  }
  const sample = await handler({ query: { calendarUrl: "https://example.test/" + token, sampleData: true } });
  assert.equal(sample.sample, true);
  assert.ok(!JSON.stringify(sample).includes(token));
});
