import { readFile } from "node:fs/promises";

const userAgent = "paperlesspaper-openintegrations/0.1.0";
const dayMs = 86400000;
const redirectStatuses = new Set([301, 302, 303, 307, 308]);

function stringValue(value) {
  return String(value || "").trim();
}

function isEnabled(value) {
  return value === true || value === "true" || value === "1";
}

function normalizeImmichBaseUrl(input) {
  const raw = stringValue(input);
  if (!raw) {
    throw new Error("Immich server URL is required.");
  }

  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Immich server URL must be a valid http(s) URL.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Immich server URL must use http or https.");
  }

  if (url.username || url.password) {
    throw new Error("Immich server URL must not contain credentials.");
  }

  url.hash = "";
  url.search = "";

  const cleanPath = url.pathname.replace(/\/+$/, "");
  url.pathname = cleanPath.endsWith("/api") ? cleanPath : `${cleanPath}/api`;

  return url.toString().replace(/\/+$/, "");
}

async function connection(query, request) {
  let configured = stringValue(process.env.IMMICH_SERVER_URL);
  const headerKey = stringValue(request?.headers?.["x-immich-api-key"]);
  if (query.keySource === "header" && !headerKey) {
    throw new Error("Missing X-Immich-Api-Key header. Check your proxy configuration.");
  }
  const key = headerKey || stringValue(query.apiKey);
  const savedKey = stringValue(process.env.IMMICH_API_KEY);
  if (!key && savedKey && !configured) {
    // Only the deployment's own manifest can authorize a form URL. Never take
    // this default from the request, even on the first call after startup.
    const manifest = JSON.parse(await readFile(new URL("../config.json", import.meta.url), "utf8"));
    configured = stringValue(manifest.nativeSettings?.serverUrl);
    if (!configured) {
      throw new Error("Set IMMICH_SERVER_URL or the server's default Immich URL before using IMMICH_API_KEY.");
    }
  }
  const baseUrl = normalizeImmichBaseUrl(stringValue(query.serverUrl) || configured);
  if (key) return { baseUrl, apiKey: key };
  if (!savedKey || !configured || normalizeImmichBaseUrl(configured) !== baseUrl) {
    throw new Error("Immich API key is required.");
  }
  return { baseUrl, apiKey: savedKey };
}

async function requestError(response) {
  // A reverse proxy may echo headers or an entire request in its error body.
  const { status } = response;
  if (status === 400) {
    const text = await response.text().catch(() => "");
    let message = text;
    try {
      const parsed = JSON.parse(text);
      message = parsed.message || parsed.error;
    } catch { /* Older servers also send plain text. */ }
    if (/visibility|^validation failed[.!]?$/i.test(message)) {
      return Object.assign(new Error("Validation failed"), { status });
    }
  } else {
    await response.body?.cancel();
  }
  return Object.assign(new Error(`Immich request failed with ${status}`), { status });
}

