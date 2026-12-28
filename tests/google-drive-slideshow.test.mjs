import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import handler, {
  clampSlotMinutes,
  inferConnectionMode,
  parseFolderInput,
  pickIndex,
  sortFiles,
} from "../applications/google-drive-slideshow/api/data.js";
import {
  normalizeServiceAccountKeyInput,
  parseServiceAccountKey,
  sanitizeServiceAccountKeyText,
} from "../applications/google-drive-slideshow/api/lib/serviceAccount.js";
import { driveErrorKind, DriveSlideshowError, readBytes } from "../applications/google-drive-slideshow/api/lib/http.js";
import { thumbnailUrl } from "../applications/google-drive-slideshow/api/lib/drive.js";

import { inferConnectionMode as inferConnectionModeShared } from "../applications/google-drive-slideshow/assets/drive-connection.js";
import foldersHandler from "../applications/google-drive-slideshow/api/folders.js";
import {
  normalizeBrightnessBoost,
  brightnessBoostEpdMeta,
  defaultEpdOptimizeMeta,
} from "../applications/google-drive-slideshow/assets/brightness-boost.js";

test("inferConnectionMode honors explicit public when service account fields are present", () => {
  assert.equal(
    inferConnectionMode({
      connectionMode: "public",
      folderUrl: "https://drive.google.com/drive/folders/pub",
      apiKey: "key",
      serviceAccountKey: '{"client_email":"a@b.iam.gserviceaccount.com"}',
      folderId: "private-folder",
    }),
    "public",
  );
});

test("inferConnectionMode honors explicit serviceAccount when public fields are present", () => {
  assert.equal(
    inferConnectionMode({
      connectionMode: "serviceAccount",
      folderUrl: "https://drive.google.com/drive/folders/pub",
      apiKey: "key",
      serviceAccountKey: '{"client_email":"a@b.iam.gserviceaccount.com"}',
      folderId: "private-folder",
    }),
    "serviceAccount",
  );
});

test("inferConnectionMode falls back to credentials when connectionMode is missing", () => {
  assert.equal(
    inferConnectionMode({
      serviceAccountKey: '{"client_email":"a@b.iam.gserviceaccount.com"}',
      folderId: "private-folder",
    }),
    "serviceAccount",
  );
  assert.equal(
    inferConnectionMode({
      folderUrl: "https://drive.google.com/drive/folders/pub",
      apiKey: "key",
    }),
    "public",
  );
});

test("shared inferConnectionMode matches data re-export", () => {
  const query = {
    connectionMode: "serviceAccount",
    serviceAccountKey: "x",
    folderId: "abc",
  };
  assert.equal(inferConnectionMode(query), inferConnectionModeShared(query));
});

test("parseFolderInput accepts raw folder ID", () => {
  assert.deepEqual(parseFolderInput("1a2b3c-d4e5"), {
    folderId: "1a2b3c-d4e5",
    resourceKey: "",
  });
});

test("parseFolderInput parses /folders/ URL and resourcekey", () => {
  const url =
    "https://drive.google.com/drive/folders/abc123XYZ?resourcekey=0-abc%2Bdef";
  assert.deepEqual(parseFolderInput(url), {
    folderId: "abc123XYZ",
    resourceKey: "0-abc+def",
  });
});

test("parseFolderInput parses open?id= URL", () => {
  assert.deepEqual(
    parseFolderInput("https://drive.google.com/open?id=folderId99"),
    { folderId: "folderId99", resourceKey: "" },
  );
});

test("parseFolderInput rejects invalid URLs as a settings error", () => {
  try {
    parseFolderInput("https://example.com/no-folder-here");
    assert.fail("expected throw");
  } catch (error) {
    assert.match(error.message, /folder ID/);
    assert.equal(error.errorKind, "auth");
  }
  assert.throws(() => parseFolderInput("https://drive.google.com/"), (error) => {
    assert.match(error.message, /folder ID/);
    assert.equal(error.errorKind, "auth");
    return true;
  });
});

test("clampSlotMinutes clamps and defaults", () => {
  assert.equal(clampSlotMinutes(0), 1);
  assert.equal(clampSlotMinutes(2000), 1440);
  assert.equal(clampSlotMinutes("90"), 90);
  assert.equal(clampSlotMinutes("nope"), 60);
});

