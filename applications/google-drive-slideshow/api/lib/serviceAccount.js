import crypto from "node:crypto";
import {
  normalizeServiceAccountKeyInput,
  sanitizeServiceAccountKeyText,
} from "../../assets/drive-connection.js";
import { DriveSlideshowError, googleJson } from "./http.js";

const driveReadonlyScope = "https://www.googleapis.com/auth/drive.readonly";
const tokenUrl = "https://oauth2.googleapis.com/token";

function stringValue(value) {
  return String(value ?? "").trim();
}

export { normalizeServiceAccountKeyInput, sanitizeServiceAccountKeyText };

function base64UrlJson(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function parseServiceAccountJsonDocument(trimmed) {
  let value = sanitizeServiceAccountKeyText(trimmed).trim();
  let parsed;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      parsed = JSON.parse(value);
    } catch {
      throw new DriveSlideshowError("Service account JSON key is not valid JSON.", "auth");
    }
    if (typeof parsed !== "string") {
      return parsed;
    }
    value = sanitizeServiceAccountKeyText(parsed).trim();
    if (!value) {
      break;
    }
  }
  if (typeof parsed === "string") {
    throw new DriveSlideshowError("Service account JSON key is not valid JSON.", "auth");
  }
  return parsed;
}

export function parseServiceAccountKey(input) {
  const raw = normalizeServiceAccountKeyInput(input);
  const trimmed = stringValue(raw);
  if (!trimmed) {
    throw new DriveSlideshowError("Service account JSON key is required.", "auth");
  }
  if (trimmed === "[object Object]") {
    throw new DriveSlideshowError(
      "Service account key was corrupted. Open settings, paste the JSON key again, and save.",
      "auth",
    );
  }

  const parsed = parseServiceAccountJsonDocument(trimmed);

  const clientEmail = stringValue(parsed?.client_email);
  const privateKey = stringValue(parsed?.private_key);
  if (!clientEmail || !privateKey) {
    throw new DriveSlideshowError(
      "Service account JSON must include client_email and private_key.",
      "auth",
    );
  }
  if (privateKey.length > 8192 || !privateKey.startsWith("-----BEGIN PRIVATE KEY-----")) {
    throw new DriveSlideshowError("Service account private_key is missing or invalid.", "auth");
  }

  return {
    clientEmail,
    privateKey,
  };
}

function signJwtForServiceAccount(credentials) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const claim = {
    iss: credentials.clientEmail,
    scope: driveReadonlyScope,
    aud: tokenUrl,
    iat: now,
    exp: now + 300,
  };
  const unsigned = `${base64UrlJson(header)}.${base64UrlJson(claim)}`;
  const signature = crypto.createSign("RSA-SHA256").update(unsigned).sign(credentials.privateKey, "base64url");
  return `${unsigned}.${signature}`;
}

export async function accessTokenFromKeyInput(input, signal) {
  const credentials = parseServiceAccountKey(input);
  let assertion;
  try {
    assertion = signJwtForServiceAccount(credentials);
  } catch {
    throw new DriveSlideshowError("Invalid service account private key.", "auth");
  }
  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion,
  });
  const result = await googleJson(tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
    signal,
  }, 16 * 1024);
  if (!result?.access_token || typeof result.access_token !== "string") {
    throw new DriveSlideshowError("Service account sign-in failed.", "auth");
  }
  return result.access_token;
}
