// @vitest-environment happy-dom
// @vitest-environment-options {"url":"https://www.youtube.com/shorts/fixture"}

import { beforeEach, describe, expect, it } from "vitest";
import { scanPage } from "../src/scanner";

describe("YouTube media-page behavior", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/shorts/fixture");
    document.head.innerHTML = `
      <title>Fixture video - YouTube</title>
      <meta property="og:image" content="https://i.ytimg.com/vi/fixture/maxresdefault.jpg">
    `;
    document.body.innerHTML = `
      <video src="blob:https://www.youtube.com/runtime-player-id" width="1280" height="720"></video>
      <img src="https://i.ytimg.com/vi/fixture/hqdefault.jpg" width="480" height="360" alt="Video thumbnail">
      <img src="https://i.ytimg.com/vi/recommended/hqdefault.jpg" width="480" height="360" alt="Recommended video">
      <img src="https://yt3.ggpht.com/avatar" width="88" height="88" alt="Creator avatar">
      <img src="https://ads.example.test/banner.jpg" width="854" height="480" alt="Advertisement">
      <a href="blob:https://www.youtube.com/runtime-link">Runtime media</a>
    `;
  });

  it("keeps only the current Shorts thumbnails and removes page noise", () => {
    const result = scanPage();

    expect(result.items).toHaveLength(2);
    expect(result.items.every((item) => item.url.includes("/vi/fixture/"))).toBe(true);
    expect(result.items.some((item) => item.kind === "video")).toBe(false);
    expect(result.items.some((item) => item.url.startsWith("blob:"))).toBe(false);
    expect(result.items.some((item) => item.url.includes("recommended"))).toBe(false);
    expect(result.items.some((item) => item.url.includes("avatar"))).toBe(false);
    expect(result.items.some((item) => item.url.includes("ads.example"))).toBe(false);
  });

  it("applies the same current-video filtering to watch pages", () => {
    window.history.replaceState({}, "", "/watch?v=watch-fixture");
    document.head.innerHTML = `
      <title>Watch fixture - YouTube</title>
      <meta property="og:image" content="https://i.ytimg.com/vi/watch-fixture/maxresdefault.jpg">
    `;
    document.body.innerHTML = `
      <img src="https://i.ytimg.com/vi/watch-fixture/hqdefault.jpg" width="480" height="360" alt="Current video">
      <img src="https://i.ytimg.com/vi/other/hqdefault.jpg" width="480" height="360" alt="Recommendation">
    `;

    const result = scanPage();

    expect(result.items).toHaveLength(2);
    expect(result.items.every((item) => item.url.includes("/vi/watch-fixture/"))).toBe(true);
  });
});
