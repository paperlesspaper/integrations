const userAgent = "paperlesspaper-openintegrations/0.1.0";
const dayMs = 86400000;
const maxSearchPages = 20;

function stringValue(value) {
  return String(value || "").trim();
}

function settingOrEnv(value, envName) {
  return stringValue(value) || stringValue(process.env[envName]);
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

  url.hash = "";
  url.search = "";

  const cleanPath = url.pathname.replace(/\/+$/, "");
  url.pathname = cleanPath.endsWith("/api") ? cleanPath : `${cleanPath}/api`;

  return url.toString().replace(/\/+$/, "");
}

function authHeaders(apiKey) {
  const key = stringValue(apiKey);
  if (!key) {
    throw new Error("Immich API key is required.");
  }

  return {
    "x-api-key": key,
    "user-agent": userAgent,
  };
}

function endpointUrl(baseUrl, path) {
  return `${baseUrl}${path}`;
}

async function readError(response) {
  const text = await response.text().catch(() => "");
  if (!text) {
    return `Immich request failed with ${response.status}`;
  }

  try {
    const parsed = JSON.parse(text);
    return parsed.message || parsed.error || text.slice(0, 240);
  } catch {
    return text.slice(0, 240);
  }
}

async function fetchJson(baseUrl, path, apiKey, body) {
  const response = await fetch(endpointUrl(baseUrl, path), {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
    headers: {
      ...authHeaders(apiKey),
      accept: "application/json",
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw Object.assign(new Error(await readError(response)), { status: response.status });
  }

  return response.json();
}

async function fetchGetJson(baseUrl, path, apiKey) {
  const response = await fetch(endpointUrl(baseUrl, path), {
    method: "GET",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
    headers: {
      ...authHeaders(apiKey),
      accept: "application/json",
    },
  });

  if (!response.ok) {
    throw Object.assign(new Error(await readError(response)), { status: response.status });
  }

  return response.json();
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
  const response = await fetch(endpointUrl(baseUrl, `${path}${suffix}`), {
    method: "GET",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
    headers: {
      ...authHeaders(apiKey),
      accept: "image/avif,image/webp,image/jpeg,image/png,image/*,*/*",
    },
  });

  if (!response.ok) {
    throw new Error(await readError(response));
  }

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
    const { major, minor } = await fetchGetJson(baseUrl, "/server/version", apiKey);
    return major > 3 || (major === 3 && minor >= 2);
  } catch (error) {
    if (error.status === 404 || error.status === 405) return false;
    throw error;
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

async function search(baseUrl, path, query, body) {
  try {
    return await fetchJson(baseUrl, path, query.apiKey, body);
  } catch (error) {
    // Older forks reject the flat visibility field. Retry the default timeline
    // only, and still check the returned assets before choosing a photo.
    if (body.visibility !== "timeline" || error.status !== 400 ||
        !/visibility|^validation failed[.!]?$/i.test(error.message)) throw error;
    delete body.visibility;
    return fetchJson(baseUrl, path, query.apiKey, body);
  }
}

async function metadataSearch(baseUrl, query, body, collectAll) {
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
  for (let page = 1; page <= maxSearchPages; page++) {
    const { assets } = await search(baseUrl, "/search/metadata", query, body);
    if (!Array.isArray(assets?.items)) throw new Error("Invalid Immich search response.");
    for (const asset of assets.items) {
      if (isMatchingPhoto(asset, query.visibility)) unique.set(asset.id, asset);
    }
    if (!collectAll && unique.size) {
      return { items: [...unique.values()], total: assets.total };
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
    if (page === maxSearchPages) {
      throw new Error("Too many Immich results. Choose a smaller album or date range.");
    }
  }
  return { items: [...unique.values()], total: unique.size };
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
  const daily = query.selection === "daily";
  const random = !daily && query.selection !== "newest" && query.selection !== "oldest";
  // With flat albumIds, /search/random omits other contributors' photos.
  const listAlbum = random && !modern && Boolean(body.albumIds?.length);
  let items, total;
  if (random && !listAlbum) {
    const result = await search(baseUrl, "/search/random", query, body);
    items = Array.isArray(result) ? result.filter(asset => isMatchingPhoto(asset, query.visibility)) : [];
  } else {
    ({ items, total } = await metadataSearch(baseUrl, query, body, daily || listAlbum));
  }
  if (!items.length) throw new Error("No matching Immich photos were found.");

  if (daily) {
    const index = dailyIndex({ sequenceStart: query.sequenceStart, timeZone: query.timeZone, count: items.length, now });
    const asset = sortForSequence(items, query.sortBy)[index];
    return { asset, matchCount: items.length, total, sequenceIndex: index + 1 };
  }
  const asset = random ? items[Math.floor(Math.random() * items.length)] : items[0];
  return { asset, matchCount: items.length, total };
}

async function albumInfo(baseUrl, query) {
  const albumId = uuidList(query.albumId)[0];
  if (!albumId) {
    return undefined;
  }

  try {
    return await fetchGetJson(baseUrl, `/albums/${encodeURIComponent(albumId)}`, query.apiKey);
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

export default async function handler({ query }) {
  const requestQuery = {
    ...query,
    selection: stringValue(query.selection) || "random",
    visibility: stringValue(query.visibility) || "timeline",
    serverUrl: settingOrEnv(query.serverUrl, "IMMICH_SERVER_URL"),
    apiKey: stringValue(query.apiKey),
  };
  const baseUrl = normalizeImmichBaseUrl(requestQuery.serverUrl);
  // A server-side key belongs only to its configured Immich server.
  if (!requestQuery.apiKey && process.env.IMMICH_SERVER_URL &&
      baseUrl === normalizeImmichBaseUrl(process.env.IMMICH_SERVER_URL)) {
    requestQuery.apiKey = stringValue(process.env.IMMICH_API_KEY);
  }
  const match = await findAsset(baseUrl, requestQuery);
  const [album, imageDataUrl] = await Promise.all([
    albumInfo(baseUrl, requestQuery),
    fetchImage(baseUrl, match.asset.id, requestQuery.apiKey, requestQuery),
  ]);

  return shapePhoto(match.asset, album, imageDataUrl, match);
}
