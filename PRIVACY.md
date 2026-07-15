# Privacy

Asset Sift is designed to work locally in your browser.

## Data collection

Asset Sift does not collect, store, sell, or transmit personal information, browsing history, page content, scan results, or downloaded media to the developer or any third party. There is no analytics or telemetry service in the extension.

## Permissions

- `activeTab`: grants temporary access to the tab only after you click the extension.
- `scripting`: runs the media scanner in that active tab.
- `downloads`: saves media you explicitly choose through Chrome's download manager.

The extension does not request persistent host permissions.

## Local processing

Media URLs and page metadata are processed in memory inside the browser. They are discarded when the popup closes. Selected files are passed directly to Chrome's download manager.

On Instagram profile Reel grids, Asset Sift may offer an optional **Find videos** action. It runs only after you click it and requests only Reel pages already linked from the visible Instagram page, using your existing Instagram session. Results remain in memory and are not sent to the extension developer.

## Third-party requests

Previewing or downloading media may contact the host serving that media, just as viewing it on the original page does. Those hosts may apply their own privacy policies and server logs.

## Changes

Material privacy changes will be documented in this file and in the relevant release notes.

Questions can be opened as a GitHub issue, but do not include private page URLs, credentials, or scraped content in public reports.
