import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../applications/apple-photos-gallery/api/data.js';

const key = '00_Fake-CloudKitAlbum1234';
const link = `https://photos.icloud.com/shared/album/${key}`;
const auth = 'private+/=credential';
const partition = 'https://p123-ckdatabasews.icloud.com';
const zoneID = { zoneName: 'shared-album', ownerRecordName: 'owner' };
const access = { databasePartition: partition, token: auth };
const resolved = { results: [{ anonymousPublicAccess: access, zoneID }] };
const cdn = 'https://cvws-h2.icloud-content.com';
const resource = (id) => ({ downloadURL: `${cdn}/${id}/\${f}?signature=ab%2Bcd` });

function record(type, name, fields) {
  return {
    recordName: name,
    recordType: type,
    fields: Object.fromEntries(Object.entries(fields).map(([field, value]) => [field, { value }])),
  };
}

function asset(id, fields = {}) {
  return record('CPLAsset', id, { masterRef: { recordName: 'master-' + id }, ...fields });
}

function master(id, fields = {}) {
  return record('CPLMaster', 'master-' + id, { resJPEGMedRes: resource(id), ...fields });
}

function mockApple(t, ...responses) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url: new URL(url), ...options, body: options.body && JSON.parse(options.body) });
    const data = responses.shift();
    if (data instanceof Error) throw data;
    if (data === undefined) throw new Error('Unexpected request');
    return data instanceof Response ? data : Response.json(data);
  });
  return calls;
}

const load = (albumUrl, settings = {}) => handler({ query: { albumUrl, ...settings } });

test('legacy links and bare tokens keep the SharedStreams redirect and asset selection', async (t) => {
  const token = 'B1dExample1234';
  const host = 'p101-sharedstreams.icloud.com';
  const stream = { photos: [
    { photoGuid: 'first' },
    { photoGuid: 'second', caption: 'Beach', derivatives: { 100: { checksum: 'a' }, 2048: { checksum: 'b' } } },
  ] };
  const assets = {
    locations: { cdn: { hosts: ['cvws.icloud-content.com'] } },
    items: { a: { url_location: 'cdn', url_path: '/thumb' }, b: { url_location: 'cdn', url_path: '/full' } },
  };
  const get = () => new Response(null, { status: 400 });
  const calls = mockApple(t, get(), Response.json({ 'X-Apple-MMe-Host': host }, { status: 330 }),
    get(), stream, assets, get(), stream, assets);
  const album = await load(`https://www.icloud.com/sharedalbum/de-de/#${token}`, { selection: 'number', photoNumber: '2' });
  assert.equal(calls[0].url.pathname, `/${token}/sharedstreams/webstream`);
  assert.equal(calls[4].url.hostname, host);
  assert.deepEqual(calls[4].body, { photoGuids: ['second'] });
  assert.equal(album.imageUrl, 'https://cvws.icloud-content.com/full');
  assert.equal(album.caption, 'Beach');
  assert.equal(album.index, 2);
  assert.equal(album.total, 2);
  assert.deepEqual(await load(token, { selection: 'number', photoNumber: 2 }), album);
});

test('CloudKit uses only the anonymous share, joins pages, sorts newest first and keeps edits', async (t) => {
  const old = master('old', { originalCreationDate: 1000 });
  const current = asset('new', { assetDate: 2000, caption: 'Sky', resJPEGFullRes: resource('edited') });
  const calls = mockApple(t, resolved,
    { records: [old, current], continuationMarker: 'next' },
    { records: [asset('old'), master('new'), current] });
  const result = await load(link + '/?x=1#detail', { selection: 'number', photoNumber: 1 });
  assert.equal(calls.length, 3);
  assert.equal(calls[0].url.href.split('?')[0],
    'https://ckdatabasews.icloud.com/database/1/com.apple.photos.cloud/production/public/records/resolve');
  assert.deepEqual(calls[0].body, { shortGUIDs: [{ value: key }] });
  assert.equal(calls[0].url.searchParams.has('publicAccessAuthToken'), false);
  for (const call of calls) {
    assert.equal(call.method, 'POST');
    assert.equal(call.redirect, 'error');
    assert.equal(call.url.searchParams.get('sharing_url_key'), key);
    assert.equal(call.url.searchParams.get('remapEnums'), 'true');
  }
  assert.equal(calls[1].url.origin, partition);
  assert.ok(calls[1].url.pathname.endsWith('/shared/records/query'));
  assert.equal(calls[1].url.searchParams.get('publicAccessAuthToken'), auth);
  assert.deepEqual(calls[1].body.zoneID, zoneID);
  assert.equal(calls[1].body.query.recordType, 'CPLAssetAndMasterByAssetDateWithoutHiddenOrDeleted');
  assert.equal(calls[2].body.continuationMarker, 'next');
  assert.deepEqual(result, {
    guid: 'new', imageUrl: cdn + '/edited/public.jpeg?signature=ab%2Bcd',
    caption: 'Sky', createdAt: '1970-01-01T00:00:02.000Z', index: 1, total: 2, origin: partition,
  });
});

