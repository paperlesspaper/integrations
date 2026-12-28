// Only adapter-generated errors are suitable for the response. Google and fetch
// errors can contain credentials, file links, or private account details.
export class DriveSlideshowError extends Error {
  constructor(message, errorKind = "transient") {
    super(message);
    this.errorKind = errorKind;
  }
}

export function driveErrorKind(status) {
  // Both an invalid API key and a rejected OAuth assertion can produce HTTP 400.
  return [400, 401, 403, 404].includes(status) ? "auth" : "transient";
}

export async function driveRequest({ request, query }, action) {
  try {
    // Both the hosted provider and the SDK merge the URL query into the body.
    if (request && (request.method !== "POST" || request.url?.includes("?") ||
        !/^application\/json(?:;|$)/i.test(request.headers?.["content-type"] || "") ||
        ["same-site", "cross-site"].includes(request.headers?.["sec-fetch-site"]))) {
      throw new DriveSlideshowError("Use a same-origin JSON POST without query parameters.", "auth");
    }
    return await action(query, AbortSignal.timeout(20_000));
  } catch (error) {
    if (error instanceof DriveSlideshowError) {
      return { error: error.message, errorKind: error.errorKind };
    }
    return { error: "Could not load Google Drive data.", errorKind: "transient" };
  }
}

export async function readBytes(response, limit) {
  if (!response.ok || Number(response.headers.get("content-length")) > limit) {
    await response.body?.cancel();
    throw new DriveSlideshowError("Google Drive request failed.", driveErrorKind(response.status));
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > limit) throw new DriveSlideshowError("Google Drive response too large.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

export async function googleJson(url, options, limit = 2 * 1024 * 1024) {
  const response = await fetch(url, { ...options, cache: "no-store", redirect: "error" });
  return JSON.parse((await readBytes(response, limit)).toString("utf8"));
}