test("sortFiles orders by name", () => {
  const files = [{ name: "b.jpg" }, { name: "a.jpg" }];
  assert.deepEqual(sortFiles(files, "name").map((f) => f.name), ["a.jpg", "b.jpg"]);
});

test("pickIndex walks sequential slots modulo length", () => {
  assert.equal(pickIndex(3, "name", 0, "paper"), 0);
  assert.equal(pickIndex(3, "name", 1, "paper"), 1);
  assert.equal(pickIndex(3, "name", 3, "paper"), 0);
});

test("pickIndex random is stable for paperId and slot", () => {
  const a = pickIndex(10, "random", 42, "kitchen");
  const b = pickIndex(10, "random", 42, "kitchen");
  const c = pickIndex(10, "random", 42, "other");
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test("only HTTPS thumbnail URLs on Google photo hosts are eligible for the bearer", () => {
  assert.equal(thumbnailUrl("https://lh3.googleusercontent.com/foo=s220?x=1"),
    "https://lh3.googleusercontent.com/foo=s1600?x=1");
  for (const url of ["https://lh3.googleusercontent.com.example.org/foo", "https://example.test/",
    "https://lh3.googleusercontent.com:9999/f", "http://lh3.googleusercontent.com/abc",
    "https://x@lh3.googleusercontent.com/test", "https://127.0.0.1/", "invalid"]) {
    assert.equal(thumbnailUrl(url), undefined);
  }
});

test("handler returns sample when folder and key are empty", async () => {
  const result = await handler({ query: {} });
  assert.equal(result.source, "sample");
  assert.ok(result.total >= 1);
  assert.ok(result.imageUrl.startsWith("data:image/svg+xml"));
});

test("handler returns auth error when folder URL missing for public mode", async () => {
  const result = await handler({ query: { apiKey: "key-only", connectionMode: "public" } });
  assert.equal(result.errorKind, "auth");
  assert.match(result.error, /folder URL or ID/i);
});

test("handler returns auth error when API key missing for public mode", async () => {
  const result = await handler({
    query: { folderUrl: "https://drive.google.com/drive/folders/abc", connectionMode: "public" },
  });
  assert.equal(result.errorKind, "auth");
  assert.match(result.error, /API key/i);
});

test("handler returns auth error when service account key missing", async () => {
  const result = await handler({
    query: { connectionMode: "serviceAccount", folderId: "abc123" },
  });
  assert.equal(result.errorKind, "auth");
  assert.match(result.error, /JSON key/i);
});

test("handler returns auth error when private folder not chosen", async () => {
  const result = await handler({
    query: {
      connectionMode: "serviceAccount",
      serviceAccountKey: '{"client_email":"a@b.iam.gserviceaccount.com","private_key":"x"}',
    },
  });
  assert.equal(result.errorKind, "auth");
  assert.match(result.error, /folder/i);
});

test("handler returns empty errorKind when folder has no images", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ files: [] }));

  const result = await handler({
    query: {
      connectionMode: "public",
      folderUrl: "https://drive.google.com/drive/folders/abc123XYZ",
      apiKey: "test-key",
    },
  });

  assert.equal(result.errorKind, "empty");
  assert.match(result.error, /empty/i);
});

test("handler returns unsupported when folder has only non-images", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({
    files: [{ id: "doc1", name: "notes.txt", mimeType: "text/plain" }],
  }));

  const result = await handler({
    query: {
      connectionMode: "public",
      folderUrl: "https://drive.google.com/drive/folders/abc123XYZ",
      apiKey: "test-key",
    },
  });

  assert.equal(result.errorKind, "unsupported");
  assert.match(result.error, /supported images/i);
});

test("driveErrorKind maps HTTP status", () => {
  assert.equal(driveErrorKind(400), "auth");
  assert.equal(driveErrorKind(401), "auth");
  assert.equal(driveErrorKind(403), "auth");
  assert.equal(driveErrorKind(404), "auth");
  assert.equal(driveErrorKind(500), "transient");
  assert.equal(driveErrorKind(429), "transient");
});

