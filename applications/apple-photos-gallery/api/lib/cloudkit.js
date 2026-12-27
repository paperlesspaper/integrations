const ROOT = 'https://ckdatabasews.icloud.com';
const DATABASE = '/database/1/com.apple.photos.cloud/production';
const RENDITIONS = ['resJPEGMed', 'resJPEGLarge', 'resJPEGFull', 'resOriginal', 'resJPEGThumb'];
const FIELDS = [
  'masterRef', 'assetDate', 'originalCreationDate', 'caption', 'itemType',
  'isDeleted', 'isHidden', 'isExpunged',
  ...RENDITIONS.flatMap((name) => [name + 'Res', name + 'FileType']),
];

function checkResponse(data, status = 200) {
  const code = data?.serverErrorCode;
  if (code === 'NOT_FOUND' || status === 404) throw new Error('ALBUM_NOT_FOUND');
  if (data?.requireAppleLogin || ['AUTHENTICATION_REQUIRED', 'ACCESS_DENIED'].includes(code) ||
      status === 401 || status === 403) {
    throw new Error('ALBUM_ACCESS_REQUIRED');
  }
  if (!data || code || status !== 200) throw new Error('ALBUM_REQUEST_FAILED');
}

async function request({ origin, key, auth, signal }, path, body) {
  const url = new URL(`${DATABASE}/${path}`, origin);
  url.searchParams.set('remapEnums', 'true');
  url.searchParams.set('sharing_url_key', key);
  if (auth) url.searchParams.set('publicAccessAuthToken', auth);

  // The URL contains short-lived credentials. Never forward it or include it in errors.
  let response;
  let data;
  try {
    response = await fetch(url, {
      method: 'POST',
      redirect: 'error',
      cache: 'no-store',
      signal,
      headers: {
        'content-type': 'text/plain',
        origin: 'https://photos.icloud.com',
        referer: 'https://photos.icloud.com/',
      },
      body: JSON.stringify(body),
    });
    data = await response.json().catch(() => null);
  } catch {
    throw new Error('ALBUM_REQUEST_FAILED');
  }

  // Some shared zones do not expose the Photos index. Read the zone instead.
  if (path === 'shared/records/query' &&
      (['BAD_REQUEST', 'INVALID_ARGUMENTS'].includes(data?.serverErrorCode) ||
       (response.status === 400 && !data?.serverErrorCode))) {
    return null;
  }
  checkResponse(data, response.status);
  return data;
}

async function resolveAlbum(key, signal) {
  const data = await request({ origin: ROOT, key, signal }, 'public/records/resolve', {
    shortGUIDs: [{ value: key }],
  });
  const result = data.results?.[0];
  checkResponse(result);
  const { anonymousPublicAccess: access, zoneID } = result;
  if (!access?.token || !zoneID) throw new Error('ALBUM_ACCESS_REQUIRED');
  const partition = URL.parse(access.databasePartition);
  if (!partition || !/^https:\/\/(?:p\d+-)?ckdatabasews\.icloud\.com$/.test(partition.origin)) {
    throw new Error('ALBUM_REQUEST_FAILED');
  }
  return { origin: partition.origin, key, auth: access.token, zoneID, signal };
}

async function readRecords(session, useChanges = false) {
  const common = { zoneID: session.zoneID, desiredKeys: FIELDS, resultsLimit: 200 };
  const records = new Map();
  const seen = new Set();
  let cursor;
  for (let i = 0; i < 100; i++) {
    let page;
    if (useChanges) {
      const result = await request(session, 'shared/changes/zone', {
        zones: [{ ...common, desiredRecordTypes: ['CPLAsset', 'CPLMaster'], syncToken: cursor }],
      });
      page = result.zones?.[0];
      checkResponse(page);
      cursor = page.moreComing ? page.syncToken : undefined;
      if (page.moreComing && !cursor) throw new Error('ALBUM_REQUEST_FAILED');
    } else {
      page = await request(session, 'shared/records/query', {
        ...common,
        query: {
          recordType: 'CPLAssetAndMasterByAssetDateWithoutHiddenOrDeleted',
          filterBy: [
            { fieldName: 'startRank', comparator: 'EQUALS', fieldValue: { type: 'INT64', value: 0 } },
            { fieldName: 'direction', comparator: 'EQUALS', fieldValue: { type: 'STRING', value: 'ASCENDING' } },
          ],
        },
        continuationMarker: cursor,
      });
      if (!page) return readRecords(session, true);
      cursor = page.continuationMarker;
    }
    if (!Array.isArray(page.records)) throw new Error('ALBUM_REQUEST_FAILED');
    for (const record of page.records) {
      if (record?.recordName) records.set(record.recordName, record);
    }
    if (!cursor) return records;
    if (seen.has(cursor)) break;
    seen.add(cursor);
  }
  throw new Error('ALBUM_REQUEST_FAILED');
}

function value(record, key) {
  return record?.fields?.[key]?.value;
}

function excluded(record) {
  return record.deleted || ['isDeleted', 'isHidden', 'isExpunged'].some((key) => Number(value(record, key))) ||
    /movie|video|mpeg-4/i.test(value(record, 'itemType') || '');
}

function imageFor(asset, master) {
  // Prefer edited renditions on the asset, then the original master's previews.
  for (const record of [asset, master]) {
    for (const name of RENDITIONS) {
      const template = value(record, name + 'Res')?.downloadURL;
      if (typeof template !== 'string') continue;
      const type = value(record, name + 'FileType') ||
        (name === 'resOriginal' ? value(record, 'itemType') : 'public.jpeg');
      if (name === 'resOriginal' && !['public.jpeg', 'public.png', 'org.webmproject.webp'].includes(type)) continue;
      const url = template.replace('${f}', encodeURIComponent(type));
      const parsed = URL.parse(url);
      if (parsed?.protocol === 'https:' && parsed.hostname.endsWith('.icloud-content.com') &&
          !parsed.username && !parsed.password && !parsed.port) {
        return url;
      }
    }
  }
}

export async function fetchCloudKitAlbum(key) {
  const session = await resolveAlbum(key, AbortSignal.timeout(20_000));
  const records = await readRecords(session);
  const photos = [];
  // The two records for one photo can arrive on separate pages.
  for (const asset of records.values()) {
    if (asset.recordType !== 'CPLAsset' || excluded(asset)) continue;
    const master = records.get(value(asset, 'masterRef')?.recordName);
    if (master?.recordType !== 'CPLMaster' || excluded(master)) continue;
    const imageUrl = imageFor(asset, master);
    if (!imageUrl) continue;
    const date = new Date(value(asset, 'assetDate') ?? value(master, 'originalCreationDate'));
    const caption = value(asset, 'caption');
    photos.push({
      guid: asset.recordName,
      imageUrl,
      createdAt: Number.isFinite(date.getTime()) ? date.toISOString() : undefined,
      caption: typeof caption === 'string' ? caption : undefined,
    });
  }
  photos.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '') || a.guid.localeCompare(b.guid));
  return { photos, resolvedOrigin: session.origin };
}
