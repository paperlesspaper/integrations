import { accountHeaders, listFiles } from "./lib/drive.js";
import { driveRequest } from "./lib/http.js";

export default async function handler(context) {
  return driveRequest(context, async (query, signal) => {
    const headers = await accountHeaders(query.serviceAccountKey, signal);
    const folders = await listFiles({ headers, signal });
    folders.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
    return { folders };
  });
}
