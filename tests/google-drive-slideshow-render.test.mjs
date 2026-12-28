import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import puppeteer from "puppeteer-core";

const origin = "https://preview.example.test";
const slug = "google-drive-slideshow";
const base = new URL("../applications/" + slug + "/", import.meta.url);

const browserOptions = {
  skip: !process.env.DRIVE_BROWSER_TESTS,
  timeout: 30000,
};
const assets = new Map([
  ["/assets/settings.css", new URL("../public/settings.css", import.meta.url)],
  ["/assets/paperless.iife.js", new URL("../public/paperless.iife.js", import.meta.url)],
  ["/assets/paperless.css", new URL("../public/paperless.css", import.meta.url)],
  ...["render.html", "settings.html", "languages/en.json", "languages/de.json", "assets/drive-connection.js", "assets/brightness-boost.js"]
    .map(path => ["/" + slug + "/" + path, new URL(path, base)]),
]);
const mime = { js: "text/javascript", html: "text/html", css: "text/css", json: "application/json" };

async function newPage(t) {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_BIN || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    headless: true,
  });
  t.after(() => browser.close());
  return browser.newPage();
}

test("Drive sends one same-origin POST per update, isolates connections and keeps only eligible photos", browserOptions, async t => {
  const page = await newPage(t);
  const external = [];
  const requests = [];
  const logs = [];
  const png = await readFile(new URL("assets/icon.png", base));
  const ok = {
    imageUrl: "data:image/png;base64," + png.toString("base64"),
    name: "<b>family</b>.png", source: "drive", index: 1, total: 3,
  };
  let reply;
  page.on("console", message => logs.push(message.text()));
  await page.setRequestInterception(true);
  page.on("request", async request => {
    const url = new URL(request.url());
    if (url.protocol === "data:") return request.continue();
    if (url.origin !== origin) {
      external.push(url.origin);
      return request.abort();
    }
    if (url.pathname === "/" + slug + "/api/data") {
      requests.push({ url: url.href, method: request.method(), headers: request.headers(), body: request.postData() });
      if (reply === "redirect") {
        return request.respond({ status: 307, headers: { location: "https://other.example.test/receive" } });
      }
      return request.respond({ contentType: "application/json", body: JSON.stringify(reply) });
    }
    const asset = assets.get(url.pathname);
    if (!asset) return request.abort();
    return request.respond({ contentType: mime[url.pathname.split(".").at(-1)], body: await readFile(asset) });
  });

  await page.goto(origin + "/" + slug + "/render.html?folderId=override&apiKey=override");
  const settings = { connectionMode: "serviceAccount", serviceAccountKey: "key-private", folderId: "private",
    folderUrl: "public", apiKey: "key-public", showFilename: true };
  async function render(response, expected = "ready") {
    reply = response;
    const before = requests.length;
    await page.evaluate(pluginSettings => {
      document.documentElement.dataset.paperlessRenderStatus = "pending";
      window.postMessage({ type: "INIT", data: { meta: { language: "de", pluginSettings } } }, location.origin);
    }, settings);
    await page.waitForFunction(status => document.documentElement.dataset.paperlessRenderStatus === status,
      { timeout: 5000 }, expected);
    assert.equal(requests.length, before + 1);
    const call = requests.at(-1);
    assert.equal(call.method, "POST");
    assert.equal(call.url, origin + "/" + slug + "/api/data");
    assert.ok(!call.headers.referer);
    const data = JSON.parse(call.body);
    if (settings.connectionMode === "serviceAccount") {
      assert.equal(data.serviceAccountKey, settings.serviceAccountKey);
      assert.equal(data.folderId, settings.folderId);
      assert.ok(!data.folderUrl && !data.apiKey);
    } else {
      assert.equal(data.apiKey, settings.apiKey);
      assert.ok(!data.folderId && !data.serviceAccountKey);
    }
    const visible = await page.evaluate(() => document.body.innerText);
    assert.doesNotMatch(visible, /key-private|key-public|override/);
    return visible;
  }

  assert.match(await render(ok), /Foto 1 von 3/);
  assert.equal(await page.$("#photo-filename b"), null);
  const temporary = { error: "provider echoed key-private", errorKind: "transient" };
  assert.match(await render(temporary), /family/);
  assert.match(await render({ ...ok, imageUrl: "data:image/png;base64,AAAA" }), /family/);
  settings.serviceAccountKey = "replacement";
  assert.doesNotMatch(await render(temporary, "error"), /family/);
  assert.equal(await page.$eval("#photo-image", image => image.hasAttribute("src")), false);
  await render(ok);
  assert.doesNotMatch(await render({ ...temporary, errorKind: "auth" }, "error"), /family/);
  await render(ok);
  settings.folderId = "other";
  assert.doesNotMatch(await render("redirect", "error"), /family/);
  settings.connectionMode = "public";
  await render(ok);
  assert.match(await render({ ...temporary, errorKind: "empty" }, "error"), /Ordner ist leer/);
  assert.deepEqual(external, []);
  assert.doesNotMatch(logs.join(" "), /key-private|key-public/);
});

