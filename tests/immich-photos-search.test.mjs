import test from "node:test";
import assert from "node:assert/strict";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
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
    assert.equal(options.redirect, "manual");
    const path = url.pathname;
    const body = options.body && JSON.parse(options.body);
    calls.push({ path, body });
    if (path === "/api/server/version") {
      if (typeof version === "function") return version(options);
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
    await assert.rejects(load({ visibility }), visibility === "timeline" ? /401/ : /Validation failed/);
  }
  assert.equal(calls.filter(c => c.body).length, 3);
});

function configureKey(t) {
  const saved = { ...process.env };
  t.after(() => {
    for (const key of ["IMMICH_SERVER_URL", "IMMICH_API_KEY"]) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });
  process.env.IMMICH_API_KEY = apiKey;
  delete process.env.IMMICH_SERVER_URL;
}

test("a server override cannot reuse a key belonging to the configured server", async t => {
  configureKey(t);
  process.env.IMMICH_SERVER_URL = serverUrl;
  const calls = fakeServer(t, [3, 2], () => Response.json([photo]));
  await assert.rejects(load({ serverUrl: "https://other.example.test", apiKey: "" }), /API key is required/);
  assert.equal(calls.length, 0);
  assert.equal((await load({ serverUrl: serverUrl + "/api/", apiKey: "" })).id, photo.id);
});

test("an environment-only key is bound to the server's own manifest, never to a client default", async t => {
  configureKey(t);
  const root = await mkdtemp(join(tmpdir(), "immich-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "api"));
  const file = join(root, "api", "data.mjs");
  await copyFile(new URL("../applications/immich-photos/api/data.js", import.meta.url), file);
  const { default: deployed } = await import(pathToFileURL(file));
  const calls = fakeServer(t, [3, 2], () => Response.json([photo]));
  const form = url => deployed({
    query: { serverUrl: url, nativeSettings: { serverUrl: url }, apiKey: "" },
    request: { headers: { host: new URL(url).host, origin: url } },
  });
  const configure = url => writeFile(join(root, "config.json"), JSON.stringify({ nativeSettings: { serverUrl: url } }));
  await configure("");
  await assert.rejects(form(serverUrl), /IMMICH_SERVER_URL/);
  await configure(serverUrl + "/api/");
  for (const url of [serverUrl + ".elsewhere.test", serverUrl + ":444", serverUrl + "/proxy",
    "http://photos.example.test", "https://photos.example.test@elsewhere.test"]) {
    await assert.rejects(form(url), /API key is required|credentials/);
  }
  assert.equal(calls.length, 0);
  assert.equal((await form(serverUrl)).id, photo.id);
  process.env.IMMICH_SERVER_URL = "https://other.example.test";
  await assert.rejects(form(serverUrl), /API key is required/);
});

test("GET reads the key header and fails closed if a proxy strips it", async t => {
  configureKey(t);
  process.env.IMMICH_SERVER_URL = serverUrl;
  const calls = fakeServer(t, [3, 2], () => Response.json([photo]));
  const query = { serverUrl, keySource: "header" };
  await assert.rejects(handler({ query, request: { headers: {} } }), /Missing X-Immich-Api-Key/);
  assert.equal(calls.length, 0);
  delete process.env.IMMICH_API_KEY;
  const request = { method: "GET", headers: { "x-immich-api-key": apiKey } };
  assert.equal((await handler({ query, request })).id, photo.id);
});

test("unavailable version probes keep flat album, date, visibility and favorite filters", async t => {
  const versions = [
    ...[401, 403, 404, 405, 502].map(status => () => new Response("", { status })),
    () => new Response("<html>login</html>"),
    () => { throw new Error("Offline"); },
    () => { throw new DOMException("Timed out", "TimeoutError"); },
  ];
  const count = versions.length;
  const calls = fakeServer(t, () => versions.shift()(), () => Response.json({ assets: { items: [photo] } }));
  for (let i = 0; i < count; i++) {
    const result = await load({ selection: "oldest", albumId: album, onlyFavorites: true, takenAfter: "2026-01-01" });
    assert.equal(result.id, photo.id);
  }
  const searches = calls.filter(c => c.body);
  assert.equal(searches.length, count);
  for (const { body } of searches) {
    assert.deepEqual(body, {
      type: "IMAGE", albumIds: [album], isFavorite: true, visibility: "timeline",
      takenAfter: "2026-01-01T00:00:00.000Z", order: "asc", page: 1, size: 1, withExif: true,
    });
  }
});

test("a failed version probe never hides search authentication errors or exposes upstream errors", async t => {
  const calls = fakeServer(t, () => new Response("", { status: 403 }),
    () => Response.json({ message: "x-api-key: " + apiKey }, { status: 401 }));
  await assert.rejects(load({}), { message: "Immich request failed with 401" });
  assert.equal(calls.length, 2);
});

test("same API redirects preserve search bodies and image headers", async t => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const url = new URL(input);
    calls.push({ url, options });
    if (url.pathname === "/photos/api/server/version") return Response.json({ major: 3, minor: 2 });
    if (url.pathname === "/photos/api/search/random") return Response.redirect(serverUrl + "/photos/api/redirected", 307);
    if (url.pathname === "/photos/api/redirected") return Response.json([photo]);
    if (url.pathname.endsWith("/thumbnail")) return new Response(null, { status: 302, headers: { location: "./preview" } });
    return new Response("photo");
  });
  const result = await load({ serverUrl: serverUrl + "/photos", onlyFavorites: true });
  assert.equal(result.id, photo.id);
  assert.equal(calls.length, 5);
  for (const { url, options } of calls) {
    assert.equal(url.origin, serverUrl);
    assert.ok(!url.href.includes(apiKey));
    assert.equal(options.headers["x-api-key"], apiKey);
    assert.equal(options.redirect, "manual");
  }
  assert.equal(calls[2].options.method, "POST");
  assert.equal(calls[2].options.body, calls[1].options.body);
  assert.equal(calls[4].url.pathname, "/photos/api/assets/shared/preview");
});