const publicQuery = { folderUrl: "https://drive.google.com/drive/folders/public?resourcekey=folder-key", apiKey: "test-key" };
const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const serviceAccountKey = {
  client_email: "robot@example.iam.gserviceaccount.com",
  private_key: privateKey.export({ type: "pkcs8", format: "pem" }),
  token_uri: "https://untrusted.example.test/token",
};
const privateQuery = { connectionMode: "serviceAccount", serviceAccountKey, folderId: "private" };
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
const photo = { id: "photo", name: "photo.png", mimeType: "image/png", resourceKey: "photo-key" };

function mockGoogle(t, ...pages) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url: new URL(url), ...options });
    const data = pages.shift();
    if (data instanceof Error) throw data;
    if (!data) throw new Error("Unexpected request");
    return data instanceof Response ? data : Response.json(data);
  });
  return calls;
}

test("adapter errors never reflect Google diagnostics or credentials", async t => {
  mockGoogle(t, Response.json({ error: { message: "test-key" } }, { status: 403 }),
    Response.json({ error_description: "private-account" }, { status: 401 }),
    new Error("token in URL"));
  for (const result of [await handler({ query: publicQuery }), await foldersHandler({ query: privateQuery }),
    await handler({ query: privateQuery })]) {
    assert.ok(result.error);
    assert.doesNotMatch(JSON.stringify(result), /test-key|private-account|token in URL/);
  }
});

test("only POST bodies can supply connection settings", async t => {
  const calls = mockGoogle(t);
  const post = { method: "POST", headers: { "content-type": "application/json" } };
  for (const request of [{ method: "GET" }, { ...post, url: "/api/data?apiKey=bad" },
    { ...post, headers: { "content-type": "text/plain" } },
    { ...post, headers: { ...post.headers, "sec-fetch-site": "cross-site" } }]) {
    for (const action of [handler, foldersHandler]) {
      const result = await action({ query: privateQuery, request });
      assert.equal(result.errorKind, "auth");
    }
  }
  assert.equal(calls.length, 0);
});

test("folders handler requires service account key", async () => {
  const result = await foldersHandler({ query: {} });
  assert.equal(result.errorKind, "auth");
  assert.match(result.error, /JSON key/i);
});

test("folders handler returns sorted folders", async (t) => {
  mockGoogle(t, { access_token: "tok" },
    { files: [{ id: "b-id", name: "Beta" }], nextPageToken: "2" },
    { files: [{ id: "a-id", name: "Alpha" }, { id: "b-id", name: "Beta" }] });
  const result = await foldersHandler({ query: privateQuery });

  assert.ok(Array.isArray(result.folders));
  assert.equal(result.folders.length, 2);
  assert.deepEqual(result.folders.map((f) => f.name), ["Alpha", "Beta"]);
});

test("parseServiceAccountKey accepts parsed service account objects", () => {
  const parsed = parseServiceAccountKey({
    client_email: "robot@example.iam.gserviceaccount.com",
    private_key: "-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n",
  });
  assert.equal(parsed.clientEmail, "robot@example.iam.gserviceaccount.com");
});

test("normalizeServiceAccountKeyInput stringifies object credentials", () => {
  const object = {
    client_email: "robot@example.iam.gserviceaccount.com",
    private_key: "-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n",
  };
  assert.equal(
    normalizeServiceAccountKeyInput(object),
    JSON.stringify(object),
  );
});

test("parseServiceAccountKey accepts JSON with non-breaking space indentation", () => {
  const nbsp = "\u00a0";
  const json = `{\n${nbsp}${nbsp}"client_email": "robot@example.iam.gserviceaccount.com",\n${nbsp}${nbsp}"private_key": "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n"\n}`;
  const parsed = parseServiceAccountKey(json);
  assert.equal(parsed.clientEmail, "robot@example.iam.gserviceaccount.com");
});

test("sanitizeServiceAccountKeyText normalizes nbsp and strips format chars", () => {
  assert.equal(sanitizeServiceAccountKeyText("a\u00a0b"), "a b");
  assert.equal(sanitizeServiceAccountKeyText("ok\u200bhere"), "okhere");
});

