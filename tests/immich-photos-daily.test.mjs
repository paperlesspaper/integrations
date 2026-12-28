import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import handler, { dailyIndex, sortForSequence } from "../applications/immich-photos/api/data.js";

const assets = Array.from({ length: 365 }, (_, i) => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
  originalFileName: `IMG_${String(i).padStart(4, "0")}.jpg`,
  localDateTime: new Date(Date.UTC(2020, 0, 1) + i * 86400000).toISOString(),
  exifInfo: {},
}));

function startFakeImmich({ rejectVisibility = false } = {}) {
  const calls = [];
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const body = raw ? JSON.parse(raw) : {};
      calls.push({ url: req.url, body });
      if (req.url.startsWith("/api/search/metadata")) {
        if (rejectVisibility && body.visibility) {
          res.writeHead(400, { "content-type": "application/json" });
          return res.end(JSON.stringify({ message: "Validation failed" }));
        }
        const size = Math.min(body.size || 250, 150);
        const page = body.page || 1;
        // shuffled server order to prove client-side sorting
        const pool = [...assets].reverse();
        const items = pool.slice((page - 1) * size, page * size);
        const nextPage = page * size < pool.length ? String(page + 1) : null;
        res.writeHead(200, { "content-type": "application/json" });
        return res.end(JSON.stringify({ assets: { items, count: items.length, total: pool.length, nextPage } }));
      }
      if (req.url.startsWith("/api/assets/")) {
        res.writeHead(200, { "content-type": "image/jpeg" });
        return res.end(Buffer.from([0xff, 0xd8, 0xff]));
      }
      if (req.url.startsWith("/api/albums/")) {
        res.writeHead(200, { "content-type": "application/json" });
        return res.end(JSON.stringify({ albumName: "365", assetCount: 365 }));
      }
      res.writeHead(404).end();
    });
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve({ server, calls, url: `http://127.0.0.1:${server.address().port}` })),
  );
}

test("every photo appears exactly once in 365 days", () => {
  const seen = new Set();
  for (let d = 0; d < 365; d++) {
    const now = new Date(Date.UTC(2027, 0, 1, 12) + d * 86400000);
    seen.add(dailyIndex({ sequenceStart: "2027-01-01", timeZone: "Europe/Berlin", count: 365, now }));
  }
  assert.equal(seen.size, 365);
  const day366 = new Date(Date.UTC(2028, 0, 1, 12));
  assert.equal(dailyIndex({ sequenceStart: "2027-01-01", timeZone: "Europe/Berlin", count: 365, now: day366 }), 0);
});

test("day changes at local midnight, not UTC", () => {
  // 2027-01-01 23:30 UTC is already 2 January in Berlin
  const now = new Date(Date.UTC(2027, 0, 1, 23, 30));
  assert.equal(dailyIndex({ sequenceStart: "2027-01-01", timeZone: "Europe/Berlin", count: 365, now }), 1);
  assert.equal(dailyIndex({ sequenceStart: "2027-01-01", timeZone: "UTC", count: 365, now }), 0);
});

test("dates before the start wrap around instead of failing", () => {
  const now = new Date(Date.UTC(2026, 11, 31, 12));
  assert.equal(dailyIndex({ sequenceStart: "2027-01-01", timeZone: "Europe/Berlin", count: 365, now }), 364);
});

test("sequence order by capture date and by file name", () => {
  const sorted = sortForSequence([...assets].reverse());
  assert.equal(sorted[0].originalFileName, "IMG_0000.jpg");
  const byName = sortForSequence([assets[2], assets[0], assets[1]], "fileName");
  assert.deepEqual(byName.map((a) => a.originalFileName), ["IMG_0000.jpg", "IMG_0001.jpg", "IMG_0002.jpg"]);
});

test("handler pages through the album and retries without visibility", async () => {
  const fake = await startFakeImmich({ rejectVisibility: true });
  try {
    const photo = await handler({
      query: {
        serverUrl: fake.url,
        apiKey: "test",
        selection: "daily",
        albumId: "11111111-1111-4111-8111-111111111111",
        sequenceStart: "2020-01-01",
        timeZone: "UTC",
        visibility: "timeline",
      },
    });
    assert.equal(photo.matchCount, 365);
    assert.ok(photo.sequenceIndex >= 1 && photo.sequenceIndex <= 365);
    const expected = dailyIndex({ sequenceStart: "2020-01-01", timeZone: "UTC", count: 365 });
    assert.equal(photo.id, assets[expected].id);
    const searches = fake.calls.filter(c => c.url === "/api/search/metadata");
    assert.deepEqual(searches.map(c => c.body.page), [1, 1, 2, 3]);
    assert.deepEqual(searches.map(c => c.body.visibility), ["timeline", undefined, undefined, undefined]);
  } finally {
    fake.server.close();
  }
});

test("local calendar days survive DST, leap years, and the optional January reset", () => {
  const index = (now, start) => dailyIndex({
    now: new Date(now), sequenceStart: start, timeZone: "Europe/Berlin", count: 10,
  });
  assert.equal(index("2026-03-29T22:00:00Z", "2026-03-29"), 1);
  assert.equal(index("2026-10-25T22:55:00Z", "2026-10-25"), 0);
  assert.equal(index("2028-03-01T10:00:00Z", "2028-02-28"), 2);
  assert.equal(index("2026-12-31T23:15:00Z"), 0);
  assert.throws(() => index("2026-12-31T23:15:00Z", "2026-02-29"), /Invalid sequence start/);
  assert.throws(() => dailyIndex({ timeZone: "Mars/Base", count: 3 }), /time zone/);
});

test("sorts instants across offsets with stable name and ID ties", () => {
  const photos = [
    { id: "c", originalFileName: "A", localDateTime: "2026-08-01T00:00:00Z" },
    { id: "b", originalFileName: "B", localDateTime: "2026-08-01T01:00:00+02:00" },
    { id: "a", originalFileName: "B", localDateTime: "2026-08-01T01:00:00+02:00" },
  ];
  assert.deepEqual(sortForSequence(photos).map(x => x.id), ["a", "b", "c"]);
  assert.deepEqual(sortForSequence(photos, "fileName").map(x => x.id), ["c", "a", "b"]);
});