test("redirects cannot move a key to another server, port, protocol or API prefix", async t => {
  configureKey(t);
  process.env.IMMICH_SERVER_URL = serverUrl;
  let location;
  const calls = [];
  t.mock.method(globalThis, "fetch", async input => {
    calls.push(input);
    if (input.endsWith("/version")) return Response.json({ major: 3, minor: 2 });
    return new Response(null, { status: 307, headers: { location } });
  });
  for (location of ["//elsewhere.test/api/", "https://photos.example.test:444/api/path",
    "http://photos.example.test/api/path", "https://name@photos.example.test/api/",
    "/api-other", "/api/../login", "/api/%2f..%2flogin", "/api/%252e%252e/login", "/api/path?key=" + apiKey]) {
    calls.length = 0;
    await assert.rejects(load({ apiKey: "" }), /Unsafe Immich redirect/);
    assert.deepEqual(calls, [serverUrl + "/api/server/version", serverUrl + "/api/search/random"]);
  }
  location = "/api/search/random";
  calls.length = 0;
  await assert.rejects(load({ apiKey: "" }), /Too many Immich redirects/);
  assert.equal(calls.length, 7);
});

test("a legacy random album includes page 21, without double-counting shared photos", async t => {
  t.mock.method(Math, "random", () => 0.999999);
  const calls = fakeServer(t, [3, 1], (_, body) => {
    const page = body.page;
    const items = Array.from({ length: 1000 }, (_, i) => ({ id: page + "-" + i }));
    if (page === 21) items.splice(0, 1000, { id: "1-0" }, photo, { id: "trash", isTrashed: true });
    return Response.json({ assets: { items, nextPage: page === 21 ? null : String(page + 1) } });
  });
  const result = await load({ albumId: album, onlyFavorites: true });
  assert.equal(result.id, photo.id);
  assert.equal(result.matchCount, 20001);
  assert.equal(result.total, 20001);
  assert.equal(calls.filter(c => c.path.includes("/assets/")).length, 1);
  assert.equal(calls.filter(c => c.body?.isFavorite && c.body.albumIds[0] === album).length, 21);
});

test("daily selection follows more than twenty cursor pages", async t => {
  const calls = fakeServer(t, [3, 2], (_, body) => {
    const page = Number(body.cursor || 1);
    return Response.json({ assets: {
      items: [photo, { id: String(page) }], nextCursor: page < 25 ? String(page + 1) : null,
    } });
  });
  assert.equal((await load({ selection: "daily" })).matchCount, 26);
  assert.equal(calls.filter(c => c.body).length, 25);
});

test("a slow legacy album falls back to one filtered random search, never a partial sequence", async t => {
  const timer = AbortSignal.timeout;
  let controller;
  t.mock.method(AbortSignal, "timeout", ms => {
    if (ms !== 20_000) return timer(ms);
    controller = new AbortController();
    return controller.signal;
  });
  const calls = fakeServer(t, [3, 1], path => {
    if (path === "/api/search/random") return Response.json([photo]);
    controller.abort();
    return Response.json({ assets: { items: [{ id: "partial" }], nextPage: "2" } });
  });
  const query = { albumId: album, onlyFavorites: true, takenAfter: "2026-01-01" };
  assert.equal((await load(query)).id, photo.id);
  await assert.rejects(load({ ...query, selection: "daily" }), { name: "AbortError" });
  const random = calls.filter(c => c.path.endsWith("/random"));
  assert.equal(random.length, 1);
  assert.deepEqual(random[0].body, {
    type: "IMAGE", albumIds: [album], size: 1, withExif: true, visibility: "timeline",
    isFavorite: true, takenAfter: "2026-01-01T00:00:00.000Z",
  });
});

test("non-advancing page numbers do not trigger a retry or a partial download", async t => {
  const calls = fakeServer(t, [3, 1], () => Response.json({ assets: { items: [photo], nextPage: "1" } }));
  await assert.rejects(load({ albumId: album }), /Invalid Immich search page/);
  assert.equal(calls.length, 2);
});