test("parseServiceAccountKey accepts double-encoded JSON strings", () => {
  const object = {
    client_email: "robot@example.iam.gserviceaccount.com",
    private_key: "-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n",
  };
  const parsed = parseServiceAccountKey(JSON.stringify(JSON.stringify(object)));
  assert.equal(parsed.clientEmail, "robot@example.iam.gserviceaccount.com");
});

test("parseServiceAccountKey rejects corrupted object string", () => {
  assert.throws(() => parseServiceAccountKey("[object Object]"), /corrupted/i);
});

test("parseServiceAccountKey rejects invalid JSON", () => {
  assert.throws(() => parseServiceAccountKey("not-json"), DriveSlideshowError);
});

test("parseServiceAccountKey requires client_email and private_key", () => {
  assert.throws(() => parseServiceAccountKey("{}"), /client_email/);
});

test("parseServiceAccountKey accepts client_email and private_key", () => {
  const parsed = parseServiceAccountKey(
    JSON.stringify({
      client_email: "robot@example.iam.gserviceaccount.com",
      private_key: "-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n",
    }),
  );
  assert.equal(parsed.clientEmail, "robot@example.iam.gserviceaccount.com");
  assert.ok(parsed.privateKey.includes("BEGIN PRIVATE KEY"));
});

test("normalizeBrightnessBoost parses enum labels and clamps", () => {
  assert.equal(normalizeBrightnessBoost("0 - Off"), 0);
  assert.equal(normalizeBrightnessBoost(""), 0);
  assert.equal(normalizeBrightnessBoost("bogus"), 0);
  assert.equal(normalizeBrightnessBoost("1"), 1);
  assert.equal(normalizeBrightnessBoost("3 - Max"), 3);
  assert.equal(normalizeBrightnessBoost(2), 2);
  assert.equal(normalizeBrightnessBoost(99), 3);
  assert.equal(normalizeBrightnessBoost(-2), 0);
});

test("brightnessBoostEpdMeta is natural at level 0 and exposure increases", () => {
  assert.deepEqual(defaultEpdOptimizeMeta(), { intent: "natural" });
  assert.equal(brightnessBoostEpdMeta(0), null);

  const exposures = [1, 2, 3].map(
    (level) =>
      brightnessBoostEpdMeta(level).imageAdjustmentOptions.toneMapping.exposure,
  );
  assert.ok(exposures[0] < exposures[1]);
  assert.ok(exposures[1] < exposures[2]);
});

const configPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../applications/google-drive-slideshow/config.json",
);

const NATIVE_SETTINGS_KEYS = [
  "connectionMode",
  "folderUrl",
  "folderResourceKey",
  "apiKey",
  "serviceAccountKey",
  "serviceAccountEmail",
  "folderId",
  "folderName",
  "folderResourceKeyPrivate",
  "order",
  "fit",
  "slotMinutes",
  "sequenceStart",
  "timeZone",
  "showFilename",
  "brightnessBoost",
];

test("custom settings are declared, masked and hidden in the generic form", async () => {
  const config = JSON.parse(await readFile(configPath, "utf8"));
  assert.equal(config.settingsPage, "./settings.html");
  assert.equal(config.settingsPageOnly, true);
  const properties = config.formSchema.properties;
  assert.equal(config.cachePreviewSettings, false);
  assert.deepEqual(Object.keys(properties).sort(), [...NATIVE_SETTINGS_KEYS].sort());
  for (const key of ["apiKey", "serviceAccountKey", "folderUrl", "folderId", "folderResourceKey", "folderResourceKeyPrivate"]) {
    assert.equal(properties[key].format, "password");
  }
  for (const key of NATIVE_SETTINGS_KEYS) {
    assert.equal(properties[key].inStettingsPage, true);
    assert.ok(key in config.nativeSettings, `missing nativeSettings.${key}`);
  }
});

