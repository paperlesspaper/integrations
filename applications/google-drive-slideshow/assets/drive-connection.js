function stringValue(value) {
  return String(value ?? "").trim();
}

/**
 * Keep only characters valid in JSON text: drop controls/format chars, map
 * non-standard separators to regular space (JSON whitespace is SP, TAB, LF, CR).
 */
export function sanitizeServiceAccountKeyText(text) {
  return String(text ?? "")
    .replace(/\uFEFF/g, "")
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, (char) =>
      char === "\t" || char === "\n" || char === "\r" ? char : "",
    )
    .replace(/\p{Zs}/gu, (char) =>
      char === " " || char === "\t" || char === "\n" || char === "\r" ? char : " ",
    );
}

export function normalizeServiceAccountKeyInput(input) {
  if (input == null || input === "") {
    return "";
  }
  if (typeof input === "string") {
    return sanitizeServiceAccountKeyText(input);
  }
  if (typeof input === "object") {
    return sanitizeServiceAccountKeyText(JSON.stringify(input));
  }
  return sanitizeServiceAccountKeyText(String(input));
}

export function inferConnectionMode(query) {
  const mode = stringValue(query?.connectionMode).toLowerCase();
  if (mode === "public") return mode;
  if (mode === "serviceaccount" || mode === "service_account") return "serviceAccount";
  const keyMaterial = stringValue(normalizeServiceAccountKeyInput(query?.serviceAccountKey));
  const folderId = stringValue(query?.folderId);
  if (keyMaterial && folderId) {
    return "serviceAccount";
  }
  return "public";
}

export function clampSlotMinutes(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 60;
  return Math.min(1440, Math.max(1, Math.floor(parsed)));
}

export const languages = ["en", "de", "fr", "es", "it"];

export async function postDrive(endpoint, body, signal) {
  const response = await fetch(new URL("./api/" + endpoint, location.href), {
    method: "POST",
    mode: "same-origin",
    cache: "no-store",
    redirect: "error",
    referrerPolicy: "no-referrer",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const result = await response.json();
  if (!response.ok || result?.error) {
    const error = new Error("Google Drive request failed");
    error.errorKind = result?.errorKind || ([401, 403].includes(response.status) ? "auth" : "transient");
    throw error;
  }
  return result;
}
