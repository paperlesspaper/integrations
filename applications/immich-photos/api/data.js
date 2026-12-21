const userAgent = "paperlesspaper-openintegrations/0.1.0";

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
    throw new Error(await readError(response));
  }

  return response.json();
}

async function fetchGetJson(baseUrl, path, apiKey) {
  const response = await fetch(endpointUrl(baseUrl, path), {
    method: "GET",
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
    headers: {
      ...authHeaders(apiKey),
      accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(await readError(response));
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

function searchBody(query) {
  const body = {
    type: "IMAGE",
    size: 1,
    withExif: true,
  };
  const albumIds = uuidList(query.albumId);
  const takenAfter = dateFilter(query.takenAfter);
  const takenBefore = dateFilter(query.takenBefore, true);
  const visibility = stringValue(query.visibility || "timeline");

  if (albumIds.length) {
    body.albumIds = albumIds;
  }

  if (isEnabled(query.onlyFavorites)) {
    body.isFavorite = true;
  }

  if (visibility && visibility !== "all") {
    body.visibility = visibility;
  }

  if (takenAfter) {
    body.takenAfter = takenAfter;
  }

  if (takenBefore) {
    body.takenBefore = takenBefore;
  }

  return body;
}

function isValidationError(error) {
  return /validation/i.test(String(error?.message || ""));
}

// Older Immich servers (and some hosted forks) reject the newer `visibility`
// search field with "Validation failed". Retry once without it.
async function searchJson(baseUrl, path, apiKey, body) {
  try {
    return await fetchJson(baseUrl, path, apiKey, body);
  } catch (error) {
    if (body.visibility && isValidationError(error)) {
      const { visibility, ...fallbackBody } = body;
      return fetchJson(baseUrl, path, apiKey, fallbackBody);
    }
    throw error;
  }
}

const dayMs = 24 * 60 * 60 * 1000;

function civilDateParts(date, timeZone) {
  let formatter;
  try {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: stringValue(timeZone) || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    throw new Error(`Invalid time zone: ${timeZone}`);
  }
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day) };
}

function parseCivilDate(value) {
  const raw = stringValue(value);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) {
    throw new Error(`Sequence start must look like 2027-01-01, got: ${raw}`);
  }
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function utcDay({ year, month, day }) {
  return Date.UTC(year, month - 1, day);
}

// Days between the sequence start and "today" in the configured time zone.
export function dailyIndex({ sequenceStart, timeZone, count, now = new Date() }) {
  if (!count) {
    return 0;
  }
  const today = civilDateParts(now, timeZone);
  const start = stringValue(sequenceStart)
    ? parseCivilDate(sequenceStart)
    : { year: today.year, month: 1, day: 1 };
  const days = Math.round((utcDay(today) - utcDay(start)) / dayMs);
  return ((days % count) + count) % count;
}

function sortKey(asset, sortBy) {
  if (sortBy === "fileName") {
    return stringValue(asset.originalFileName).toLowerCase();
  }
  return (
    stringValue(asset?.exifInfo?.dateTimeOriginal) ||
    stringValue(asset.localDateTime) ||
    stringValue(asset.fileCreatedAt) ||
    stringValue(asset.createdAt)
  );
}

export function sortForSequence(assets, sortBy = "takenAt") {
  return [...assets].sort((a, b) => {
    const ka = sortKey(a, sortBy);
    const kb = sortKey(b, sortBy);
    if (ka !== kb) {
      return ka < kb ? -1 : 1;
    }
    const fa = stringValue(a.originalFileName);
    const fb = stringValue(b.originalFileName);
    if (fa !== fb) {
      return fa < fb ? -1 : 1;
    }
    return String(a.id) < String(b.id) ? -1 : 1;
  });
}

async function allMatchingAssets(baseUrl, query, body) {
  const pageSize = 1000;
  const maxPages = 20;
  const assets = [];
  let page = 1;

  while (page && page <= maxPages) {
    const response = await searchJson(baseUrl, "/search/metadata", query.apiKey, {
      ...body,
      size: pageSize,
      order: "asc",
      page,
    });
    const items = Array.isArray(response?.assets?.items) ? response.assets.items : [];
    assets.push(...items);
    const next = Number(response?.assets?.nextPage);
    page = items.length === pageSize && next ? next : 0;
  }

  return assets;
}

async function findAsset(baseUrl, query) {
  const selection = stringValue(query.selection || "random");
  const body = searchBody(query);

  if (selection === "daily") {
    const assets = sortForSequence(
      await allMatchingAssets(baseUrl, query, body),
      stringValue(query.sortBy) || "takenAt",
    );
    if (!assets.length) {
      throw new Error("No matching Immich photos were found.");
    }
    const index = dailyIndex({
      sequenceStart: query.sequenceStart,
      timeZone: query.timeZone || "Europe/Berlin",
      count: assets.length,
    });
    return {
      asset: assets[index],
      matchCount: assets.length,
      total: assets.length,
      sequenceIndex: index + 1,
    };
  }

  if (selection === "newest" || selection === "oldest") {
    const response = await searchJson(baseUrl, "/search/metadata", query.apiKey, {
      ...body,
      order: selection === "oldest" ? "asc" : "desc",
      page: 1,
    });
    const items = Array.isArray(response?.assets?.items) ? response.assets.items : [];
    if (!items.length) {
      throw new Error("No matching Immich photos were found.");
    }
    return {
      asset: items[0],
      matchCount: response.assets.count || items.length,
      total: response.assets.total,
    };
  }

  const items = await searchJson(baseUrl, "/search/random", query.apiKey, body);
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("No matching Immich photos were found.");
  }

  return {
    asset: items[0],
    matchCount: items.length,
    total: undefined,
  };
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
    takenAt:
      stringValue(exif.dateTimeOriginal) ||
      stringValue(asset.localDateTime) ||
      stringValue(asset.fileCreatedAt) ||
      stringValue(asset.createdAt),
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
    serverUrl: settingOrEnv(query.serverUrl, "IMMICH_SERVER_URL"),
    apiKey: settingOrEnv(query.apiKey, "IMMICH_API_KEY"),
  };
  const baseUrl = normalizeImmichBaseUrl(requestQuery.serverUrl);
  const match = await findAsset(baseUrl, requestQuery);
  const [album, imageDataUrl] = await Promise.all([
    albumInfo(baseUrl, requestQuery),
    fetchImage(baseUrl, match.asset.id, requestQuery.apiKey, requestQuery),
  ]);

  return shapePhoto(match.asset, album, imageDataUrl, match);
}
