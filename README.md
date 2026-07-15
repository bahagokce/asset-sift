# Asset Sift

[![CI](https://github.com/bahagokce/asset-sift/actions/workflows/ci.yml/badge.svg)](https://github.com/bahagokce/asset-sift/actions/workflows/ci.yml)

Asset Sift is a privacy-first Chrome extension that finds images and videos on the page you are viewing, presents them in a focused gallery, and lets you download only what you need.

![Asset Sift icon](assets/icon.svg)

## What it finds

- Images from `img`, `picture`, `srcset`, and common lazy-loading attributes
- Videos and nested `source` elements
- Video posters
- CSS background images
- Open Graph and Twitter card media
- Direct image and video links

Results are deduplicated and sorted by detected resolution, with the largest assets shown first.

## Privacy by design

Asset Sift uses Chrome's temporary `activeTab` permission. It does **not** request permanent access to every website, run in the background on pages you visit, collect analytics, or send page data to a server. Scanning begins only after you click the extension.

See [PRIVACY.md](PRIVACY.md) for the complete privacy statement.

## Install locally

Requirements: Node.js 20 or newer and a Chromium-based browser.

```bash
npm install
npm run check
```

Then:

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked**.
4. Select the generated `dist` directory.
5. Open a regular webpage and click the Asset Sift icon.

Run `npm run dev` while developing. Vite will rebuild `dist` when source files change; use the reload button on `chrome://extensions` after a rebuild.

## Package a release

```bash
npm run package
```

This creates `asset-sift.zip`, ready for manual review and Chrome Web Store submission. Release archives and signing keys are intentionally ignored by Git.

## Architecture

```text
popup.html + src/popup.ts  →  asks Chrome to scan the active tab
src/scanner.ts             →  runs temporarily inside that page
src/background.ts          →  owns the durable download queue
src/utils.ts               →  filename and media URL helpers
```

The scanner is deliberately generic. Site-specific adapters can be added later for pages whose media is not represented in the rendered DOM.

## Known limits

- Chrome internal pages, the Chrome Web Store, and some protected browser pages cannot be scanned.
- DRM-protected, encrypted, segmented, or blob-backed streams are not bypassed.
- Some CDNs require short-lived URLs, cookies, or referrer headers and may reject a direct download.
- Infinite-scroll sites may require you to scroll first and scan again.

Asset Sift is a media discovery tool, not an access-control bypass. Only download media you have permission to use and follow the target site's terms and applicable law.

## Contributing

Issues and focused pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before submitting a change. Security reports should follow [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © Asset Sift contributors
