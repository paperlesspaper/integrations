import test from "node:test";
import assert from "node:assert/strict";
import handler from "../applications/immich-photos/api/data.js";

const serverUrl = "https://photos.example.test";
const apiKey = "test-key";
const album = "11111111-1111-4111-8111-111111111111";
const otherAlbum = "22222222-2222-4222-8222-222222222222";
const photo = { id: "shared", type: "IMAGE", originalFileName: "A.jpg", visibility: "timeline" };
const load = query => handler({ query: { serverUrl, apiKey, ...query } });

function fakeServer(t, version, respond) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const url = new URL(input);
    assert.equal(url.origin, serverUrl);
    assert.equal(options.headers["x-api-key"], apiKey);
    assert.equal(options.redirect, "error");
    const path = url.pathname;
    const body = options.body && JSON.parse(options.body);
    calls.push({ path, body });
    if (path === "/api/server/version") {
      const [major, minor] = version;
      return Response.json({ major, minor, patch: 0 });
    }
    if (path.startsWith("/api/search/")) {
      assert.equal(options.method, "POST");
      return respond(path, body);
    }
    if (path.startsWith("/api/albums/")) return Response.json({ albumName: "Family" });
    assert.match(path, /^\/api\/assets\/[^/]+\/thumbnail$/);
    return new Response("photo", { headers: { "content-type": "image/jpeg" } });
  });
  return calls;
}

for (const version of [[3, 2], [4, 0]]) {
  test(`Immich ${version.join(".")} structured shared-album search keeps filters and excludes trash`, async t => {
    const calls = fakeServer(t, version, (path, body) => {
      assert.equal(path, "/api/search/random");
      assert.deepEqual(body, {
        filter: {
          type: { eq: "IMAGE" }, trashedAt: { eq: null },
          albumIds: { any: [album, otherAlbum] },
          visibility: { eq: "timeline" }, isFavorite: { eq: true },
          takenAt: { gte: "2026-01-01T00:00:00.000Z", lte: "2026-03-01T23:59:59.999Z" },
        },
        size: 1, withExif: true,
      });
      return Response.json([{ ...photo, ownerId: "another-member", isFavorite: true }]);
    });
    const result = await load({
      selection: "random", albumId: album + ", " + otherAlbum, onlyFavorites: "true",
      takenAfter: "2026-01-01", takenBefore: "2026-03-01", imagesFromDays: 2,
    });
    assert.equal(result.id, "shared");
    assert.equal(result.albumName, "Family");
    assert.ok(!JSON.stringify(result).includes(apiKey));
    assert.equal(calls.filter(c => c.path.endsWith("/thumbnail")).length, 1);
  });
}

for (const version of [[2, 7], [3, 1]]) {
  test(`Immich ${version.join(".")} picks across an entire album using flat metadata filters`, async t => {
    t.mock.method(Math, "random", () => 0.99);
    const calls = fakeServer(t, version, (path, body) => {
      assert.equal(path, "/api/search/metadata");
      assert.deepEqual(body, {
        page: body.page, order: "asc", size: 1000, withExif: true, type: "IMAGE",
        visibility: "timeline", albumIds: [album], isFavorite: true,
        takenAfter: "2026-01-01T00:00:00.000Z", takenBefore: "2026-01-02T23:59:59.999Z",
      });
      const first = body.page === 1;
      const items = first ? [{ id: "mine" }] : [{ id: "mine" }, photo, { id: "trash", isTrashed: true }];
      return Response.json({ assets: { items, nextPage: first ? "2" : null } });
    });
    const result = await load({ albumId: album, onlyFavorites: true, takenAfter: "2026-01-01", takenBefore: "2026-01-02" });
    assert.equal(result.id, "shared");
    assert.equal(result.matchCount, 2);
    assert.deepEqual(calls.filter(c => c.body).map(c => c.body.page), [1, 2]);
  });
}

