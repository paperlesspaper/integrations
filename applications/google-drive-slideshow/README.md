---
slug: google-drive-slideshow
name: Google Drive Slideshow
version: 0.3.0
description: Shows one photo per refresh from a public or private Google Drive folder.
renderPage: ./render.html
configUrl: /google-drive-slideshow/config.json
apiUrl: /google-drive-slideshow/api/data
offline: false
---

# Google Drive Slideshow

Display a photo from a Google Drive folder. Each refresh selects an image for the current time slot or local day. Leave both connection fields in the active tab empty to try the labelled sample slideshow.

[Preview](https://integrations.paperlesspaper.de/google-drive-slideshow/run) · [Manifest](./config.json)

## Connect a folder

Enable the [Drive API](https://developers.google.com/workspace/guides/enable-apis) in your Google Cloud project. Put JPEG, PNG, GIF or WebP images directly in the folder. The integration does not search subfolders.

### Public folder

1. Share the folder with **Anyone with the link** as **Viewer**. Anyone who obtains the link can see the photos.
2. [Create an API key](https://developers.google.com/workspace/guides/create-credentials) and restrict it to the Drive API.
3. In **Public folder**, paste the folder link or ID and the API key. Keep the full link if it includes a [resource key](https://developers.google.com/workspace/drive/api/guides/resource-keys).

### Private folder

1. Create a dedicated service account without project roles or domain-wide delegation. Share only the intended photo folder with its email address as **Viewer**.
2. In **Private folder**, paste the service account JSON key. Select **Load folders** and choose the shared folder.
3. Save your changes in the host app. A new service account key clears the previous folder selection.

The host can save both configurations. The `connectionMode` setting selects `public` or `serviceAccount`. Only the active connection is submitted to the data adapter.

## Slideshow controls

| Setting | Behavior |
| --- | --- |
| `slotMinutes` | 1–1440 minutes per photo. Match the device sync interval to avoid skipped slots. There is no background timer. |
| `order` | Stable random selection per paper and slot, or rotation by name, modification date or creation date in ascending order. Choose `daily` to advance by file name at local midnight. |
| `fit` | Fill the screen with a centered crop or fit the complete photo inside it. |
| `showFilename` | Show the filename and position. Long names are truncated. |
| `brightnessBoost` | Levels 0–3 adjust brightness and EPD processing. |
| `color` | Global display theme for the background, captions and messages. |

The picker lists up to 200 folders. Each refresh scans at most 5,000 folder entries with a total Google request timeout of 20 seconds. The adapter tries a thumbnail before the original, with a 16 MiB limit per download. A temporary failure can retain the previous photo within the same render page. A different paper, folder or credential clears it, as do access errors and empty folders.

## One photo per day

In the slideshow settings, choose **Daily by file name**. The start date and time zone replace the minutes field. The interval stays saved if you switch back. An existing setting of 1,440 minutes continues to use fixed UTC intervals.

The first refresh after local midnight selects the next position. Refreshing several times on one date keeps the same photo if the album is unchanged. The display follows its normal sync schedule. Skipped dates advance the sequence and the last photo wraps to the first. Adding, removing or reordering photos can change the selected position.

For a continuous sequence set `sequenceStart` to the date of the first photo, such as `2027-03-27`. Earlier dates wrap backwards. A blank date restarts at the first photo every January 1. The default `timeZone` is `Europe/Berlin`. When deploying a single integration, include `applications/_shared/photo-sequence.js` alongside its directory for this mode.

## Handling credentials

Use only a trusted HTTPS host and provider. The host stores connection settings, and the settings page and renderer receive them. A service account key grants access beyond this slideshow if the account has other permissions. Follow [Google’s key management guidance](https://docs.cloud.google.com/iam/docs/best-practices-for-managing-service-account-keys) and rotate exposed keys.

- Send JSON POST requests to `./api/data` or `./api/folders` without query parameters. Disable request and response body logging.
- The adapter sends the public key in the `x-goog-api-key` header. Private mode requests the read-only Drive scope. OAuth access tokens and [thumbnail URLs](https://developers.google.com/workspace/drive/api/reference/rest/v3/files) stay on the server. The renderer receives the selected image inline.
- Use test data in previews. The hosted `/run` page skips local storage of plugin settings for this integration, but its JSON editor shows the current values. The SDK development preview can cache and log settings.

## Local verification

```sh
npx paperless check applications/google-drive-slideshow/config.json
DRIVE_BROWSER_TESTS=1 node --test tests/google-drive-slideshow*.test.mjs tests/runner-form.test.mjs
npx paperless render applications/google-drive-slideshow/config.json --language de --viewport 800x480 --output /tmp/drive.png
```

The tests use synthetic credentials and Google responses. Set `CHROME_BIN` if Chrome is outside the default macOS location. The settings and display support English, German, French, Spanish and Italian.

Google Drive is a trademark of Google LLC. This integration uses a custom icon.