test("service account signs a read-only assertion, downloads on server and returns no authorization data", async t => {
  const calls = mockGoogle(t, { access_token: "private-token" },
    { files: [{ ...photo, thumbnailLink: "https://lh3.googleusercontent.com/private-url=s220" }] },
    new Response(png));
  const result = await handler({ query: { ...privateQuery, ...publicQuery, folderResourceKeyPrivate: "private-resource" } });
  assert.equal(result.imageUrl, "data:image/png;base64," + png.toString("base64"));
  assert.equal(result.total, 1);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE KEY|robot@|private-token|private-url|resource|test-key|accessToken|photo-key/);
  const [login, list, thumbnail] = calls;
  assert.equal(login.url.href, "https://oauth2.googleapis.com/token");
  assert.equal(login.method, "POST");
  const [header, claims, signature] = login.body.get("assertion").split(".");
  assert.ok(crypto.verify("RSA-SHA256", Buffer.from(header + "." + claims), publicKey, Buffer.from(signature, "base64url")));
  const payload = JSON.parse(Buffer.from(claims, "base64url"));
  assert.equal(payload.iss, serviceAccountKey.client_email);
  assert.equal(payload.scope, "https://www.googleapis.com/auth/drive.readonly");
  assert.equal(payload.aud, login.url.href);
  assert.equal(list.headers["x-goog-drive-resource-keys"], "private/private-resource");
  assert.equal(list.url.searchParams.get("q"), "'private' in parents and trashed=false");
  assert.equal(thumbnail.url.href, "https://lh3.googleusercontent.com/private-url=s1600");
  assert.deepEqual(thumbnail.headers, { authorization: "Bearer private-token" });
  assert.ok(calls.every(call => call.redirect === "error" && call.cache === "no-store" && call.signal));
});

test("public folder follows sparse pages, uses key headers, filters and falls back to original", async t => {
  const calls = mockGoogle(t, { files: [], nextPageToken: "page2" },
    { files: [photo, { id: "doc", mimeType: "text/plain", name: "test.jpg" }], nextPageToken: "page3" },
    { files: [{ ...photo, thumbnailLink: "https://lh2.googleusercontent.com/test=s10" },
      { id: "subfolder", mimeType: "application/vnd.google-apps.folder" }] },
    new Response("denied", { status: 403 }), new Response(png));
  const result = await handler({ query: { ...privateQuery, ...publicQuery, connectionMode: "public" } });
  assert.equal(result.total, 1);
  assert.equal(result.name, "photo.png");
  assert.equal(result.imageUrl, "data:image/png;base64," + png.toString("base64"));
  assert.equal(calls.length, 5);
  assert.deepEqual(calls.slice(0, 3).map(c => c.url.searchParams.get("pageToken")), [null, "page2", "page3"]);
  assert.deepEqual(calls[3].headers, {});
  for (const call of calls) {
    assert.equal(call.redirect, "error");
    assert.doesNotMatch(call.url.href, /test-key|folder-key|photo-key/);
    if (call.url.hostname === "www.googleapis.com") {
      assert.equal(call.headers["x-goog-api-key"], "test-key");
      assert.equal(call.headers.authorization, undefined);
    }
  }
  assert.equal(calls[0].headers["x-goog-drive-resource-keys"], "public/folder-key");
  assert.equal(calls[4].headers["x-goog-drive-resource-keys"], "photo/photo-key");
  assert.equal(calls[4].url.searchParams.get("alt"), "media");
});

test("untrusted thumbnails are skipped and the bearer only goes to the Drive API", async t => {
  const calls = mockGoogle(t, { access_token: "token" },
    { files: [{ ...photo, thumbnailLink: "https://unrelated.example.test/thumb" }] }, new Response(png));
  const result = await handler({ query: privateQuery });
  assert.equal(result.source, "drive");
  assert.deepEqual(calls.map(c => c.url.hostname), ["oauth2.googleapis.com", "www.googleapis.com", "www.googleapis.com"]);
  assert.equal(calls[2].headers.authorization, "Bearer token");
  assert.equal(calls[2].headers["x-goog-drive-resource-keys"], "photo/photo-key");
});

test("reject non-Google folder links and invalid identifiers without making a request", async t => {
  const calls = mockGoogle(t);
  for (const folderUrl of ["https://example.test/drive/folders/abc", "https://drive.google.com/folders/bad%2Ffolder",
    "https://drive.google.com.example.org/open?id=x", "contains spaces", "bad'folder"]) {
    assert.equal((await handler({ query: { ...publicQuery, folderUrl } })).errorKind, "auth");
  }
  assert.equal(calls.length, 0);
});

