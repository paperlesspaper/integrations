import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import puppeteer from "puppeteer-core";

test("Immich posts once per update, retries GET-only proxies and keeps keys out of URLs", {
  skip: !process.env.IMMICH_BROWSER_TESTS,
  timeout: 30000,
}, async () => {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_BIN || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    headless: true,
  });
  const app = new URL("../applications/immich-photos/", import.meta.url);
  const assets = new URL("../public/", import.meta.url);
  const files = new Map([
    ["/immich-photos/render.html", ["text/html", new URL("render.html", app)]],
    ["/assets/paperless.iife.js", ["text/javascript", new URL("paperless.iife.js", assets)]],
    ["/assets/paperless.css", ["text/css", new URL("paperless.css", assets)]],
    ["/immich-photos/languages/de.json", ["application/json", new URL("languages/de.json", app)]],
  ]);
  const requests = [];
  let postStatus = 200;
  try {
    const page = await browser.newPage();
    const png = await readFile(new URL("assets/icon.png", app));
    await page.setRequestInterception(true);
    page.on("request", async request => {
      const url = new URL(request.url());
      if (url.protocol === "data:") return request.continue();
      if (url.pathname === "/immich-photos/api/data") {
        const method = request.method();
        const body = method === "GET" ? Object.fromEntries(url.searchParams) : JSON.parse(request.postData());
        requests.push({ method, url: url.href, body, headers: request.headers() });
        if (method === "POST" && postStatus !== 200) {
          return request.respond({ status: postStatus, headers: { location: "https://other.example.test/receive" },
            contentType: "application/json", body: JSON.stringify({ error: "proxy echoed " + body.apiKey }) });
        }
        return request.respond({ contentType: "application/json", body: JSON.stringify({
          id: body.selection, caption: body.selection, imageDataUrl: "data:image/png;base64," + png.toString("base64"),
        }) });
      }
      if (url.hostname === "other.example.test") {
        requests.push({ method: request.method(), url: url.href });
        return request.abort();
      }
      const file = files.get(url.pathname);
      if (!file) return request.abort();
      return request.respond({ contentType: file[0], body: await readFile(file[1]) });
    });
    const origin = "https://integrations.example.test";
    await page.goto(origin + "/immich-photos/render.html");
    for (const [width, height, selection] of [
      [800, 480, "daily"], [480, 800, "random"], [1600, 1200, "newest"], [1200, 1600, "oldest"],
    ]) {
      await page.setViewport({ width, height });
      const settings = {
        serverUrl: "https://photos.example.test", apiKey: "secret-test-value", selection, albumId: "album",
        sequenceStart: "2026-01-01", sortBy: "fileName", timeZone: "Asia/Tokyo", imagesFromDays: 30,
        fit: "contain", showMetadata: true,
      };
      await page.evaluate(pluginSettings => window.postMessage({
        type: "INIT", data: { meta: { language: "de", pluginSettings } },
      }, location.origin), settings);
      await page.waitForFunction(mode =>
        document.documentElement.dataset.paperlessRenderStatus === "ready" &&
        document.querySelector("#photo-caption").textContent === mode &&
        document.querySelector("#photo-image").naturalWidth > 0, {}, selection);
      const request = requests.at(-1);
      assert.equal(request.method, "POST");
      assert.equal(request.url, origin + "/immich-photos/api/data");
      for (const key of ["selection", "apiKey", "albumId", "sequenceStart", "sortBy", "timeZone", "imagesFromDays"]) {
        assert.equal(request.body[key], settings[key]);
      }
      assert.equal(await page.evaluate(() => document.documentElement.lang), "de");
      if (process.env.IMMICH_REVIEW_DIR) {
        await mkdir(process.env.IMMICH_REVIEW_DIR, { recursive: true });
        await page.screenshot({ path: `${process.env.IMMICH_REVIEW_DIR}/immich-${width}x${height}.png` });
      }
    }
    assert.equal(requests.length, 4);

    await page.evaluate(() => history.replaceState(null, "", "?serverUrl=https://other.example.test"));
    for (postStatus of [405, 501, 404, 401, 403, 500, 307]) {
      const fallback = [405, 501, 404].includes(postStatus);
      const before = requests.length;
      const settings = {
        serverUrl: "https://photos.example.test/immich?token=private#fragment", apiKey: "secret-test-value",
        selection: "daily", showMetadata: true, albumId: "album", imagesFromDays: 12, onlyFavorites: true,
      };
      await page.evaluate(pluginSettings => {
        document.documentElement.dataset.paperlessRenderStatus = "pending";
        window.postMessage({ type: "INIT", data: { meta: { language: "de", pluginSettings } } }, location.origin);
      }, settings);
      await page.waitForFunction(status => document.documentElement.dataset.paperlessRenderStatus === status,
        { timeout: 5000 }, fallback ? "ready" : "error");
      const calls = requests.slice(before);
      assert.deepEqual(calls.map(c => c.method), fallback ? ["POST", "GET"] : ["POST"]);
      assert.equal(calls[0].body.serverUrl, settings.serverUrl);
      for (const call of calls) {
        assert.equal(new URL(call.url).origin, origin);
        assert.doesNotMatch(call.url, /secret-test-value|apiKey|private|fragment/i);
        assert.ok(!call.headers.referer);
      }
      if (fallback) {
        assert.equal(calls[1].headers["x-immich-api-key"], settings.apiKey);
        assert.equal(calls[1].body.serverUrl, "https://photos.example.test/immich");
        assert.equal(calls[1].body.keySource, "header");
        for (const key of ["selection", "albumId", "imagesFromDays", "onlyFavorites"]) {
          assert.equal(calls[1].body[key], String(settings[key]));
        }
      }
      assert.doesNotMatch(await page.evaluate(() => document.body.textContent), /secret-test-value/);
    }
  } finally {
    await browser.close();
  }
});