async function fetchImmich(baseUrl, path, apiKey, { body, image = false, signal = AbortSignal.timeout(20_000) } = {}) {
  const options = {
    method: body ? "POST" : "GET",
    redirect: "manual",
    cache: "no-store",
    signal,
    headers: {
      "x-api-key": apiKey,
      "user-agent": userAgent,
      accept: image ? "image/avif,image/webp,image/jpeg,image/png,image/*,*/*" : "application/json",
    },
  };
  if (body) {
    options.headers["content-type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  let url = baseUrl + path;
  for (let hops = 0; ; hops++) {
    let response;
    try {
      response = await fetch(url, options);
    } catch {
      throw new Error("Immich server did not respond.");
    }
    if (!redirectStatuses.has(response.status)) {
      if (!response.ok) throw await requestError(response);
      return response;
    }
    await response.body?.cancel();
    const location = response.headers.get("location");
    const next = location && URL.parse(location, url);
    // Keep the entire canonical API prefix (including scheme and port).
    // A POST must retain the filters, so do not turn a 303 into a GET.
    if (!next || !next.href.startsWith(baseUrl + "/") ||
        /%2f|%5c|%25/i.test(next.pathname) || next.href.includes(encodeURIComponent(apiKey)) ||
        (body && response.status === 303)) {
      throw new Error("Unsafe Immich redirect.");
    }
    if (hops >= 5) throw new Error("Too many Immich redirects.");
    url = next.href;
  }
}

async function fetchJson(baseUrl, path, apiKey, body, signal) {
  const response = await fetchImmich(baseUrl, path, apiKey, { body, signal });
  return response.json().catch(() => { throw new Error("Invalid Immich JSON response."); });
}

async function fetchImage(baseUrl, assetId, apiKey, query) {
  const size = ["thumbnail", "preview", "fullsize", "original"].includes(query.imageSize)
    ? query.imageSize
    : "preview";
  const edited = isEnabled(query.preferEdited);
  const path =
    size === "original"
      ? `/assets/${encodeURIComponent(assetId)}/original`
      : `/assets/${encodeURIComponent(assetId)}/thumbnail`;
  const params = new URLSearchParams();

  if (edited) {
    params.set("edited", "true");
  }

  if (size !== "original") {
    params.set("size", size);
  }

  const suffix = params.toString() ? `?${params.toString()}` : "";
  const response = await fetchImmich(baseUrl, path + suffix, apiKey, { image: true, signal: AbortSignal.timeout(30_000) });
  const contentType = response.headers.get("content-type") || "image/jpeg";
  const bytes = Buffer.from(await response.arrayBuffer());

  return `data:${contentType.split(";")[0]};base64,${bytes.toString("base64")}`;
}

function uuidList(value) {
  return stringValue(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function dateFilter(value, endOfDay = false) {
  const raw = stringValue(value);
  if (!raw) {
    return "";
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return `${raw}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`;
  }

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date filter: ${raw}`);
  }

  return date.toISOString();
}

// Older Immich releases silently ignore the structured filter. Choose the
// request shape before searching so album and visibility limits stay intact.
async function supportsSearchFilter(baseUrl, apiKey) {
  try {
    const { major, minor } = await fetchJson(baseUrl, "/server/version", apiKey, undefined, AbortSignal.timeout(3_000));
    return Number.isInteger(major) && Number.isInteger(minor) && (major > 3 || (major === 3 && minor >= 2));
  } catch {
    // The version endpoint is optional. Only the search decides whether
    // authentication and the requested filters are accepted.
    return false;
  }
}

function searchBody(query, modern, now) {
  const albumIds = uuidList(query.albumId);
  const { visibility } = query;
  const days = Number(query.imagesFromDays);
  let after = dateFilter(query.takenAfter);
  if (!after && query.imagesFromDays) {
    const earliest = new Date(now.getTime() - days * dayMs);
    if (!Number.isSafeInteger(days) || days < 0 || !Number.isFinite(earliest.getTime())) {
      throw new Error("Invalid number of days for Immich photos.");
    }
    if (days) after = earliest.toISOString();
  }
  const before = dateFilter(query.takenBefore, true);
  const favorites = isEnabled(query.onlyFavorites);
  const body = { size: 1, withExif: true };

  if (modern) {
    const filter = { type: { eq: "IMAGE" }, trashedAt: { eq: null } };
    if (albumIds.length) filter.albumIds = { any: albumIds };
    if (favorites) filter.isFavorite = { eq: true };
    if (visibility && visibility !== "all") filter.visibility = { eq: visibility };
    if (after || before) {
      filter.takenAt = {
        ...(after && { gte: after }),
        ...(before && { lte: before }),
      };
    }
    return { ...body, filter };
  }

  body.type = "IMAGE";
  if (albumIds.length) body.albumIds = albumIds;
  if (favorites) body.isFavorite = true;
  if (visibility && visibility !== "all") body.visibility = visibility;
  if (after) body.takenAfter = after;
  if (before) body.takenBefore = before;
  return body;
}

function isMatchingPhoto(asset, visibility) {
  if (!asset?.id || asset.isTrashed || asset.trashedAt || (asset.type && asset.type !== "IMAGE")) return false;
  if (visibility && visibility !== "all") {
    if (asset.visibility && asset.visibility !== visibility) return false;
    if (visibility === "timeline" && (asset.isArchived || asset.isVisible === false)) return false;
  }
  return true;
}

async function search(baseUrl, path, query, body, signal) {
  try {
    return await fetchJson(baseUrl, path, query.apiKey, body, signal);
  } catch (error) {
    // Older forks reject the flat visibility field. Retry the default timeline
    // only, and still check the returned assets before choosing a photo.
    if (body.visibility !== "timeline" || error.status !== 400 ||
        error.message !== "Validation failed") throw error;
    delete body.visibility;
    return fetchJson(baseUrl, path, query.apiKey, body, signal);
  }
}

async function metadataSearch(baseUrl, query, body, randomAlbum, signal, now) {
  const collectAll = randomAlbum || query.selection === "daily";
  const direction = query.selection === "newest" ? "desc" : "asc";
  if (body.filter) {
    body.orderBy = { direction };
  } else {
    body.order = direction;
    body.page = 1;
  }
  if (collectAll) body.size = 1000;

  const unique = new Map();
  const cursors = new Set();
  let sample;
  for (;;) {
    signal.throwIfAborted();
    const { assets } = await search(baseUrl, "/search/metadata", query, body, signal);
    if (!Array.isArray(assets?.items)) throw new Error("Invalid Immich search response.");
    for (const asset of assets.items) {
      if (!isMatchingPhoto(asset, query.visibility) || unique.has(asset.id)) continue;
      if (!collectAll) return { asset, matchCount: 1, total: assets.total };
      // Reservoir sampling gives each distinct photo the same chance without
      // retaining the EXIF data of every previous page in a random album.
      unique.set(asset.id, randomAlbum ? null : asset);
      if (randomAlbum && (!sample || Math.random() >= 1 - 1 / unique.size)) sample = asset;
    }
    if (body.filter) {
      if (!assets.nextCursor) break;
      if (cursors.has(assets.nextCursor)) throw new Error("Repeated Immich search cursor.");
      cursors.add(assets.nextCursor);
      body.cursor = assets.nextCursor;
    } else {
      if (!assets.nextPage) break;
      const next = Number(assets.nextPage);
      if (!Number.isSafeInteger(next) || next <= body.page) throw new Error("Invalid Immich search page.");
      body.page = next;
    }
  }
  const count = unique.size;
  if (!count) throw new Error("No matching Immich photos were found.");
  if (randomAlbum) return { asset: sample, matchCount: count, total: count };
  const index = dailyIndex({ sequenceStart: query.sequenceStart, timeZone: query.timeZone, count, now });
  const asset = sortForSequence([...unique.values()], query.sortBy)[index];
  return { asset, matchCount: count, total: count, sequenceIndex: index + 1 };
}

export function dailyIndex({ sequenceStart, timeZone, count, now = new Date() }) {
  if (!count) return 0;
  let parts;
  try {
    // A calendar day can be 23 or 25 hours. Compare civil dates, not instants.
    parts = new Intl.DateTimeFormat("en", {
      timeZone: stringValue(timeZone) || "Europe/Berlin",
      year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(now);
  } catch {
    throw new Error("Invalid Immich sequence time zone.");
  }
  const { year, month, day } = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const start = stringValue(sequenceStart) || year + "-01-01";
  const date = new Date(start + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== start) {
    throw new Error("Invalid sequence start. Use YYYY-MM-DD.");
  }
  const days = (Date.UTC(year, month - 1, day) - date.getTime()) / dayMs;
  return ((days % count) + count) % count;
}

function captureDate(asset) {
  return stringValue(asset.exifInfo?.dateTimeOriginal) ||
    stringValue(asset.localDateTime) || stringValue(asset.fileCreatedAt) || stringValue(asset.createdAt);
}

export function sortForSequence(assets, sortBy = "takenAt") {
  return assets.map(asset => ({
    asset,
    time: sortBy === "fileName" ? 0 : Date.parse(captureDate(asset)),
    name: stringValue(asset.originalFileName).toLowerCase(),
  })).sort((a, b) => {
    const timeA = Number.isFinite(a.time) ? a.time : Infinity;
    const timeB = Number.isFinite(b.time) ? b.time : Infinity;
    if (timeA !== timeB) return timeA - timeB;
    if (a.name !== b.name) return a.name < b.name ? -1 : 1;
    return a.asset.id === b.asset.id ? 0 : a.asset.id < b.asset.id ? -1 : 1;
  }).map(entry => entry.asset);
}

async function findAsset(baseUrl, query) {
  const now = new Date();
  const modern = await supportsSearchFilter(baseUrl, query.apiKey);
  const body = searchBody(query, modern, now);
  const random = !["daily", "newest", "oldest"].includes(query.selection);
  // With flat albumIds, /search/random omits other contributors' photos.
  const listAlbum = random && !modern && Boolean(body.albumIds?.length);
  if (!random || listAlbum) {
    const signal = AbortSignal.timeout(20_000);
    try {
      return await metadataSearch(baseUrl, query, { ...body }, listAlbum, signal, now);
    } catch (error) {
      // A very slow legacy album can still use the original filtered random
      // endpoint. Never use a partial sequence or hide a real search error.
      if (!listAlbum || !signal.aborted) throw error;
    }
  }
  const result = await search(baseUrl, "/search/random", query, body);
  const items = Array.isArray(result) ? result.filter(asset => isMatchingPhoto(asset, query.visibility)) : [];
  if (!items.length) throw new Error("No matching Immich photos were found.");
  const asset = items[Math.floor(Math.random() * items.length)];
  return { asset, matchCount: items.length };
}

async function albumInfo(baseUrl, query) {
  const albumId = uuidList(query.albumId)[0];
  if (!albumId) {
    return undefined;
  }

  try {
    return await fetchJson(baseUrl, `/albums/${encodeURIComponent(albumId)}`, query.apiKey);
  } catch {
    return undefined;
  }
}

function compactParts(parts) {
  return parts.map((part) => stringValue(part)).filter(Boolean);
}

function locationFromExif(exif) {
  if (!exif || typeof exif !== "object") {
    return "";
  }

  return compactParts([exif.city, exif.state, exif.country]).join(", ");
}

function cameraFromExif(exif) {
  if (!exif || typeof exif !== "object") {
    return "";
  }

  return compactParts([exif.make, exif.model]).join(" ");
}

function captionFromAsset(asset) {
  return (
    stringValue(asset?.exifInfo?.description) ||
    stringValue(asset?.originalFileName) ||
    "Immich photo"
  );
}

function shapePhoto(asset, album, imageDataUrl, match) {
  const exif = asset.exifInfo && typeof asset.exifInfo === "object" ? asset.exifInfo : {};

  return {
    id: asset.id,
    caption: captionFromAsset(asset),
    originalFileName: stringValue(asset.originalFileName),
    takenAt: captureDate(asset),
    location: locationFromExif(exif),
    camera: cameraFromExif(exif),
    width: asset.width || exif.exifImageWidth || null,
    height: asset.height || exif.exifImageHeight || null,
    albumName: album?.albumName || "",
    albumAssetCount: album?.assetCount,
    isFavorite: Boolean(asset.isFavorite),
    imageDataUrl,
    matchCount: match.matchCount,
    total: match.total,
    sequenceIndex: match.sequenceIndex,
    updatedAt: new Date().toISOString(),
  };
}

export default async function handler({ query, request }) {
  const { baseUrl, apiKey } = await connection(query, request);
  const requestQuery = {
    ...query,
    selection: stringValue(query.selection) || "random",
    visibility: stringValue(query.visibility) || "timeline",
    apiKey,
  };
  const match = await findAsset(baseUrl, requestQuery);
  const [album, imageDataUrl] = await Promise.all([
    albumInfo(baseUrl, requestQuery),
    fetchImage(baseUrl, match.asset.id, requestQuery.apiKey, requestQuery),
  ]);

  return shapePhoto(match.asset, album, imageDataUrl, match);
}
