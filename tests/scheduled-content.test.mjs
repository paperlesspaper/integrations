import assert from "node:assert/strict";
import test from "node:test";
import quote from "../applications/quote/api/data.js";
import wisdom from "../applications/daily-buddhism-wisdom/api/data.js";
import lesson from "../applications/language-learning/api/data.js";
import calendar from "../applications/simple-calendar/api/data.js";
import { displayDate } from "../applications/_shared/display-time.js";

const prepared = "2026-12-31T23:57:00.000Z";
const displayAt = "2027-01-01T00:01:00.000Z";

test("daily cards prepared before UTC midnight match the lessons at the actual wakeup", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse(prepared) });
  const cards = async displayAt => {
    const query = { displayAt, language: "de", index: "", seed: "Winter" };
    const q = await quote({ query });
    const w = await wisdom({ query });
    const l = await lesson({ query });
    return { dayKey: q.dayKey, quote: q.quote, day: w.dayOfYear, wisdom: w.text, word: l.word, lessonDay: l.dayKey };
  };
  const before = await cards();
  const scheduled = await cards(displayAt);
  assert.equal(scheduled.dayKey, "2027-01-01");
  assert.equal(scheduled.lessonDay, scheduled.dayKey);
  assert.equal(scheduled.day, 1);
  for (const key of ["quote", "wisdom", "word"]) assert.notEqual(scheduled[key], before[key]);
  t.mock.timers.tick(4 * 60_000);
  assert.deepEqual(await cards(), scheduled);
  assert.deepEqual(await cards(prepared), scheduled);
});

test("an explicit quote, including index zero, stays pinned and is identified as fixed", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse(prepared) });
  for (const index of ["0", 7]) {
    const scheduled = await quote({ query: { index, displayAt } });
    assert.equal(scheduled.fixed, true);
    assert.equal(scheduled.quote, (await quote({ query: { index } })).quote);
    assert.equal(scheduled.updatedAt, prepared);
  }
  for (const index of [null, "", "null", "  ", "invalid"]) {
    assert.equal((await quote({ query: { index, displayAt } })).fixed, false);
  }
});

test("the English daily card does not query yesterday's /today for a future day", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse(prepared) });
  const fetch = t.mock.method(globalThis, "fetch", async () => ({ ok: false, status: 503 }));
  const next = await wisdom({ query: { language: "en", displayAt } });
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(next.dayOfYear, 1);
  t.mock.timers.tick(4 * 60_000);
  const offline = await wisdom({ query: { language: "en" } });
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(offline.text, next.text);
});

test("simple calendar prepares the next month across a local year boundary", async t => {
  const now = new Date(2026, 11, 31, 23, 57);
  t.mock.timers.enable({ apis: ["Date"], now: now.getTime() });
  const wakeup = new Date(2027, 0, 1, 0, 1).toISOString();
  const result = await calendar({ query: { displayAt: wakeup } });
  assert.equal(result.days.find(day => day.isToday && day.inMonth)?.day, 1);
  assert.equal(result.updatedAt, now.toISOString());
});

test("only imminent future wakeups can affect the day selection", () => {
  const now = new Date(prepared);
  assert.equal(displayDate(displayAt, now).toISOString(), displayAt);
  assert.equal(displayDate("2027-01-01T00:22:00Z", now).getUTCDate(), 1);
  for (const value of ["2026-12-30", "2027-01-01T00:28:00Z", null, "", [], "invalid"]) {
    assert.equal(displayDate(value, now), now);
  }
});