test("Drive settings stay quiet when standalone, and clear the private folder on key changes", browserOptions, async t => {
  const page = await newPage(t);
  const settings = origin + "/" + slug + "/settings.html";
  const host = "https://host.example.test";
  const calls = [];
  await page.setRequestInterception(true);
  page.on("request", async request => {
    const url = new URL(request.url());
    if (url.origin === host) {
      return request.respond({ contentType: "text/html", body: '<iframe src="' + settings + '"></iframe>' });
    }
    if (url.pathname === "/" + slug + "/api/folders") {
      calls.push(request);
      return request.respond({ contentType: "application/json", body: JSON.stringify({
        folders: [{ id: "folder", name: "<b>Private</b>", resourceKey: "private-resource" }],
      }) });
    }
    const asset = assets.get(url.pathname);
    if (!asset) return request.abort();
    return request.respond({ contentType: mime[url.pathname.split(".").at(-1)], body: await readFile(asset) });
  });
  await page.evaluateOnNewDocument(() => {
    window.updates = [];
    window.addEventListener("message", event => {
      if (event.data?.type === "UPDATE_SETTINGS" || event.data?.type === "SET_HEIGHT") {
        window.updates.push(event.data);
      }
    });
  });
  await page.goto(settings);
  await page.waitForFunction(() => document.getElementById("tab-public").innerText.length > 0);
  await page.click("#tab-private");
  assert.equal(await page.evaluate(() => window.updates.length), 0);
  await page.goto(host);
  const form = await (await page.$("iframe")).contentFrame();
  await page.evaluate(target => {
    document.querySelector("iframe").contentWindow.postMessage({ type: "INIT", data: {
      meta: { language: "de", pluginSettings: { connectionMode: "serviceAccount", apiKey: "public-key" } },
    } }, target);
  }, origin);
  await form.waitForFunction(() => document.querySelector("#tab-private").innerText === "Privater Ordner");
  await form.select("#order", "daily");
  assert.ok(await form.$eval("#label-slot", el => el.hidden));
  assert.equal(await form.$eval("#time-zone", el => el.value), "Europe/Berlin");
  await form.select("#time-zone", "America/New_York");
  await form.$eval("#sequence-start", el => {
    el.value = "2027-03-27";
    el.dispatchEvent(new Event("change"));
  });
  await page.waitForFunction(() => window.updates.some(({ payload }) =>
    payload?.sequenceStart === "2027-03-27" && payload.timeZone === "America/New_York" &&
    payload.order === "daily" && payload.slotMinutes === 60));
  await form.select("#order", "name");
  assert.ok(await form.$eval("#label-sequence", el => el.hidden));
  assert.ok(await form.$eval("#label-slot", el => !el.hidden));
  const key = JSON.stringify({ client_email: "test@example.iam.gserviceaccount.com", private_key: "test" });
  await form.$eval("#service-account-key", (input, value) => {
    input.value = value;
    input.dispatchEvent(new Event("input"));
  }, key);
  assert.equal(await form.$eval("#service-account-key", input => input.type), "password");
  await form.click("#load-folders");
  await form.waitForSelector("#folder-list:not([hidden])");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method(), "POST");
  assert.deepEqual(JSON.parse(calls[0].postData()), { serviceAccountKey: key });
  assert.equal(calls[0].url(), origin + "/" + slug + "/api/folders");
  assert.ok(!calls[0].headers().referer);
  assert.equal(await form.$("#folder-list b"), null);
  await form.select("#folder-list", "folder");
  await page.waitForFunction(() => window.updates.some(update => update.payload.folderId === "folder"));
  await form.$eval("#service-account-key", input => {
    input.value = "";
    input.dispatchEvent(new Event("input"));
  });
  await page.waitForFunction(() => window.updates.filter(u => u.type === "UPDATE_SETTINGS").at(-1)?.payload.serviceAccountKey === "");
  const saved = await page.evaluate(() => window.updates.filter(u => u.type === "UPDATE_SETTINGS").at(-1).payload);
  assert.equal(saved.folderId, "");
  assert.equal(saved.folderResourceKeyPrivate, "");
  assert.equal(saved.apiKey, "public-key");
  assert.ok(await form.$eval("#folder-list", node => node.hidden && !node.options.length));
});
