# Contributing

Thanks for helping improve Asset Sift.

## Development

1. Fork and clone the repository.
2. Install dependencies with `npm install`.
3. Run `npm run dev` for watch builds.
4. Load `dist` as an unpacked extension in Chrome.
5. Run `npm run check` before opening a pull request.

## Pull requests

- Keep changes focused and explain the user-facing reason for them.
- Add tests for reusable parsing, naming, or filtering logic.
- Do not commit scraped media, browsing captures, `.har` files, logs, credentials, extension keys, or real user data.
- Preserve the minimal-permission model. New permissions require a clear security and privacy rationale.
- Test both empty/error states and pages with mixed images and videos.

## Site adapters

Adapters must use information legitimately available to the current browser page. Contributions that bypass DRM, authentication, paywalls, or access controls will not be accepted.

