import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import puppeteer from "puppeteer-core";

const origin = "https://preview.example.test";
const options = { skip: !process.env.DAILY_BROWSER_TESTS, timeout: 30000 };

async function preview(t, slug, query = "") {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_BIN || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    headless: true,
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const assets = new Map([
    ["/assets/paperless.css", ["text/css", "../public/paperless.css"]],
    ["/assets/paperless.iife.js", ["text/javascript", "../public/paperless.iife.js"]],
    ["/" + slug + "/render.html", ["text/html", "../applications/" + slug + "/render.html"]],
    ["/" + slug + "/languages/de.json", ["application/json", "../applications/" + slug + "/languages/de.json"]],
  ]);
  const icon = await readFile(new URL("../applications/" + slug + "/assets/icon.png", import.meta.url));
  const image = "data:image/png;base64," + icon.toString("base64");
  const calls = [];
  const proxy = { getOnly: false };
  const external = [];
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.setRequestInterception(true);
  page.on("request", async request => {
    const url = new URL(request.url());
    if (url.protocol === "data:") return request.continue();
    if (url.origin !== origin) {
      external.push(url.origin);
      return request.abort();
    }
    if (url.pathname === "/" + slug + "/api/data") {
      calls.push({ url: url.href, method: request.method(), body: request.postData(), headers: request.headers() });
      if (proxy.getOnly && request.method() === "POST") return request.respond({ status: 405 });
      return request.respond({ contentType: "application/json", body: JSON.stringify({
        photo: { imageDataUrl: image, name: "test.png" }, imageUrl: image, index: 1, total: 2, count: 2,
      }) });
    }
    if (url.pathname === "/missing") return request.respond({ status: 404 });
    const asset = assets.get(url.pathname);
    if (!asset) return request.abort();
    return request.respond({ contentType: asset[0], body: await readFile(new URL(asset[1], import.meta.url)) });
  });
  await page.goto(origin + "/" + slug + "/render.html" + query, { waitUntil: "domcontentloaded" });
  async function render(settings, status = "ready") {
    await page.evaluate(pluginSettings => {
      document.documentElement.dataset.paperlessRenderStatus = "pending";
      window.postMessage({ type: "INIT", data: { meta: { language: "de", pluginSettings } } }, location.origin);
    }, settings);
    await page.waitForFunction(value => document.documentElement.dataset.paperlessRenderStatus === value,
      { timeout: 5000 }, status);
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
  }
  return { page, render, calls, proxy };
}

test("Simple Text fills available space, keeps line breaks and restores legacy styling on updates", options, async t => {
  const { page, render } = await preview(t, "simple-text");
  const settings = { format: "plain", title: "Besuch von Lea", content: "15 Uhr", fontSize: "xx-large" };
  const measure = () => page.$eval("#content", el => ({
    size: parseFloat(getComputedStyle(el).fontSize),
    color: getComputedStyle(el).color,
    fits: el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1,
    epd: JSON.parse(document.querySelector('meta[name="paperless:epd-optimize"]').content),
  }));
  await render(settings);
  const old = await measure();
  for (const [width, height] of [[800, 480], [480, 800], [1600, 1200], [1200, 1600]]) {
    await page.setViewport({ width, height });
    await render({ ...settings, fontSize: "auto", textColor: "blue" });
    const view = await measure();
    assert.ok(view.size > old.size && view.fits);
    assert.equal(view.color, "rgb(0, 0, 255)");
    assert.equal(view.epd.canvasDitherOptions.toneMapping.saturation, 0);
    await render({ ...settings, fontSize: "auto", textColor: "red", content: "Am Montag\num 15 Uhr",
      showFrame: true, color: "dark" });
    assert.ok((await measure()).fits);
    assert.equal((await measure()).color, "rgb(255, 0, 0)");
    assert.match(await page.$eval("#content", el => el.innerText), /Montag\num/);
  }
  await page.setViewport({ width: 800, height: 600 });
  await render(settings);
  assert.deepEqual(await measure(), old);
});

test("Simple Text allows only palette values, escapes content and recovers after a failed URL", options, async t => {
  const { page, render } = await preview(t, "simple-text");
  await render({ contentUrl: "/missing" }, "error");
  for (const [color, textColor, expected] of [
    ["dark", "blue", "255, 255, 255"], ["light", "white", "0, 0, 0"], ["dark", "green", "0, 255, 0"],
    ["blue-light", "accent", "0, 0, 255"], ["light", "url(https://invalid.example.test)", "0, 0, 0"],
  ]) {
    await render({ color, textColor, fontSize: "auto", content: "**Hallo** <img src='x'> [a](javascript:void)" });
    assert.equal(await page.$eval("#content", el => getComputedStyle(el).color), "rgb(" + expected + ")");
    assert.equal(await page.$("#content img, #content a"), null);
    assert.equal(await page.$eval("#content strong", el => el.textContent), "Hallo");
    assert.equal(await page.$eval("#render-error", el => el.offsetHeight), 0);
  }
});

for (const slug of ["nextcloud-photos", "apple-photos-gallery"]) {
  test(slug + " posts daily settings once per update and protects connection details", options, async t => {
    const next = slug === "nextcloud-photos";
    const { page, render, calls, proxy } = await preview(t, slug, "?serverUrl=https://other.example.test");
    const connection = next
      ? { serverUrl: "https://cloud.example.test", username: "test", appPassword: "dummy-secret", albumName: "Pics" }
      : { albumUrl: "https://www.icloud.com/sharedalbum/#dummy-secret" };
    for (const sequenceStart of ["2027-01-01", "2027-01-02"]) {
      await render({ ...connection, selection: next ? "sequence" : "daily", sequenceStart, timeZone: "Asia/Tokyo" });
      const { method, headers, url, body } = calls.at(-1);
      assert.equal(method, "POST");
      assert.equal(url, origin + "/" + slug + "/api/data");
      assert.ok(!headers.referer);
      const data = JSON.parse(body);
      assert.equal(data.sequenceStart, sequenceStart);
      assert.equal(data.timeZone, "Asia/Tokyo");
      if (next) assert.equal(data.serverUrl, connection.serverUrl);
      assert.doesNotMatch(await page.evaluate(() => document.body.innerText), /dummy-secret/);
    }
    assert.equal(calls.length, 2);
    if (next) {
      proxy.getOnly = true;
      await render({ ...connection, selection: "daily", serverUrl: connection.serverUrl + "/?token=redact" });
      assert.equal(calls.length, 4);
      assert.equal(calls[3].method, "GET");
      assert.equal(calls[3].headers["x-nextcloud-app-password"], connection.appPassword);
      assert.doesNotMatch(calls[3].url, /dummy-secret|other\.example|redact|appPassword/);
    }
  });
}
