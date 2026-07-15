import type { MediaItem } from "./types";

const IMAGE_EXTENSIONS = new Set([
  "avif",
  "bmp",
  "gif",
  "ico",
  "jpeg",
  "jpg",
  "png",
  "svg",
  "tif",
  "tiff",
  "webp"
]);

const VIDEO_EXTENSIONS = new Set([
  "m4v",
  "mkv",
  "mov",
  "mp4",
  "mpeg",
  "mpg",
  "ogv",
  "webm"
]);

export function getFileExtension(url: string): string | null {
  try {
    const pathname = new URL(url).pathname;
    const match = pathname.match(/\.([a-zA-Z0-9]{2,5})$/);
    return match?.[1]?.toLowerCase() ?? null;
  } catch {
    return null;
  }
}

export function inferKindFromUrl(url: string): MediaItem["kind"] | null {
  const extension = getFileExtension(url);
  if (!extension) return null;
  if (IMAGE_EXTENSIONS.has(extension)) return "image";
  if (VIDEO_EXTENSIONS.has(extension)) return "video";
  return null;
}

export function sanitizeFilename(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "")
    .trim()
    .slice(0, 120) || "media";
}

export function filenameForItem(item: MediaItem, index: number): string {
  const extension = getFileExtension(item.url) ?? (item.kind === "video" ? "mp4" : "jpg");
  const rawName = (() => {
    try {
      const segment = new URL(item.url).pathname.split("/").filter(Boolean).pop();
      return segment ? decodeURIComponent(segment).replace(/\.[^.]+$/, "") : item.label;
    } catch {
      return item.label;
    }
  })();

  const paddedIndex = String(index + 1).padStart(2, "0");
  return `${paddedIndex}-${sanitizeFilename(rawName || item.kind)}.${extension}`;
}

export function formatDimensions(item: MediaItem): string {
  return item.width && item.height ? `${item.width} × ${item.height}` : "Size unknown";
}

export function hostnameFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Current page";
  }
}

