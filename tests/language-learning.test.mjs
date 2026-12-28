import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import handler from "../applications/language-learning/api/data.js";

const config = JSON.parse(await readFile(
  new URL("../applications/language-learning/config.json", import.meta.url), "utf8",
));
const lesson = (query) => handler({ query });

test("the Japanese lesson changes at each UTC midnight across the September repeat", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2027-09-29T00:00:00Z") });
  const query = { targetLanguage: "Japanese" };
  const first = await lesson(query);
  t.mock.timers.tick(86_399_999);
  assert.equal((await lesson(query)).word, first.word);
  t.mock.timers.tick(1);
  const second = await lesson(query);
  assert.equal(second.dayKey, "2027-09-30");
  assert.notEqual(second.word, first.word);
  t.mock.timers.tick(86_400_000);
  const third = await lesson(query);
  assert.equal(third.dayKey, "2027-10-01");
  assert.notEqual(third.word, second.word);
});

test("each language cycles through all words across new year, leap day and the Unix epoch", async () => {
  for (const targetLanguage of config.formSchema.properties.targetLanguage.enum) {
    for (const seed of ["", "Lerngruppe 🐦"]) {
      for (const start of ["1969-12-30", "2026-12-29", "2028-02-27"]) {
        const query = { targetLanguage, seed };
        const first = await lesson({ ...query, date: start });
        assert.equal(first.targetLanguage, targetLanguage);
        const words = new Set([first.word]);
        for (let i = 1; i < first.count; i++) {
          const date = new Date(Date.parse(start) + i * 86_400_000).toISOString().slice(0, 10);
          const next = await lesson({ ...query, date });
          assert.ok(!words.has(next.word), `${targetLanguage} repeated ${next.word} on ${date}`);
          words.add(next.word);
        }
      }
    }
  }
});

test("a seed shifts the rotation while aliases and translation settings preserve the lesson", async () => {
  const date = "2026-03-20";
  const seeded = await lesson({ date, targetLanguage: "French", seed: "bonjour" });
  const translated = await lesson({ date, language: "fr", seed: "bonjour", translationLanguage: "de" });
  assert.notEqual(seeded.word, (await lesson({ date })).word);
  assert.equal(translated.word, seeded.word);
  assert.equal(translated.index, seeded.index);
  assert.notEqual(translated.translation, seeded.translation);
});

test("impossible dates fall back to the current UTC day", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-03-19T23:59:59Z") });
  const today = await lesson({});
  for (const date of ["2026-02-29", "2026-13-01", "2026-00-00", "not a date"]) {
    assert.deepEqual(await lesson({ date }), today);
  }
});

test("every lesson has a language and topic label in each UI language", async () => {
  for (const locale of config.language) {
    const messages = JSON.parse(await readFile(
      new URL(`../applications/language-learning/languages/${locale}.json`, import.meta.url), "utf8",
    ));
    for (const targetLanguage of config.formSchema.properties.targetLanguage.enum) {
      const { count, targetLanguageCode } = await lesson({ targetLanguage });
      assert.ok(messages.languageNames[targetLanguageCode]?.trim(), `${locale}: ${targetLanguage}`);
      for (let i = 0; i < count; i++) {
        const date = new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10);
        const { theme } = await lesson({ targetLanguage, date });
        assert.ok(messages.themes[theme]?.trim(), `${locale}: ${theme}`);
      }
    }
  }
});

test("lesson labels follow the UI language and the layout adapts on updates", {
  skip: !process.env.DAILY_BROWSER_TESTS, timeout: 30000,
}, async (t) => {
  const { default: puppeteer } = await import("puppeteer-core");
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_BIN || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const origin = "https://preview.example.test";
  const assets = new Map([
    ["/language-learning/render.html", ["text/html", "../applications/language-learning/render.html"]],
    ["/language-learning/languages/de.json", ["application/json", "../applications/language-learning/languages/de.json"]],
    ["/language-learning/languages/en.json", ["application/json", "../applications/language-learning/languages/en.json"]],
    ["/assets/paperless.css", ["text/css", "../public/paperless.css"]],
    ["/assets/paperless.iife.js", ["text/javascript", "../public/paperless.iife.js"]],
  ]);
  const data = {
    ...await lesson({ date: "2026-03-21", translationLanguage: "de" }),
    theme: "weather",
    translation: "Aufhellung; Wetterlichtung",
  };
  await page.setRequestInterception(true);
  page.on("request", async (request) => {
    const url = new URL(request.url());
    if (url.origin !== origin) return request.abort();
    if (url.pathname === "/language-learning/api/data") {
      return request.respond({ contentType: "application/json", body: JSON.stringify(data) });
    }
    if (/^\/assets\/fonts\/open-sans-[\w-]+\.woff2$/.test(url.pathname)) {
      const file = new URL("../public/fonts/" + url.pathname.split("/").pop(), import.meta.url);
      return request.respond({ contentType: "font/woff2", body: await readFile(file) });
    }
    const asset = assets.get(url.pathname);
    if (!asset) return request.abort();
    return request.respond({ contentType: asset[0], body: await readFile(new URL(asset[1], import.meta.url)) });
  });
  await page.goto(origin + "/language-learning/render.html", { waitUntil: "domcontentloaded" });
  for (const [width, height] of [[800, 480], [480, 800]]) {
    await page.setViewport({ width, height });
    for (const [language, showExample, showPractice] of [
      ["de-DE", true, true], ["en-GB", false, true],
      ["de-DE", true, false], ["en-GB", false, false],
    ]) {
      await page.evaluate((language, pluginSettings) => {
        document.documentElement.dataset.paperlessRenderStatus = "pending";
        window.postMessage({ type: "INIT", data: { meta: { language, pluginSettings } } }, location.origin);
      }, language, { showExample, showPractice, translationLanguage: "de" });
      await page.waitForFunction(() => document.documentElement.dataset.paperlessRenderStatus === "ready",
        { timeout: 5000 });
      const state = await page.evaluate(async () => {
        await document.fonts.ready;
        const bounds = selector => document.querySelector(selector).getBoundingClientRect();
        const text = document.createRange();
        text.selectNodeContents(document.querySelector("#translation"));
        const meaning = text.getBoundingClientRect();
        return {
          title: document.querySelector("#language-name").textContent,
          topic: document.querySelector("#theme").textContent,
          example: bounds("#example-panel").height > 0,
          practice: bounds("#practice-panel").height > 0,
          footer: bounds("#footer").height > 0,
          fits: meaning.height > 0 && meaning.top >= bounds(".meaning-panel > .label").bottom &&
            meaning.bottom <= bounds("#note").top && meaning.right <= bounds(".meaning-panel").right,
        };
      });
      assert.deepEqual(state, {
        title: language === "de-DE" ? "Französisch / Français" : "French / Français",
        topic: language === "de-DE" ? "Wetter" : "Weather",
        example: showExample, practice: showPractice, footer: showExample || showPractice, fits: true,
      });
    }
  }
});
