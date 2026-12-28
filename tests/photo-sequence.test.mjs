import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dailyIndex, sequenceDay } from "../applications/_shared/photo-sequence.js";
import { dailyIndex as immichIndex } from "../applications/immich-photos/api/data.js";
import drive from "../applications/google-drive-slideshow/api/data.js";
import nextcloud from "../applications/nextcloud-photos/api/data.js";

const sequence = { sequenceStart: "2027-03-27", timeZone: "Europe/Berlin" };
const at = value => Date.parse(value);

test("sequence follows civil days across both DST boundaries, leap day and New Year", () => {
  for (const [instant, start, zone, expected] of [
    ["2027-03-27T23:00Z", "2027-03-27", "Europe/Berlin", 1],
    ["2027-03-27T23:00Z", "2027-03-27", "UTC", 0],
    ["2027-03-28T22:00Z", "2027-03-27", "Europe/Berlin", 2],
    ["2027-10-31T22:59Z", "2027-10-31", "Europe/Berlin", 0],
    ["2027-10-31T23:00Z", "2027-10-31", "Europe/Berlin", 1],
    ["2028-03-01T00:00Z", "2028-02-28", "UTC", 2],
    ["2027-12-31T15:00Z", "", "Asia/Tokyo", 0],
    ["2027-12-31T15:00Z", "2027-12-30", "Asia/Tokyo", 2],
    ["2027-12-31T15:00Z", "2028-01-02", "Asia/Tokyo", 3],
  ]) {
    const input = { count: 4, sequenceStart: start, timeZone: zone, now: new Date(instant) };
    assert.equal(dailyIndex(input), expected);
    assert.equal(immichIndex(input), expected);
  }
  assert.equal(dailyIndex({ count: 0 }), 0);
  assert.throws(() => sequenceDay({ timeZone: "unknown/zone" }), /time zone/);
  for (const invalid of ["2027-02-29", "2027-13-01", "2027-03-00", "01.03.2027"]) {
    assert.throws(() => sequenceDay({ sequenceStart: invalid }), /Invalid sequence start/);
  }
});

test("Drive and Nextcloud advance once per local date and ignore any caller clock", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: at("2027-03-27T00:00Z") });
  for (const [time, index] of [
    ["2027-03-27T22:50Z", 1], ["2027-03-27T23:00Z", 2], ["2027-03-28T21:59Z", 2],
    ["2027-03-28T22:00Z", 3], ["2027-03-29T22:00Z", 4], ["2027-03-30T22:00Z", 5],
  ]) {
    t.mock.timers.setTime(at(time));
    const query = { ...sequence, now: "2000-01-01", slotMinutes: 1 };
    const g = await drive({ query: { ...query, order: "daily" } });
    const n = await nextcloud({ query: { ...query, selection: "sequence" } });
    assert.equal(g.index, (index - 1) % 3 + 1);
    assert.equal(n.index, (index - 1) % 4 + 1);
    assert.equal(g.name, ["alpine-evening.jpg", "coastal-path.jpg", "lake-morning.jpg"][g.index - 1]);
    assert.equal(n.photo.name, ["alpine-evening.jpg", "coastal-path.jpg", "lake-morning.jpg", "weekend-ridge.jpg"][n.index - 1]);
  }
});

test("existing time slots and Nextcloud selections ignore unused sequence fields", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: at("2027-03-27T23:10Z") });
  const invalid = { sequenceStart: "wrong", timeZone: "wrong" };
  const existing = await drive({ query: { order: "name", slotMinutes: 60, ...invalid } });
  assert.equal(existing.slot, Math.floor(Date.now() / 3600000));
  assert.equal(existing.slotMinutes, 60);
  assert.equal((await drive({ query: { order: "daily", ...invalid } })).errorKind, "sequence");
  for (const [selection, expected] of [[undefined, 3], ["daily", 3], ["number", 3], ["newest", 4], ["oldest", 1]]) {
    const data = await nextcloud({ query: { ...invalid, albumName: "Vögel", selection, photoNumber: 3 } });
    // The sample album has four entries. Its existing daily index is a UTC hash.
    assert.equal(data.index, expected);
  }
  await assert.rejects(nextcloud({ query: { selection: "sequence", ...invalid } }), /time zone/);
});

