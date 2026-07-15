import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DownloadRequest, DownloadResponse, MediaItem } from "../src/types";

type MessageListener = (
  message: unknown,
  sender: chrome.runtime.MessageSender,
  sendResponse: (response: DownloadResponse) => void
) => boolean | undefined;

describe("background download queue", () => {
  let listener: MessageListener;
  let download: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.resetModules();
    download = vi.fn().mockResolvedValue(1);
    vi.stubGlobal("chrome", {
      runtime: {
        onMessage: {
          addListener: vi.fn((registered: MessageListener) => {
            listener = registered;
          })
        }
      },
      downloads: { download }
    });
    await import("../src/background");
  });

  it("ignores unrelated messages", () => {
    expect(listener({ type: "NOOP" }, {} as chrome.runtime.MessageSender, vi.fn())).toBe(false);
    expect(download).not.toHaveBeenCalled();
  });

  it("starts downloads with sanitized, unique filenames", async () => {
    const request: DownloadRequest = {
      type: "DOWNLOAD_ITEMS",
      items: [
        {
          ...mediaItem("placeholder.jpg", "image"),
          id: "unsafe-name",
          url: "https://cdn.example.test/launch%3Ahero%2F01%3F.jpg",
          label: "launch:hero/01?.jpg"
        }
      ]
    };

    const response = await send(request);

    expect(response).toEqual({ ok: true, started: 1, failed: 0, error: undefined });
    expect(download).toHaveBeenCalledWith({
      url: request.items[0]?.url,
      filename: "Asset Sift/01-launch-hero-01-.jpg",
      conflictAction: "uniquify",
      saveAs: false
    });
  });

  it("continues the queue and reports individual failures", async () => {
    download.mockResolvedValueOnce(1).mockRejectedValueOnce(new Error("blocked"));
    const request: DownloadRequest = {
      type: "DOWNLOAD_ITEMS",
      items: [mediaItem("one.jpg", "image"), mediaItem("two.mp4", "video")]
    };

    const response = await send(request);

    expect(download).toHaveBeenCalledTimes(2);
    expect(response.ok).toBe(false);
    expect(response.started).toBe(1);
    expect(response.failed).toBe(1);
  });

  it("caps a single batch at 250 downloads", async () => {
    const request: DownloadRequest = {
      type: "DOWNLOAD_ITEMS",
      items: Array.from({ length: 260 }, (_, index) => mediaItem(`${index}.jpg`, "image"))
    };

    const response = await send(request);

    expect(download).toHaveBeenCalledTimes(250);
    expect(response.started).toBe(250);
  });

  function send(request: DownloadRequest): Promise<DownloadResponse> {
    return new Promise((resolve) => {
      const keepsChannelOpen = listener(request, {} as chrome.runtime.MessageSender, resolve);
      expect(keepsChannelOpen).toBe(true);
    });
  }
});

function mediaItem(filename: string, kind: MediaItem["kind"]): MediaItem {
  return {
    id: filename,
    url: `https://cdn.example.test/${encodeURI(filename)}`,
    kind,
    source: "element",
    width: null,
    height: null,
    label: filename
  };
}
