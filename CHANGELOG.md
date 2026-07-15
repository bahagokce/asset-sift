# Changelog

All notable changes to Asset Sift are documented here.

## [0.2.3] - 2026-07-15

### Fixed

- Recognizes YouTube Shorts pages in the YouTube-specific interface.
- Filters YouTube watch and Shorts results to thumbnails belonging to the current video, removing recommendation, avatar, and ad noise.
- Replaces the generic empty Videos state on YouTube with an explicit adaptive-streaming explanation and a one-click return to thumbnails.

### Verified

- Adds Shorts, watch-page filtering, and YouTube empty-state coverage.

## [0.2.2] - 2026-07-15

### Fixed

- Removes runtime `blob:` URLs that cannot be downloaded by the extension service worker.
- Prevents YouTube player blobs from appearing as working video downloads.

### Added

- Shows a clear YouTube watch-page notice directing users to YouTube's official Download/Premium or Studio flows.
- Adds YouTube-specific scanner and popup tests, bringing the suite to 25 tests.

## [0.2.1] - 2026-07-15

### Added

- Recognizes Instagram `/reels/…` links and `/p/…` links found inside a Reels grid.
- Extracts video URLs nested under `video_versions` JSON metadata.
- Tries Instagram's same-origin structured-data response when Reel HTML omits video metadata.

### Changed

- Media cards now use their detected aspect ratio in a two-column masonry layout instead of cropping every preview to a fixed height.
- Preview ratios update from loaded image or video metadata when dimensions were not available during the initial scan.
- Instagram background assets inside Reel links are labeled as Reel covers.

### Verified

- 23 tests across generic scanning, Instagram variants, popup behavior, downloads, permissions, and packaging.

## [0.2.0] - 2026-07-15

### Added

- Detects Instagram Reel links already present in visible profile grids.
- Offers a user-triggered **Find videos** action without adding permanent host permissions.
- Extracts direct Reel video URLs from Open Graph metadata and encoded Instagram page data.
- Limits Instagram checks to 24 visible links with three concurrent same-origin requests.
- Adds Instagram adapter and popup-flow coverage, bringing the suite to 22 tests.

### Changed

- Automatically switches to the Videos filter after Reel videos are discovered.
- Keeps the best available Reel label when Instagram renders duplicate links.

## [0.1.1] - 2026-07-15

### Added

- DOM integration tests for elements, lazy-loaded images, responsive sources, videos, posters, CSS backgrounds, metadata, direct links, deduplication, and Chrome-style function serialization.
- Popup interaction tests covering scan results, filtering, search, selection, downloads, and protected-page errors.
- Background queue, permission-minimization, manifest, CSP, icon, and packaging tests.

### Fixed

- Made image discovery independent of `document.images` collection iteration behavior.
- Added an attribute fallback for video poster discovery.
- Rebuilt release archives from scratch to prevent stale hashed assets from surviving between versions.

## [0.1.0] - 2026-07-15

- Initial public release.
