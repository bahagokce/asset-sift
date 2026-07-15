// @vitest-environment happy-dom

import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MediaItem, ScanResult } from "../src/types";

const fixtureItems: MediaItem[] = [
  {
    id: "hero",
    url: "https://cdn.example.test/hero.jpg",
    kind: "image",
    source: "element",
    width: 1600,
    height: 900,
    label: "Hero photograph"
  },
  {
    id: "clip",
    url: "https://cdn.example.test/launch-clip.mp4",
    kind: "video",
    source: "element",
    width: 1280,
    height: 720,
    label: "Launch clip"
  },
  {
    id: "cover",
    url: "https://cdn.example.test/cover.webp",
    kind: "image",
    source: "background",
    width: null,
    height: null,
    label: "Cover texture"
  }
];

const scanResult: ScanResult = {
  pageTitle: "Fixture page",
  pageUrl: "https://www.example.test/gallery",
  items: fixtureItems,
  linkedPages: [],
  scannedElements: 42
};

describe("popup UI", () => {
  beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = popupBody();
  });

  it("renders scan results and supports filters, search, selection, and download", async () => {
    const sendMessage = vi.fn().mockResolvedValue({ ok: true, started: 1, failed: 0 });
    stubChrome({
      tabUrl: "https://www.example.test/gallery",
      scanResult,
      sendMessage
    });

    await import("../src/popup");
    await vi.waitFor(() => expect(document.querySelectorAll(".media-card")).toHaveLength(3));

    expect(document.getElementById("site-name")?.textContent).toBe("example.test");
    expect(document.getElementById("scan-summary")?.textContent).toBe("2 images · 1 video");
    expect(document.getElementById("total-badge")?.textContent).toBe("3");
    expect(document.querySelector<HTMLElement>('.preview[data-aspect-ratio="1.778"]')).not.toBeNull();

    click('[data-filter="video"]');
    expect(document.querySelectorAll(".media-card")).toHaveLength(1);
    expect(document.querySelector(".card-title")?.textContent).toBe("Launch clip");

    click('[data-filter="all"]');
    const search = document.getElementById("search-input") as HTMLInputElement;
    search.value = "cover";
    search.dispatchEvent(new Event("input", { bubbles: true }));
    expect(document.querySelectorAll(".media-card")).toHaveLength(1);
    expect(document.querySelector(".card-title")?.textContent).toBe("Cover texture");

    (document.querySelector(".media-card") as HTMLElement).click();
    expect(document.getElementById("selected-count")?.textContent).toBe("1");
    expect((document.getElementById("selection-bar") as HTMLElement).hidden).toBe(false);

    click("#download-selected-button");
    await vi.waitFor(() => expect(sendMessage).toHaveBeenCalledOnce());
    expect(sendMessage).toHaveBeenCalledWith({ type: "DOWNLOAD_ITEMS", items: [fixtureItems[2]] });
  });

  it("shows a useful error on protected browser pages", async () => {
    const executeScript = vi.fn();
    stubChrome({
      tabUrl: "chrome://extensions",
      scanResult,
      executeScript
    });

    await import("../src/popup");
    await vi.waitFor(() => expect(document.getElementById("empty-title")?.textContent).toBe("Can’t scan this page"));

    expect(document.getElementById("empty-copy")?.textContent).toContain("Chrome protects this page");
    expect(executeScript).not.toHaveBeenCalled();
  });

  it("offers an on-demand Instagram Reel scan and switches to found videos", async () => {
    const instagramResult: ScanResult = {
      pageTitle: "Creator reels",
      pageUrl: "https://www.instagram.com/creator/reels/",
      items: [fixtureItems[0]!],
      linkedPages: [
        {
          url: "https://www.instagram.com/reel/ABC123/",
          kind: "instagram-reel",
          label: "Sunset Reel"
        }
      ],
      scannedElements: 30
    };
    const reelVideo: MediaItem = {
      id: "reel-video",
      url: "https://scontent.example.test/reel.mp4",
      kind: "video",
      source: "site-adapter",
      width: 1080,
      height: 1920,
      label: "Reel · Sunset Reel"
    };
    const executeScript = vi
      .fn()
      .mockResolvedValueOnce([{ result: instagramResult }])
      .mockResolvedValueOnce([{ result: { items: [reelVideo], checked: 1, failed: 0 } }]);
    stubChrome({
      tabUrl: instagramResult.pageUrl,
      scanResult: instagramResult,
      executeScript
    });

    await import("../src/popup");
    await vi.waitFor(() => expect((document.getElementById("site-scan-button") as HTMLElement).hidden).toBe(false));
    expect(document.getElementById("site-scan-copy")?.textContent).toContain("1 linked Reel");

    click("#site-scan-button");
    await vi.waitFor(() => expect(document.querySelectorAll(".media-card")).toHaveLength(1));
    expect(document.querySelector(".card-title")?.textContent).toBe("Reel · Sunset Reel");
    expect(document.querySelector<HTMLElement>('.preview[data-aspect-ratio="0.563"]')).not.toBeNull();
    expect(document.querySelector('[data-filter="video"]')?.classList.contains("is-active")).toBe(true);
    expect(document.getElementById("scan-summary")?.textContent).toBe("1 image · 1 video");
    expect(executeScript).toHaveBeenCalledTimes(2);
  });

  it("explains YouTube's official download boundary without offering a broken blob download", async () => {
    const youtubeResult: ScanResult = {
      pageTitle: "Fixture video",
      pageUrl: "https://www.youtube.com/shorts/fixture",
      items: [fixtureItems[0]!],
      linkedPages: [],
      scannedElements: 60
    };
    stubChrome({ tabUrl: youtubeResult.pageUrl, scanResult: youtubeResult });

    await import("../src/popup");
    await vi.waitFor(() => expect(document.getElementById("site-scan-title")?.textContent).toBe("YouTube streaming"));

    const notice = document.getElementById("site-scan-button") as HTMLButtonElement;
    expect(notice.hidden).toBe(false);
    expect(notice.disabled).toBe(true);
    expect(notice.dataset.mode).toBe("info");
    expect(document.getElementById("site-scan-copy")?.textContent).toContain("YouTube Download or Studio");
    expect(document.getElementById("site-scan-action")?.textContent).toBe("Official only");

    click('[data-filter="video"]');
    expect(document.getElementById("empty-title")?.textContent).toBe("YouTube stream isn’t a file");
    expect(document.getElementById("empty-copy")?.textContent).toContain("adaptive streaming");
    expect(document.getElementById("empty-rescan-button")?.textContent).toBe("Show thumbnails");

    click("#empty-rescan-button");
    expect(document.querySelectorAll(".media-card")).toHaveLength(1);
    expect(document.querySelector('[data-filter="image"]')?.classList.contains("is-active")).toBe(true);
  });
});

function popupBody(): string {
  const html = readFileSync("popup.html", "utf8");
  const body = html.match(/<body>([\s\S]*?)<\/body>/i)?.[1];
  if (!body) throw new Error("Popup body fixture is missing");
  return body.replace(/<script[\s\S]*?<\/script>/gi, "");
}

function stubChrome(options: {
  tabUrl: string;
  scanResult: ScanResult;
  sendMessage?: ReturnType<typeof vi.fn>;
  executeScript?: ReturnType<typeof vi.fn>;
}): void {
  const executeScript = options.executeScript ?? vi.fn().mockResolvedValue([{ result: options.scanResult }]);
  vi.stubGlobal("chrome", {
    tabs: {
      query: vi.fn().mockResolvedValue([{ id: 7, url: options.tabUrl }])
    },
    scripting: { executeScript },
    runtime: {
      sendMessage: options.sendMessage ?? vi.fn().mockResolvedValue({ ok: true, started: 0, failed: 0 })
    }
  });
}

function click(selector: string): void {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`Missing ${selector}`);
  element.click();
}
