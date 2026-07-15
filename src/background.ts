import type { DownloadRequest, DownloadResponse } from "./types";
import { filenameForItem } from "./utils";

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (!isDownloadRequest(message)) return false;

  void downloadItems(message).then(sendResponse);
  return true;
});

function isDownloadRequest(message: unknown): message is DownloadRequest {
  if (!message || typeof message !== "object") return false;
  const request = message as Partial<DownloadRequest>;
  return request.type === "DOWNLOAD_ITEMS" && Array.isArray(request.items);
}

async function downloadItems(request: DownloadRequest): Promise<DownloadResponse> {
  let started = 0;
  let failed = 0;

  for (const [index, item] of request.items.slice(0, 250).entries()) {
    try {
      await chrome.downloads.download({
        url: item.url,
        filename: `Asset Sift/${filenameForItem(item, index)}`,
        conflictAction: "uniquify",
        saveAs: false
      });
      started += 1;
    } catch {
      failed += 1;
    }
  }

  return {
    ok: failed === 0,
    started,
    failed,
    error: failed > 0 ? `${failed} download${failed === 1 ? "" : "s"} could not be started.` : undefined
  };
}

