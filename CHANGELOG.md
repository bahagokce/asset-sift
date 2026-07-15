# Changelog

All notable changes to Asset Sift are documented here.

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
