// @vitest-environment happy-dom

import { beforeEach, describe, expect, it } from "vitest";
import { scanPage } from "../src/scanner";

describe("page scanner integration", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/gallery/page");
    document.head.innerHTML = `
      <title>Fixture gallery</title>
      <meta property="og:image" content="/social-card.jpg">
      <meta property="og:video" content="https://media.example.test/social.mp4">
    `;
    document.body.innerHTML = `
      <img src="/hero.jpg" width="1200" height="800" alt="Hero photograph">
      <img src="/hero.jpg" width="600" height="400" alt="Duplicate hero">
      <img data-src="/lazy.webp" alt="Lazy photograph">
      <picture>
        <source srcset="/responsive-small.webp 640w, /responsive-large.webp 1600w">
      </picture>
      <video src="/movie.mp4" poster="/poster.jpg" width="1280" height="720">
        <source src="/fallback.webm" type="video/webm">
      </video>
      <div id="cover" style="width: 900px; height: 500px; background-image: url('/cover.png')"></div>
      <a href="/download/photo.avif?raw=1">Original image</a>
      <a href="/download/trailer.mov#preview">Original video</a>
      <a href="javascript:alert(1)">Unsafe link</a>
    `;
  });

  it("finds, normalizes, classifies, and deduplicates page media", () => {
    const result = scanPage();
    const urls = result.items.map((item) => item.url);

    expect(result.pageTitle).toBe("Fixture gallery");
    expect(result.pageUrl).toBe("http://localhost:3000/gallery/page");
    expect(urls).toContain("http://localhost:3000/hero.jpg");
    expect(urls).toContain("http://localhost:3000/lazy.webp");
    expect(urls).toContain("http://localhost:3000/responsive-large.webp");
    expect(urls).toContain("http://localhost:3000/movie.mp4");
    expect(urls).toContain("http://localhost:3000/poster.jpg");
    expect(urls).toContain("http://localhost:3000/cover.png");
    expect(urls).toContain("http://localhost:3000/download/photo.avif?raw=1");
    expect(urls).toContain("http://localhost:3000/download/trailer.mov#preview");
    expect(urls).not.toContain("javascript:alert(1)");

    expect(result.items.filter((item) => item.url.endsWith("/hero.jpg"))).toHaveLength(1);
    expect(result.items.find((item) => item.url.endsWith("/movie.mp4"))?.kind).toBe("video");
    expect(result.items.find((item) => item.url.includes("photo.avif"))?.kind).toBe("image");
    expect(result.items.find((item) => item.url.endsWith("/cover.png"))?.source).toBe("background");
  });

  it("sorts detected media by pixel area", () => {
    const result = scanPage();
    const heroIndex = result.items.findIndex((item) => item.url.endsWith("/hero.jpg"));
    const lazyIndex = result.items.findIndex((item) => item.url.endsWith("/lazy.webp"));

    expect(heroIndex).toBeGreaterThanOrEqual(0);
    expect(lazyIndex).toBeGreaterThanOrEqual(0);
    expect(heroIndex).toBeLessThan(lazyIndex);
  });

  it("still works after Chrome-style function serialization", () => {
    const source = scanPage.toString();
    const recreated = Function(`"use strict"; return (${source});`)() as typeof scanPage;
    const result = recreated();

    expect(result.items.length).toBeGreaterThan(8);
    expect(result.items.some((item) => item.kind === "image")).toBe(true);
    expect(result.items.some((item) => item.kind === "video")).toBe(true);
  });
});
