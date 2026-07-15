// @vitest-environment happy-dom
// @vitest-environment-options {"url":"https://www.youtube.com/watch?v=fixture"}

import { beforeEach, describe, expect, it } from "vitest";
import { scanPage } from "../src/scanner";

describe("YouTube watch-page behavior", () => {
  beforeEach(() => {
    document.head.innerHTML = `
      <title>Fixture video - YouTube</title>
      <meta property="og:image" content="https://i.ytimg.com/vi/fixture/maxresdefault.jpg">
    `;
    document.body.innerHTML = `
      <video src="blob:https://www.youtube.com/runtime-player-id" width="1280" height="720"></video>
      <img src="https://i.ytimg.com/vi/fixture/hqdefault.jpg" width="480" height="360" alt="Video thumbnail">
      <a href="blob:https://www.youtube.com/runtime-link">Runtime media</a>
    `;
  });

  it("keeps downloadable thumbnails and removes non-downloadable blob media", () => {
    const result = scanPage();

    expect(result.items.some((item) => item.url.includes("i.ytimg.com") && item.kind === "image")).toBe(true);
    expect(result.items.some((item) => item.kind === "video")).toBe(false);
    expect(result.items.some((item) => item.url.startsWith("blob:"))).toBe(false);
  });
});