const account = { username: "test", appPassword: "test-app-password", albumName: "Family",
  serverUrl: "https://photos.example.test/nextcloud", ...sequence, selection: "sequence" };

test("Nextcloud sorts numerically, uses stable paths for ties, fetches only the selected photo", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: at("2027-03-27T12:00Z") });
  const calls = [];
  const files = [["c","IMG10"], ["b","IMG2"], ["a","IMG2"]];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(opts.redirect, "error");
    assert.equal(new URL(url).origin, "https://photos.example.test");
    assert.equal(opts.headers.authorization, "Basic " + Buffer.from("test:test-app-password").toString("base64"));
    if (opts.method === "PROPFIND") {
      return new Response(files.reverse().map(([path, name]) =>
        "<d:response><d:href>/images/" + path + "</d:href><d:displayname>" + name +
        ".png</d:displayname><d:getcontenttype>image/png</d:getcontenttype></d:response>").join(""));
    }
    calls.push(new URL(url).pathname);
    return new Response("png", { headers: { "content-type": "image/png" } });
  });
  for (const instant of ["2027-03-27T12:00Z", "2027-03-27T21:00Z", "2027-03-27T23:00Z", "2027-03-28T22:00Z"]) {
    t.mock.timers.setTime(at(instant));
    const result = await nextcloud({ query: account });
    assert.doesNotMatch(JSON.stringify(result), /test-app-password/);
    assert.equal(result.photo.imageDataUrl, "data:image/png;base64,cG5n");
  }
  assert.deepEqual(calls, ["/images/a", "/images/a", "/images/b", "/images/c"]);
});

test("Nextcloud GET fallback requires its header and ignores any password supplied in the query", async t => {
  const query = { ...account, passwordSource: "header", appPassword: "ignored" };
  await assert.rejects(nextcloud({ query }), /Missing Nextcloud app password header/);
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    calls.push(opts.headers.authorization);
    return new Response("", { status: 403 });
  });
  const request = { headers: { "x-nextcloud-app-password": "header-value" } };
  await assert.rejects(nextcloud({ query, request }), /403/);
  assert.deepEqual(calls, ["Basic " + Buffer.from("test:header-value").toString("base64")]);
});

test("Nextcloud rejects cross-origin resources and does not echo the upstream response", async t => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => ++calls === 1
    ? new Response("test-app-password", { status: 401 })
    : new Response("<response><href>https://other.example.test/a.jpg</href></response>"));
  await assert.rejects(nextcloud({ query: account }), { message: "Nextcloud album request failed with 401" });
  await assert.rejects(nextcloud({ query: account }), /different server/);
  assert.equal(calls, 2);
});

for (const [slug, field, original, added] of [
  ["apple-photos-gallery", "selection", "random", "daily"],
  ["nextcloud-photos", "selection", "daily", "sequence"],
  ["google-drive-slideshow", "order", "random", "daily"],
]) {
  test(slug + " keeps its default and exposes the optional local sequence", async () => {
    const manifest = JSON.parse(await readFile(new URL("../applications/" + slug + "/config.json", import.meta.url)));
    const fields = manifest.formSchema.properties;
    assert.equal(manifest.nativeSettings[field], original);
    assert.ok(fields[field].enum.includes(added));
    assert.equal(fields.sequenceStart.format, "date");
    assert.equal(fields.timeZone.format, "timezone");
    assert.equal(manifest.nativeSettings.timeZone, "Europe/Berlin");
    assert.equal(manifest.nativeSettings.sequenceStart, "");
    assert.equal(manifest.cachePreviewSettings, false);
  });
}
