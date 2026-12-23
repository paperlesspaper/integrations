import test from 'node:test';
import assert from 'node:assert/strict';
import { extractCloudKitAlbumId, loadCloudKitAlbum } from '../applications/apple-photos-gallery/api/data.js';

const values = (fields) => Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, { value }]));
const item = (name, itemType, files) => [
  { recordType: 'CPLMaster', recordName: `${name}-master`, fields: values({ itemType, ...files }) },
  { recordType: 'CPLAsset', recordName: name, fields: values({ masterRef: { recordName: `${name}-master` }, assetDate: 0 }) },
];
const file = (name) => ({ downloadURL: `https://cvws.icloud-content.com/${name}/\${f}` });

function mockICloud(pages, access = { token: 'secret', databasePartition: 'https://p1-ckdatabasews.icloud.com:443' }) {
  return async (url, { body }) => {
    if (url.includes('/records/resolve')) {
      return Response.json({ results: [{ zoneID: {}, anonymousPublicAccess: access }] });
    }
    const start = JSON.parse(body).query.filterBy[0].fieldValue.value;
    return Response.json({ records: pages[start / 100] || [] });
  };
}

test('only photos.icloud.com links use the new format', () => {
  assert.equal(extractCloudKitAlbumId('https://photos.icloud.com/shared/album/045jABC-bg'), '045jABC-bg');
  assert.equal(extractCloudKitAlbumId('https://www.icloud.com/sharedalbum/#B1d5Uzl7VAmYnH'), undefined);
  assert.equal(extractCloudKitAlbumId('B1d5Uzl7VAmYnH'), undefined);
});

test('loads all pages, prefers JPEG copies and skips videos and HEIC-only photos', async () => {
  const { photos } = await loadCloudKitAlbum('id', mockICloud([
    [
      ...item('heic', 'public.heic', { resOriginalFileType: 'public.heic', resOriginalRes: file('original'), resJPEGMedFileType: 'public.jpeg', resJPEGMedRes: file('medium') }),
      ...item('heic-only', 'public.heic', { resOriginalFileType: 'public.heic', resOriginalRes: file('original') }),
      ...item('video', 'com.apple.quicktime-movie', { resJPEGMedRes: file('poster') }),
    ],
    item('jpeg', 'public.jpeg', { resOriginalFileType: 'public.jpeg', resOriginalRes: file('original') }),
  ]));
  assert.deepEqual(photos.map(({ guid, imageUrl }) => [guid, imageUrl]), [
    ['heic', 'https://cvws.icloud-content.com/medium/photo.jpg'],
    ['jpeg', 'https://cvws.icloud-content.com/original/photo.jpg'],
  ]);
});

test('explains when an album is private or empty', async () => {
  await assert.rejects(loadCloudKitAlbum('id', mockICloud([], null)), /not open to anyone/);
  await assert.rejects(loadCloudKitAlbum('id', mockICloud([])), /no photos/);
});
