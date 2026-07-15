// @vitest-environment happy-dom
// @vitest-environment-options {"url":"https://www.instagram.com/creator/reels/"}

import { beforeEach, describe, expect, it, vi } from "vitest";
import { scanInstagramReels, scanPage } from "../src/scanner";
import type { LinkedPage } from "../src/types";

describe("Instagram Reel adapter", () => {
  beforeEach(() => {
    document.head.innerHTML = "<title>Creator reels</title>";
    document.body.innerHTML = `
      <a href="/reel/ABC123/?utm_source=profile">
        <img src="https://cdninstagram.example/cover-one.jpg" alt="Sunset Reel">
      </a>
      <a href="/reel/ABC123/" aria-label="Duplicate Reel link"></a>
      <a href="/reels/PLURAL456/"><img src="/plural.jpg" alt="Plural path Reel"></a>
      <a href="/p/POST789/"><img src="/post.jpg" alt="Post path inside Reels grid"></a>
      <a href="https://example.com/reel/OUTSIDE/"><img src="/outside.jpg"></a>
    `;
    vi.restoreAllMocks();
  });

  it("discovers and deduplicates Reel links without counting covers as video", () => {
    const result = scanPage();

    expect(result.linkedPages).toEqual([
      {
        url: "https://www.instagram.com/reel/ABC123/",
        kind: "instagram-reel",
        label: "Sunset Reel"
      },
      {
        url: "https://www.instagram.com/reels/PLURAL456/",
        kind: "instagram-reel",
        label: "Plural path Reel"
      },
      {
        url: "https://www.instagram.com/p/POST789/",
        kind: "instagram-reel",
        label: "Post path inside Reels grid"
      }
    ]);
    expect(result.items.filter((item) => item.kind === "video")).toHaveLength(0);
  });

  it("extracts direct videos from Reel metadata and encoded page data", async () => {
    const pages: LinkedPage[] = [
      { url: "https://www.instagram.com/reel/ONE/", kind: "instagram-reel", label: "First Reel" },
      { url: "https://www.instagram.com/reel/TWO/", kind: "instagram-reel", label: "Second Reel" },
      { url: "https://www.instagram.com/p/THREE/", kind: "instagram-reel", label: "Third Reel" }
    ];
    const htmlByUrl: Record<string, string> = {
      [pages[0]!.url]: `
        <meta property="og:video" content="https://scontent.example/video-one.mp4?token=a&amp;part=1">
        <meta property="og:video:width" content="1080">
        <meta property="og:video:height" content="1920">
      `,
      [pages[1]!.url]: `<script>window.__data={"video_url":"https:\\/\\/scontent.example\\/video-two.mp4?token=b\\u0026part=2"}</script>`,
      [pages[2]!.url]: `<script type="application/json">{"items":[{"video_versions":[{"width":720,"height":1280,"url":"https://scontent.example/video-three.mp4"}],"image_versions2":{"candidates":[{"url":"https://scontent.example/not-a-video.jpg"}]}}]}</script>`
    };
    const fetchMock = vi.fn(async (url: string) => ({
      ok: true,
      status: 200,
      text: async () => htmlByUrl[url] ?? ""
    }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await scanInstagramReels(pages);

    expect(result).toMatchObject({ checked: 3, failed: 0 });
    expect(result.items).toHaveLength(3);
    expect(result.items.map((item) => item.url)).toContain("https://scontent.example/video-one.mp4?token=a&part=1");
    expect(result.items.map((item) => item.url)).toContain("https://scontent.example/video-two.mp4?token=b&part=2");
    expect(result.items.map((item) => item.url)).toContain("https://scontent.example/video-three.mp4");
    expect(result.items.map((item) => item.url)).not.toContain("https://scontent.example/not-a-video.jpg");
    expect(result.items[0]?.source).toBe("site-adapter");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("uses Instagram's structured-data response when page HTML omits video metadata", async () => {
    const page: LinkedPage = {
      url: "https://www.instagram.com/reel/FALLBACK/",
      kind: "instagram-reel",
      label: "Fallback Reel"
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200, text: async () => "<html><body>No media metadata</body></html>" })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => '{"video_url":"https:\\/\\/scontent.example\\/fallback.mp4?x=1\\u0026y=2"}'
      });
    vi.stubGlobal("fetch", fetchMock);

    const result = await scanInstagramReels([page]);

    expect(result.items[0]?.url).toBe("https://scontent.example/fallback.mp4?x=1&y=2");
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://www.instagram.com/reel/FALLBACK/?__a=1&__d=dis",
      expect.objectContaining({ credentials: "include" })
    );
  });

  it("refuses cross-origin or non-Instagram linked pages", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await scanInstagramReels([
      { url: "https://evil.example/reel/ONE/", kind: "instagram-reel", label: "Outside" }
    ]);

    expect(result).toEqual({ items: [], checked: 0, failed: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("remains executable after Chrome-style serialization", async () => {
    const source = scanInstagramReels.toString();
    const recreated = Function(`"use strict"; return (${source});`)() as typeof scanInstagramReels;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => '<meta property="og:video" content="https://scontent.example/serialized.mp4">'
    }));

    const result = await recreated([
      { url: "https://www.instagram.com/reel/SERIAL/", kind: "instagram-reel", label: "Serialized Reel" }
    ]);

    expect(result.items[0]?.url).toBe("https://scontent.example/serialized.mp4");
  });
});