for (const [major, minor] of [[3, 0], [3, 2]]) {
  test(`Immich ${major}.${minor} uses the correct sort and rolling date range for each mode`, async t => {
    const modern = minor >= 2;
    const calls = fakeServer(t, [major, minor], (path, body) => {
      if (path === "/api/search/random") return Response.json([photo]);
      return Response.json({ assets: { items: [photo], total: 1 } });
    });
    const now = Date.now();
    for (const selection of ["random", "oldest", "newest"]) {
      await load({ selection, visibility: "all", imagesFromDays: "30" });
      const { path, body } = calls.filter(c => c.body).at(-1);
      const random = selection === "random";
      assert.equal(path, random ? "/api/search/random" : "/api/search/metadata");
      assert.equal(body.size, 1);
      const direction = selection === "oldest" ? "asc" : "desc";
      assert.equal(body.page, modern || random ? undefined : 1);
      assert.equal(body.order, modern || random ? undefined : direction);
      assert.deepEqual(body.orderBy, modern && !random ? { direction } : undefined);
      assert.equal(body.filter?.visibility, undefined);
      assert.equal(body.visibility, undefined);
      assert.equal(Boolean(body.filter), modern);
      const after = Date.parse(modern ? body.filter.takenAt.gte : body.takenAfter);
      assert.ok(after >= now - 30 * 86400000 && after <= Date.now() - 30 * 86400000);
    }
  });
}

test("daily selection follows nextCursor, keeps all filters and sorts across pages", async t => {
  const calls = fakeServer(t, [4, 0], (path, body) => {
    assert.equal(path, "/api/search/metadata");
    assert.equal(body.page, undefined);
    assert.equal(body.order, undefined);
    assert.deepEqual(body.orderBy, { direction: "asc" });
    assert.equal(body.size, 1000);
    assert.deepEqual(body.filter.albumIds, { any: [album] });
    assert.deepEqual(body.filter.trashedAt, { eq: null });
    assert.deepEqual(body.filter.visibility, { eq: "timeline" });
    const first = { id: "z", originalFileName: "Z.jpg" };
    const items = body.cursor ? [photo, first, { id: "bad", visibility: "hidden" }] : [first];
    return Response.json({ assets: { items, nextCursor: body.cursor ? null : "opaque-token" } });
  });
  const sequenceStart = new Date().toISOString().slice(0, 10);
  const result = await load({ selection: "daily", sequenceStart, sortBy: "fileName", timeZone: "UTC", albumId: album });
  assert.equal(result.sequenceIndex, 1);
  assert.equal(result.total, 2);
  assert.equal(result.id, photo.id);
  assert.deepEqual(calls.filter(c => c.body).map(c => c.body.cursor), [undefined, "opaque-token"]);
});

test("repeated cursors stop the scan before downloading an incomplete sequence", async t => {
  const calls = fakeServer(t, [3, 2], () => Response.json({ assets: { items: [photo], nextCursor: "loop" } }));
  await assert.rejects(load({ selection: "daily" }), /Repeated Immich search cursor/);
  assert.equal(calls.length, 3);
});

test("random selection rejects trash, videos and mismatched visibility before downloading", async t => {
  const calls = fakeServer(t, [4, 0], () => Response.json([
    { ...photo, trashedAt: "2026-01-01" }, { ...photo, type: "VIDEO" }, { ...photo, visibility: "archive" },
  ]));
  await assert.rejects(load({}), /No matching Immich/);
  assert.equal(calls.length, 2);
});

test("validation and authentication errors never drop explicit archive/hidden filters", async t => {
  const calls = fakeServer(t, [3, 1], (_, body) =>
    Response.json({ message: "Validation failed" }, { status: body.visibility === "timeline" ? 401 : 400 }));
  for (const visibility of ["archive", "hidden", "timeline"]) {
    await assert.rejects(load({ visibility }), /Validation failed/);
  }
  assert.equal(calls.filter(c => c.body).length, 3);
});

test("a server override cannot reuse a key belonging to the configured server", async t => {
  const saved = { ...process.env };
  t.after(() => {
    for (const key of ["IMMICH_SERVER_URL", "IMMICH_API_KEY"]) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });
  process.env.IMMICH_SERVER_URL = serverUrl;
  process.env.IMMICH_API_KEY = apiKey;
  const calls = fakeServer(t, [3, 2], () => Response.json([photo]));
  await assert.rejects(load({ serverUrl: "https://other.example.test", apiKey: "" }), /API key is required/);
  assert.equal(calls.length, 0);
  assert.equal((await load({ serverUrl: serverUrl + "/api/", apiKey: "" })).id, photo.id);
});