for (const input of [
  key, link.replace('https://', ''), link.replace('/album/', '//'),
  link + '/i,detail', 'https://photos.icloud.com/shared/album/?guid=' + key,
]) {
  test(`CloudKit recognizes ${input} and selects a JPEG preview of a HEIC photo`, async (t) => {
    const calls = mockApple(t, resolved, { records: [
      asset('photo'), master('photo', { itemType: 'public.heic', originalCreationDate: 1000 }),
    ] });
    const result = await load(' ' + input + ' ');
    assert.equal(calls[0].body.shortGUIDs[0].value, key);
    assert.equal(result.imageUrl, cdn + '/photo/public.jpeg?signature=ab%2Bcd');
    assert.equal(result.createdAt, '1970-01-01T00:00:01.000Z');
    assert.equal(result.index, 1);
  });
}

test('explicit token overrides the album setting and an empty setting uses the configured link', async (t) => {
  const saved = process.env.APPLE_PHOTOS_SHARED_ALBUM_URL;
  t.after(() => {
    if (saved === undefined) delete process.env.APPLE_PHOTOS_SHARED_ALBUM_URL;
    else process.env.APPLE_PHOTOS_SHARED_ALBUM_URL = saved;
  });
  process.env.APPLE_PHOTOS_SHARED_ALBUM_URL = link;
  const page = { records: [asset('photo'), master('photo')] };
  const calls = mockApple(t, resolved, page, resolved, page);
  const byToken = await load('https://www.icloud.com/sharedalbum/#Legacy', { token: key });
  assert.deepEqual(await load(' '), byToken);
  assert.equal(calls[0].body.shortGUIDs[0].value, key);
  assert.equal(calls[2].body.shortGUIDs[0].value, key);
});

test('skips hidden, removed, incomplete, untrusted and video records and falls back to JPEG originals', async (t) => {
  mockApple(t, resolved, { records: [
    asset('missing'),
    asset('hidden', { isHidden: 1 }), master('hidden'),
    asset('deleted'), master('deleted', { isDeleted: true }),
    asset('expunged', { isExpunged: 1 }), master('expunged'),
    { ...asset('removed'), deleted: true }, master('removed'),
    asset('video'), master('video', { itemType: 'com.apple.quicktime-movie' }),
    asset('bad'), master('bad', { resJPEGMedRes: { downloadURL: 'https://icloud-content.com.example.net/image' } }),
    asset('original'), master('original', { resJPEGMedRes: null, resOriginalFileType: 'public.jpeg',
      resOriginalRes: resource('original'), resJPEGThumbRes: resource('thumb') }),
  ] });
  const result = await load(link);
  assert.equal(result.total, 1);
  assert.equal(result.imageUrl, cdn + '/original/public.jpeg?signature=ab%2Bcd');
});