test("stop on repeated tokens even on empty pages and cap folder contents at 5000", async t => {
  const empty = { nextPageToken: "repeated", files: [] };
  const page = i => ({ files: Array.from({ length: 1000 }, (_, j) => ({ ...photo, id: "id_" + i + "_" + j })),
    nextPageToken: "page" + i });
  const calls = mockGoogle(t, empty, empty, { access_token: "token" }, empty, empty,
    ...[1, 2, 3, 4, 5].map(page), new Response(png));
  assert.equal((await handler({ query: publicQuery })).errorKind, "transient");
  assert.equal((await foldersHandler({ query: privateQuery })).errorKind, "transient");
  assert.equal((await handler({ query: publicQuery })).total, 5000);
  assert.equal(calls.length, 11);
});

test("limit folder picker to 200 even when Drive offers more pages", async t => {
  const calls = mockGoogle(t, { access_token: "token" },
    { files: Array.from({ length: 201 }, (_, i) => ({ id: "id" + i, name: "folder" + i })), nextPageToken: "more" });
  const result = await foldersHandler({ query: privateQuery });
  assert.equal(result.folders.length, 200);
  assert.equal(calls.length, 2);
});

test("reject SVG/HTML pretending to be a photo, large bodies and unexpected redirects", async t => {
  const list = { files: [photo] };
  mockGoogle(t, list, new Response("<svg/>", { headers: { "content-type": "image/png" } }),
    list, new Response(png, { headers: { "content-length": 20 * 1024 * 1024 } }),
    list, Response.redirect("https://example.test/other", 307));
  for (let i = 0; i < 3; i++) {
    const result = await handler({ query: publicQuery });
    assert.ok(result.error && !result.imageUrl);
  }
  await assert.rejects(readBytes(new Response(png), png.length - 1), /too large/);
});

test("all four supported raster formats can be selected, including files with no media type", async t => {
  const files = [["png", png], ["gif", Buffer.from("GIF89a")],
    ["webp", Buffer.from("RIFF....WEBP")], ["jpeg", Buffer.from([255, 216, 255])]];
  mockGoogle(t, ...files.flatMap(([type, data]) => [
    { files: [{ id: type, name: "photo." + type, mimeType: "application/octet-stream" }] }, new Response(data),
  ]));
  for (const [type] of files) {
    assert.ok((await handler({ query: publicQuery })).imageUrl.startsWith("data:image/" + type + ";base64,"));
  }
});

test("random sequence never repeats adjacent images and all orders resolve ties consistently", () => {
  for (const count of [2, 3, 4, 9, 100]) {
    for (let slot = 1; slot < 500; slot++) {
      const current = pickIndex(count, "random", slot, "paper");
      assert.ok(current >= 0 && current < count);
      assert.notEqual(current, pickIndex(count, "random", slot - 1, "paper"));
    }
  }
  const files = [{ id: "b", name: "a10", createdTime: "2", modifiedTime: "3" },
    { id: "c", name: "a2", createdTime: "1", modifiedTime: "4" },
    { id: "a", name: "a2", createdTime: "1", modifiedTime: "4" }];
  for (const mode of ["name", "created", "modified", "random"]) {
    assert.deepEqual(sortFiles(files, mode).map(f => f.id), mode === "modified" ? ["b", "a", "c"] : ["a", "c", "b"]);
  }
});

test("all five language files provide the same settings, errors and position placeholders", async () => {
  const config = JSON.parse(await readFile(configPath, "utf8"));
  const messages = await Promise.all(config.language.map(async locale =>
    JSON.parse(await readFile(path.join(path.dirname(configPath), "languages", locale + ".json"), "utf8"))));
  assert.equal(messages.length, 5);
  for (const copy of messages) {
    assert.deepEqual(Object.keys(copy).sort(), Object.keys(messages[0]).sort());
    assert.match(copy.photoPosition, /{index}.*{count}/);
  }
});
