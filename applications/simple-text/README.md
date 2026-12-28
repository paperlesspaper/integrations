# Simple Text

Displays configurable plain text or markdown on a paperlesspaper display. It is inspired by MagicMirror's `MMM-SimpleText`: the integration keeps the direct text, font, style, size, and alignment controls, then adds a markdown render mode for headings, lists, quotes, links, inline emphasis, and code.

## Links

- [Demo](https://integrations.paperlesspaper.de/simple-text/run)
- [config.json](./config.json)

## Screenshots

| Landscape | Portrait |
| --- | --- |
| <img src="./screenshots/simple-text-markdown-800x480-landscape.png" alt="Simple Text landscape screenshot: Markdown" width="360"> | <img src="./screenshots/simple-text-markdown-480x800-portrait.png" alt="Simple Text portrait screenshot: Markdown" width="216"> |
| <img src="./screenshots/simple-text-plain-800x480-landscape.png" alt="Simple Text landscape screenshot: Plain" width="360"> | <img src="./screenshots/simple-text-plain-480x800-portrait.png" alt="Simple Text portrait screenshot: Plain" width="216"> |

## Settings

- `title`: optional heading above the content.
- `content`: the fallback plain text or markdown to render.
- `contentUrl`: optional URL to fetch plain text or markdown from instead of the textarea.
- `format`: choose `plain` or `markdown`.
- `fontFamily`: choose `system`, `serif`, or `mono`.
- `fontSize`: the seven existing sizes from `xx-small` to `xx-large` retain their limits. Choose `auto` for the largest short message that fits below the title and inside the frame. Plain text keeps explicit line breaks.
- `textColor`: use `theme` (default), `accent`, `red`, `blue`, `green`, `black` or `white`. On white, green and white fall back to black. On black, blue and black fall back to white. The title still uses the shared accent. The color setting accepts only preset values.
- `fontStyle`: choose `normal` or `italic`.
- `fontWeight`: choose a CSS font weight.
- `textAlign`: align the content horizontally.
- `verticalAlign`: place the content at the top, center, or bottom.
- `lineHeight`: adjust line spacing.
- `showFrame`: draw a simple border around the content.

## Short message example

Use `{"title":"Besuch von Lea","content":"15 Uhr","format":"plain","fontSize":"auto","textColor":"blue","color":"blue-light"}` for large blue text on white. The renderer measures the actual text on each display. Very long content can still exceed the available space at the minimum size of 10 pixels.

## Local URLs

```txt
http://localhost:3000/simple-text/
http://localhost:3000/simple-text/config.json
```
