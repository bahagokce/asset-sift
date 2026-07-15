# Changelog

All notable changes to Asset Sift are documented here.

## [0.1.1] - 2026-07-15

### Added

- DOM integration tests for elements, lazy-loaded images, responsive sources, videos, posters, CSS backgrounds, metadata, direct links, deduplication, and Chrome-style function serialization.
- Popup interaction tests covering scan results, filtering, search, selection, downloads, and protected-page errors.
- Background queue, permission-minimization, manifest, CSP, icon, and packaging tests.
- GitHub Actions verification for every push and pull request.

### Fixed

- Made image discovery independent of `document.images` collection iteration behavior.
- Added an attribute fallback for video poster discovery.
- Rebuilt release archives from scratch to prevent stale hashed assets from surviving between versions.

## [0.1.0] - 2026-07-15

- Initial public release.