test('when the photos index is unavailable, the zone feed respects sync tokens and deletions', async (t) => {
  const calls = mockApple(t, resolved, Response.json({ serverErrorCode: 'BAD_REQUEST' }, { status: 400 }),
    { zones: [{ records: [master('a'), asset('b'), master('b')], moreComing: true, syncToken: 'more' }] },
    { zones: [{ records: [asset('a'), { recordName: 'b', deleted: true }], moreComing: false }] });
  const result = await load(link);
  assert.equal(result.total, 1);
  assert.equal(result.guid, 'a');
  assert.ok(calls[2].url.pathname.endsWith('/shared/changes/zone'));
  assert.equal(calls[3].body.zones[0].syncToken, 'more');
});

test('invalid input does not trigger an Apple request', async (t) => {
  const calls = mockApple(t);
  for (const value of ['https://www.icloud.com/sharedalbum/de-de/', 'https://photos.icloud.com/shared/album/',
    'https://photos.icloud.com.example.net/shared/album/key', link + '%2Fbad']) {
    await assert.rejects(load(value), /ALBUM_INVALID_LINK/);
  }
  assert.equal(calls.length, 0);
});

test('CloudKit errors are bounded and do not disclose the share, auth token or raw upstream response', async (t) => {
  const repeated = { records: [], continuationMarker: 'same' };
  const calls = mockApple(t,
    { results: [{ serverErrorCode: 'NOT_FOUND', reason: key }] },
    { results: [{ requireAppleLogin: true }] },
    { results: [{ zoneID, anonymousPublicAccess: { ...access, databasePartition: partition + '.example.org' } }] },
    resolved, Response.json({ reason: auth }, { status: 403 }),
    resolved, new Error(auth),
    resolved, repeated, repeated,
    resolved, { records: [] });
  for (const message of ['ALBUM_NOT_FOUND', 'ALBUM_ACCESS_REQUIRED', 'ALBUM_REQUEST_FAILED',
    'ALBUM_ACCESS_REQUIRED', 'ALBUM_REQUEST_FAILED', 'ALBUM_REQUEST_FAILED', 'ALBUM_EMPTY']) {
    await assert.rejects(load(link), { message });
  }
  assert.equal(calls.length, 12);
  assert.ok(calls.every(({ url }) => url.hostname.endsWith('.icloud.com')));
});

test('photoNumber is validated against usable photos only', async (t) => {
  mockApple(t, resolved, { records: [asset('photo'), master('photo')] });
  await assert.rejects(load(link, { selection: 'number', photoNumber: 2 }), /between 1 and 1/);
});

test('daily mode rotates oldest first across local midnight and leaves CloudKit numbering intact', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-03-27T22:50Z') });
  const page = { records: [asset('recent', { assetDate: 3000 }), master('recent'),
    asset('old', { assetDate: 1000 }), master('old')] };
  mockApple(t, resolved, page, resolved, page, resolved, page);
  const settings = { selection: 'daily', timeZone: 'Europe/Berlin', sequenceStart: '2027-03-27' };
  const first = await load(link, settings);
  assert.equal(first.guid, 'old');
  assert.equal(first.index, 1);
  assert.equal((await load(link, { selection: 'number', photoNumber: 1 })).guid, 'recent');
  t.mock.timers.setTime(Date.parse('2027-03-27T23:10Z'));
  const second = await load(link, settings);
  assert.equal(second.guid, 'recent');
  assert.equal(second.index, 2);
});

test('daily SharedStreams uses stable GUID ties, skips unrelated fallback URLs and handles missing dates', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-03-27T14:00Z') });
  const feed = { photos: [{ photoGuid: 'unknown' }, { photoGuid: 'b', dateCreated: '2026-03-28' },
    { photoGuid: 'a', dateCreated: '2026-03-28' }], url: 'https://example.test/unrelated.jpg' };
  const assets = { locations: {}, items: { x: { url_location: 'cvws.icloud-content.com', url_path: '/a' } } };
  const calls = mockApple(t, feed, assets, feed, {});
  const settings = { selection: 'daily', sequenceStart: '2027-03-27' };
  const first = await load('ExampleAlbum', settings);
  assert.equal(first.guid, 'a');
  assert.ok(!('token' in first));
  assert.deepEqual(calls[1].body.photoGuids, ['a']);
  await assert.rejects(load('ExampleAlbum', settings), /ALBUM_REQUEST_FAILED/);
});
