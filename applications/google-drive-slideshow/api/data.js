import crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import { clampSlotMinutes, inferConnectionMode } from "../assets/drive-connection.js";
import { driveRequest, DriveSlideshowError } from "./lib/http.js";
import { parseFolderInput, accountHeaders, folderKey, listFiles, loadPhoto } from "./lib/drive.js";

export { clampSlotMinutes, inferConnectionMode, parseFolderInput };

const imageMimeTypes = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const imageExtensions = [".jpg", ".jpeg", ".png", ".webp", ".gif"];
const photoOrders = new Set(["name", "modified", "created", "random", "daily"]);

function stringValue(value) {
  return String(value ?? "").trim();
}

function normalizePhotoOrder(value) {
  const order = stringValue(value).toLowerCase();
  return photoOrders.has(order) ? order : "random";
}

function isImageFile(file) {
  const mimeType = stringValue(file?.mimeType).toLowerCase();
  if (imageMimeTypes.has(mimeType)) {
    return true;
  }
  if (mimeType && mimeType !== "application/octet-stream") {
    return false;
  }
  const name = stringValue(file?.name).toLowerCase();
  return imageExtensions.some((extension) => name.endsWith(extension));
}

function hashSlot(paperId, slot) {
  const hash = crypto.createHash("sha256").update(`${paperId}:${slot}`).digest();
  return hash.readUInt32BE(0);
}

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

export function sortFiles(files, order) {
  const field = order === "modified" ? "modifiedTime" : order === "created" ? "createdTime" : null;
  return [...files].sort((a, b) => {
    const dateOrder = field && String(a[field] || "").localeCompare(String(b[field] || ""));
    return dateOrder || collator.compare(a.name, b.name) || String(a.id).localeCompare(String(b.id), "en");
  });
}

export function pickIndex(length, order, slot, paperId) {
  if (length <= 1) return 0;
  if (order !== "random") return ((slot % length) + length) % length;
  if (length === 2) return (hashSlot(paperId, 0) + slot) & 1;
  // Even slots anchor the sequence. Odd slots skip both neighbours so that
  // a repeat is impossible without persisting the previous selection.
  const hash = hashSlot(paperId, slot);
  if (slot % 2 === 0) return hash % length;
  const skip = new Set([hashSlot(paperId, slot - 1) % length, hashSlot(paperId, slot + 1) % length]);
  let index = hash % (length - skip.size);
  for (const reserved of [...skip].sort((a, b) => a - b)) {
    if (index >= reserved) index++;
  }
  return index;
}

const samples = ["lake-morning", "coastal-path", "alpine-evening"].map((id, i) => ({
  id, name: id + ".jpg", createdTime: "2026-06-1" + i, modifiedTime: "2026-06-1" + i,
}));

async function connection(query, mode, signal) {
  if (mode === "serviceAccount") {
    if (!query.serviceAccountKey && !query.folderId) return null;
    if (!query.folderId) throw new DriveSlideshowError("Choose a shared folder.", "auth");
    const { folderId } = parseFolderInput(query.folderId);
    const headers = await accountHeaders(query.serviceAccountKey, signal);
    const resourceKey = query.folderResourceKeyPrivate ?? query.folderResourceKey;
    return { headers, folderId, resourceKey };
  }
  const folder = stringValue(query.folderUrl);
  const apiKey = stringValue(query.apiKey);
  if (!folder && !apiKey) return null;
  if (!folder) throw new DriveSlideshowError("Google Drive folder URL or ID is required.", "auth");
  if (!apiKey) throw new DriveSlideshowError("Google API key is required.", "auth");
  const parsed = parseFolderInput(folder);
  const headers = { "x-goog-api-key": apiKey };
  const resourceKey = parsed.resourceKey || query.folderResourceKey || await folderKey(parsed.folderId, headers, signal);
  return { headers, folderId: parsed.folderId, resourceKey };
}

export default async function handler(context) {
  return driveRequest(context, async (query, signal) => {
    const order = normalizePhotoOrder(query.order);
    let day;
    if (order === "daily") {
      const { sequenceDay } = await import("../../_shared/photo-sequence.js");
      try {
        day = sequenceDay(query);
      } catch {
        throw new DriveSlideshowError("Check the sequence date and time zone.", "sequence");
      }
    }
    const mode = inferConnectionMode(query);
    const drive = await connection(query, mode, signal);
    const entries = drive ? await listFiles({ ...drive, signal }) : samples;
    const files = sortFiles(drive ? entries.filter(isImageFile) : entries, order);
    if (!entries.length) throw new DriveSlideshowError("This folder is empty.", "empty");
    if (!files.length) throw new DriveSlideshowError("No supported images in this folder.", "unsupported");

    const slotMinutes = order === "daily" ? 1440 : clampSlotMinutes(query.slotMinutes);
    const slot = day ?? Math.floor(Date.now() / (slotMinutes * 60_000));
    const paperId = stringValue(query.paperId) || drive?.folderId || "preview";
    const index = pickIndex(files.length, order, slot, paperId);
    const file = files[index];
    // Only the fixed, built-in illustrations are allowed to be SVGs.
    const imageUrl = drive
      ? await loadPhoto(file, drive.headers, signal)
      : "data:image/svg+xml;base64," + await readFile(new URL("../assets/" + file.id + ".svg", import.meta.url), "base64");
    return {
      source: drive ? "drive" : "sample",
      connectionMode: mode,
      imageUrl,
      name: file.name,
      index: index + 1,
      total: files.length,
      createdAt: file.createdTime,
      modifiedAt: file.modifiedTime,
      slot,
      slotMinutes,
    };
  });
}
