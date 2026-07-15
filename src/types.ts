export type MediaKind = "image" | "video";

export type MediaSource =
  | "element"
  | "source-set"
  | "background"
  | "metadata"
  | "link"
  | "poster";

export interface MediaItem {
  id: string;
  url: string;
  kind: MediaKind;
  source: MediaSource;
  width: number | null;
  height: number | null;
  label: string;
}

export interface ScanResult {
  pageTitle: string;
  pageUrl: string;
  items: MediaItem[];
  scannedElements: number;
}

export interface DownloadRequest {
  type: "DOWNLOAD_ITEMS";
  items: MediaItem[];
}

export interface DownloadResponse {
  ok: boolean;
  started: number;
  failed: number;
  error?: string;
}

