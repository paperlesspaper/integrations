import { DriveSlideshowError, googleJson, readBytes } from "./http.js";
import { accessTokenFromKeyInput } from "./serviceAccount.js";

const endpoint = "https://www.googleapis.com/drive/v3/files";
const folderMime = "application/vnd.google-apps.folder";
const idPattern = /^[\w-]{1,256}$/;
const maxImageBytes = 16 * 1024 * 1024;

function validResourceKey(value) {
  return typeof value === "string" && /^[\w%+=./-]{1,512}$/.test(value) ? value : "";
}

export function parseFolderInput(input) {
  let folderId = String(input ?? "").trim();
  let resourceKey = "";
  if (folderId.includes("/")) {
    const url = URL.parse(folderId);
    if (!url || url.protocol !== "https:" || url.host !== "drive.google.com" || url.username || url.password) {
      throw new DriveSlideshowError("Use a Google Drive link or folder ID.", "auth");
    }
    const match = url.pathname.match(/^\/(?:drive\/(?:u\/\d+\/)?)?folders\/([\w-]+)\/?$/);
    folderId = match?.[1] || (url.pathname === "/open" && url.searchParams.get("id"));
    resourceKey = validResourceKey(url.searchParams.get("resourcekey") || url.searchParams.get("resourceKey"));
  }
  if (!folderId || !idPattern.test(folderId)) {
    throw new DriveSlideshowError("Invalid Google Drive folder ID.", "auth");
  }
  return { folderId, resourceKey };
}

function withResourceKey(headers, id, key) {
  return validResourceKey(key) ? { ...headers, "x-goog-drive-resource-keys": id + "/" + key } : headers;
}

export async function accountHeaders(serviceAccountKey, signal) {
  const token = await accessTokenFromKeyInput(serviceAccountKey, signal);
  return { authorization: "Bearer " + token };
}

// Sparse and even empty pages may have a nextPageToken. Bound both pages and
// raw entries, and deduplicate files if the folder changes while being listed.
export async function listFiles({ headers, signal, folderId, resourceKey }) {
  const limit = folderId ? 5000 : 200;
  const params = new URLSearchParams({
    q: (folderId ? "'" + folderId + "' in parents" : "mimeType='" + folderMime + "'") + " and trashed=false",
    fields: folderId
      ? "nextPageToken,files(id,name,mimeType,thumbnailLink,modifiedTime,createdTime,resourceKey)"
      : "nextPageToken,files(id,name,resourceKey)",
    pageSize: folderId ? "1000" : "100",
    orderBy: "name",
    supportsAllDrives: "true",
    includeItemsFromAllDrives: "true",
  });
  const files = new Map();
  const seen = new Set();
  const options = { headers: withResourceKey(headers, folderId, resourceKey), signal };
  let scanned = 0;
  while (true) {
    const page = await googleJson(endpoint + "?" + params, options);
    if (!Array.isArray(page?.files)) throw new DriveSlideshowError("Invalid Google Drive file list.");
    for (const file of page.files) {
      if (++scanned > limit) break;
      if (typeof file?.id !== "string" || !idPattern.test(file.id)) continue;
      files.set(file.id, {
        id: file.id,
        name: String(file.name || file.id).slice(0, 512),
        resourceKey: validResourceKey(file.resourceKey),
        ...(folderId && {
          mimeType: file.mimeType,
          thumbnailLink: file.thumbnailLink,
          modifiedTime: file.modifiedTime,
          createdTime: file.createdTime,
        }),
      });
    }
    if (!page.nextPageToken || scanned >= limit) return [...files.values()];
    if (seen.has(page.nextPageToken) || seen.size >= 99) {
      throw new DriveSlideshowError("Google Drive pagination did not finish.");
    }
    seen.add(page.nextPageToken);
    params.set("pageToken", page.nextPageToken);
  }
}

export function thumbnailUrl(value) {
  if (typeof value !== "string") return;
  const url = URL.parse(value);
  if (!url || url.protocol !== "https:" || url.port || url.username || url.password ||
      !/^lh\d+\.googleusercontent\.com$/.test(url.hostname)) return;
  url.pathname = url.pathname.replace(/=s\d+$/i, "=s1600");
  return url.href;
}

function imageType(bytes) {
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "jpeg";
  if (bytes.toString("hex", 0, 8) === "89504e470d0a1a0a") return "png";
  if (/^GIF8[79]a$/.test(bytes.toString("ascii", 0, 6))) return "gif";
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "webp";
}

async function download(url, headers, signal) {
  const response = await fetch(url, { signal, headers, redirect: "error", cache: "no-store" });
  const bytes = await readBytes(response, maxImageBytes);
  const type = imageType(bytes);
  if (!type) throw new DriveSlideshowError("Invalid photo data.", "image");
  return "data:image/" + type + ";base64," + bytes.toString("base64");
}

export async function loadPhoto(file, headers, signal) {
  // Drive thumbnails are short-lived. Only Google photo hosts can receive the
  // bearer and no API/resource key goes to the thumbnail service.
  const thumb = thumbnailUrl(file.thumbnailLink);
  if (thumb) {
    try {
      return await download(thumb, headers.authorization ? headers : {}, AbortSignal.any([
        signal, AbortSignal.timeout(5000),
      ]));
    } catch {
      signal.throwIfAborted();
    }
  }
  return download(endpoint + "/" + file.id + "?alt=media&supportsAllDrives=true",
    withResourceKey(headers, file.id, file.resourceKey), signal);
}

// A bare public folder ID may still resolve to a resource key. This optional
// lookup must never be required for folders accessible through files.list.
export async function folderKey(folderId, headers, signal) {
  try {
    const file = await googleJson(endpoint + "/" + folderId + "?fields=resourceKey&supportsAllDrives=true",
      { headers, signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]) });
    return validResourceKey(file.resourceKey);
  } catch {
    signal.throwIfAborted();
    return "";
  }
}