test("the renderers use the scheduled day from INIT and show explicit quote pins", {
  skip: !process.env.DAILY_BROWSER_TESTS, timeout: 30000,
}, async t => {
  const { default: puppeteer } = await import("puppeteer-core");
  const { readFile } = await import("node:fs/promises");
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_BIN || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const origin = "https://preview.example.test";
  const handlers = new Map([
    ["quote", quote], ["daily-buddhism-wisdom", wisdom], ["language-learning", lesson], ["simple-calendar", calendar],
  ]);
  const types = { html: "text/html", css: "text/css", js: "text/javascript", json: "application/json", woff2: "font/woff2" };
  const queries = new Map();
  await page.setRequestInterception(true);
  page.on("request", async request => {
    const url = new URL(request.url());
    if (url.origin !== origin) return request.abort();
    const [, slug] = url.pathname.split("/");
    if (handlers.has(slug) && url.pathname === "/" + slug + "/api/data") {
      const query = Object.fromEntries(url.searchParams);
      queries.set(slug, query);
      const data = await handlers.get(slug)({ query });
      return request.respond({ contentType: "application/json", body: JSON.stringify(data) });
    }
    const contentType = types[url.pathname.split(".").pop()];
    if (!contentType || !(handlers.has(slug) || ["google-calendar", "assets"].includes(slug))) return request.abort();
    const file = slug === "assets" ? "../public" + url.pathname.slice(7) : "../applications" + url.pathname;
    const body = await readFile(new URL(file, import.meta.url)).catch(() => null);
    return body ? request.respond({ contentType, body }) : request.abort();
  });
  await page.emulateTimezone("UTC");
  await page.setViewport({ width: 800, height: 480 });
  await page.evaluateOnNewDocument(instant => {
    window.Date = class extends Date {
      constructor(...args) { super(...(args.length ? args : [instant])); }
      static now() { return Date.parse(instant); }
    };
  }, prepared);
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse(prepared) });
  const render = async (slug, pluginSettings, calendarData) => {
    await page.goto(origin + "/" + slug + "/render.html", { waitUntil: "domcontentloaded" });
    await page.evaluate(data => {
      window.postMessage({ type: "INIT", data }, location.origin);
    }, { meta: { language: "de", displayAt, pluginSettings }, calendarData });
    await page.waitForFunction(() => document.documentElement.dataset.paperlessRenderStatus === "ready", { timeout: 5000 });
    if (handlers.has(slug)) assert.equal(queries.get(slug)?.displayAt, displayAt);
  };
  await render("google-calendar", { view: "day", timeZone: "UTC", dayRange: 1 }, { events: [
    { summary: "Silvester", start: { date: "2026-12-31" }, end: { date: "2027-01-01" } },
    { summary: "Neujahr", start: { date: "2027-01-01" }, end: { date: "2027-01-02" } },
  ] });
  const agenda = await page.$eval("#app", el => el.textContent);
  assert.match(agenda, /Neujahr/);
  assert.doesNotMatch(agenda, /Silvester/);
  await render("language-learning", { translationLanguage: "de" });
  assert.match(await page.$eval("#date-value", el => el.textContent), /01.*Jan/);
  await render("daily-buddhism-wisdom", { showDay: true });
  assert.match(await page.$eval("#day", el => el.textContent), /\b1\b/);
  await render("simple-calendar", { locale: "de-DE" });
  await render("quote", { index: "" });
  assert.equal(await page.$eval("#updated", el => el.textContent), "1.1.2027");
  for (const [width, height] of [[800, 480], [480, 800]]) {
    await page.setViewport({ width, height });
    await render("quote", { index: 0 });
    const label = await page.$eval("#updated", el => {
      const box = el.getBoundingClientRect();
      return box.height > 0 && box.bottom <= innerHeight ? el.textContent : null;
    });
    assert.equal(label, "Festes Zitat");
  }
  // A slow daily response must not clear a pin selected in the meantime.
  await page.evaluate(() => {
    const fetch = window.fetch;
    const delayed = new Promise(resolve => { window.releaseDaily = resolve; });
    window.fetch = async (input, options) => {
      const response = await fetch(input, options);
      if (String(input).includes("./api/data?index=") && new URL(input, location.href).searchParams.get("index") === "") {
        window.dailyStarted = true;
        await delayed;
      }
      return response;
    };
    window.selectQuote = index => window.postMessage({
      type: "INIT", data: { meta: { language: "de", pluginSettings: { index } } },
    }, location.origin);
    window.selectQuote("");
  });
  await page.waitForFunction(() => window.dailyStarted, { timeout: 5000 });
  await page.evaluate(() => window.selectQuote(7));
  await page.waitForFunction(() => document.getElementById("author").textContent.includes("Stewart Brand"),
    { timeout: 5000 });
  await page.evaluate(async () => {
    window.releaseDaily();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  assert.equal(await page.$eval("#updated", el => el.textContent), "Festes Zitat");
});
