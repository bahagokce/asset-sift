import type { LinkedPage, MediaItem, MediaKind, MediaSource, ScanResult, SiteScanResult } from "./types";

/**
 * Runs inside the active page. Keep every runtime helper nested in this function:
 * Chrome serializes the function before injecting it into the page.
 */
export function scanPage(): ScanResult {
  const items = new Map<string, MediaItem>();
  const linkedPages = new Map<string, LinkedPage>();
  const imageExtensions = /\.(?:avif|bmp|gif|ico|jpe?g|png|svg|tiff?|webp)(?:$|[?#])/i;
  const videoExtensions = /\.(?:m4v|mkv|mov|mp4|mpe?g|ogv|webm)(?:$|[?#])/i;

  const normalizeUrl = (rawUrl: string | null | undefined): string | null => {
    if (!rawUrl) return null;
    const trimmed = rawUrl.trim().replace(/^['"]|['"]$/g, "");
    if (!trimmed || trimmed === "none") return null;

    try {
      const parsed = new URL(trimmed, document.baseURI);
      if (!["http:", "https:", "data:", "blob:"].includes(parsed.protocol)) return null;
      return parsed.href;
    } catch {
      return null;
    }
  };

  const makeId = (value: string): string => {
    let hash = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
  };

  const labelForUrl = (url: string, fallback: string): string => {
    try {
      const part = new URL(url).pathname.split("/").filter(Boolean).pop();
      return part ? decodeURIComponent(part).slice(0, 100) : fallback;
    } catch {
      return fallback;
    }
  };

  const add = (
    rawUrl: string | null | undefined,
    kind: MediaKind,
    source: MediaSource,
    details: { width?: number; height?: number; label?: string } = {}
  ): void => {
    const url = normalizeUrl(rawUrl);
    if (!url) return;

    const key = `${kind}:${url}`;
    const existing = items.get(key);
    const width = details.width && details.width > 0 ? Math.round(details.width) : null;
    const height = details.height && details.height > 0 ? Math.round(details.height) : null;

    if (existing) {
      if (!existing.width && width) existing.width = width;
      if (!existing.height && height) existing.height = height;
      if (!existing.label && details.label) existing.label = details.label;
      return;
    }

    items.set(key, {
      id: makeId(key),
      url,
      kind,
      source,
      width,
      height,
      label: (details.label || labelForUrl(url, kind)).trim().slice(0, 120)
    });
  };

  const addSrcset = (srcset: string | null, label: string): void => {
    if (!srcset) return;
    for (const candidate of srcset.split(",")) {
      const [url] = candidate.trim().split(/\s+/);
      add(url, "image", "source-set", { label });
    }
  };

  const lazyAttributes = [
    "data-src",
    "data-original",
    "data-lazy-src",
    "data-url",
    "data-image",
    "data-flickity-lazyload"
  ];

  for (const image of document.querySelectorAll<HTMLImageElement>("img")) {
    const label = image.alt || image.title || "Image";
    add(image.currentSrc || image.src, "image", "element", {
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
      label
    });
    addSrcset(image.srcset, label);
    for (const attribute of lazyAttributes) add(image.getAttribute(attribute), "image", "element", { label });
  }

  for (const source of document.querySelectorAll("picture source")) {
    addSrcset(source.getAttribute("srcset"), "Responsive image");
  }

  for (const video of document.querySelectorAll("video")) {
    const label = video.getAttribute("aria-label") || video.title || "Video";
    add(video.currentSrc || video.src, "video", "element", {
      width: video.videoWidth || video.clientWidth,
      height: video.videoHeight || video.clientHeight,
      label
    });
    add(video.poster || video.getAttribute("poster"), "image", "poster", {
      width: video.videoWidth,
      height: video.videoHeight,
      label: `${label} poster`
    });
    for (const source of video.querySelectorAll("source")) {
      add(source.src, "video", "element", { label });
    }
  }

  const allElements = Array.from(document.querySelectorAll<HTMLElement>("*")).slice(0, 5000);
  const backgroundUrlPattern = /url\((['"]?)(.*?)\1\)/g;
  for (const element of allElements) {
    const background = getComputedStyle(element).backgroundImage;
    if (!background || background === "none") continue;
    for (const match of background.matchAll(backgroundUrlPattern)) {
      add(match[2], "image", "background", {
        width: element.clientWidth,
        height: element.clientHeight,
        label: element.getAttribute("aria-label") || element.title || "Background image"
      });
    }
  }

  const metadataSelectors: Array<[string, MediaKind]> = [
    ['meta[property="og:image"]', "image"],
    ['meta[property="og:image:secure_url"]', "image"],
    ['meta[name="twitter:image"]', "image"],
    ['meta[property="og:video"]', "video"],
    ['meta[property="og:video:url"]', "video"],
    ['meta[name="twitter:player:stream"]', "video"]
  ];
  for (const [selector, kind] of metadataSelectors) {
    for (const meta of document.querySelectorAll<HTMLMetaElement>(selector)) {
      add(meta.content, kind, "metadata", { label: `Page ${kind}` });
    }
  }

  for (const anchor of document.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    const href = anchor.href;
    if (imageExtensions.test(href)) add(href, "image", "link", { label: anchor.textContent || "Linked image" });
    if (videoExtensions.test(href)) add(href, "video", "link", { label: anchor.textContent || "Linked video" });

    try {
      const url = new URL(href);
      const isInstagram = url.hostname === "instagram.com" || url.hostname.endsWith(".instagram.com");
      const segments = url.pathname.split("/").filter(Boolean);
      const reelIndex = segments.indexOf("reel");
      if (isInstagram && reelIndex >= 0 && segments[reelIndex + 1]) {
        url.search = "";
        url.hash = "";
        const image = anchor.querySelector<HTMLImageElement>("img");
        const label = image?.alt || anchor.getAttribute("aria-label") || anchor.title || "Instagram Reel";
        if (!linkedPages.has(url.href)) {
          linkedPages.set(url.href, {
            url: url.href,
            kind: "instagram-reel",
            label: label.trim().slice(0, 120)
          });
        }
      }
    } catch {
      // Ignore malformed links; direct media discovery above is unaffected.
    }
  }

  const sortedItems = [...items.values()].sort((a, b) => {
    const areaA = (a.width ?? 0) * (a.height ?? 0);
    const areaB = (b.width ?? 0) * (b.height ?? 0);
    return areaB - areaA;
  });

  return {
    pageTitle: document.title,
    pageUrl: location.href,
    items: sortedItems,
    linkedPages: [...linkedPages.values()].slice(0, 24),
    scannedElements: allElements.length
  };
}

/**
 * Runs on demand inside an Instagram tab. It checks only Reel pages already
 * linked from the visible profile grid and never crosses the current origin.
 */
export async function scanInstagramReels(pages: LinkedPage[]): Promise<SiteScanResult> {
  const items = new Map<string, MediaItem>();
  const candidates = pages.slice(0, 24).filter((page) => {
    try {
      const url = new URL(page.url);
      const sameOrigin = url.origin === location.origin;
      const isInstagram = url.hostname === "instagram.com" || url.hostname.endsWith(".instagram.com");
      return page.kind === "instagram-reel" && sameOrigin && isInstagram && url.protocol === "https:";
    } catch {
      return false;
    }
  });

  let cursor = 0;
  let failed = 0;

  const makeId = (value: string): string => {
    let hash = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
  };

  const decodeJsonString = (value: string): string | null => {
    try {
      return JSON.parse(`"${value}"`) as string;
    } catch {
      return null;
    }
  };

  const addVideo = (rawUrl: string | null | undefined, page: LinkedPage, width?: number, height?: number): void => {
    if (!rawUrl) return;
    try {
      const url = new URL(rawUrl.replace(/&amp;/g, "&"), page.url);
      if (!["http:", "https:"].includes(url.protocol)) return;
      const key = `video:${url.href}`;
      if (items.has(key)) return;
      items.set(key, {
        id: makeId(key),
        url: url.href,
        kind: "video",
        source: "site-adapter",
        width: width && width > 0 ? Math.round(width) : null,
        height: height && height > 0 ? Math.round(height) : null,
        label: page.label === "Instagram Reel" ? page.label : `Reel · ${page.label}`.slice(0, 120)
      });
    } catch {
      // Ignore malformed or incomplete media URLs.
    }
  };

  const inspectPage = async (page: LinkedPage): Promise<void> => {
    try {
      const response = await fetch(page.url, {
        credentials: "include",
        headers: { Accept: "text/html" },
        redirect: "follow"
      });
      if (!response.ok) throw new Error(`Instagram returned ${response.status}`);

      const html = await response.text();
      const parsed = new DOMParser().parseFromString(html, "text/html");
      const width = Number(parsed.querySelector<HTMLMetaElement>('meta[property="og:video:width"]')?.content) || undefined;
      const height = Number(parsed.querySelector<HTMLMetaElement>('meta[property="og:video:height"]')?.content) || undefined;

      for (const selector of [
        'meta[property="og:video"]',
        'meta[property="og:video:url"]',
        'meta[property="og:video:secure_url"]'
      ]) {
        for (const meta of parsed.querySelectorAll<HTMLMetaElement>(selector)) {
          addVideo(meta.content, page, width, height);
        }
      }

      for (const video of parsed.querySelectorAll<HTMLVideoElement>("video")) {
        addVideo(video.currentSrc || video.src || video.getAttribute("src"), page, video.videoWidth, video.videoHeight);
        for (const source of video.querySelectorAll<HTMLSourceElement>("source")) {
          addVideo(source.src || source.getAttribute("src"), page);
        }
      }

      const encodedUrlPattern = /"(?:video_url|videoUrl|playback_url|contentUrl)"\s*:\s*"((?:\\.|[^"\\])*)"/g;
      for (const match of html.matchAll(encodedUrlPattern)) {
        const decoded = decodeJsonString(match[1] ?? "");
        if (decoded && (/\.mp4(?:$|[?#])/i.test(decoded) || /video/i.test(decoded))) {
          addVideo(decoded, page, width, height);
        }
      }
    } catch {
      failed += 1;
    }
  };

  const worker = async (): Promise<void> => {
    while (cursor < candidates.length) {
      const page = candidates[cursor];
      cursor += 1;
      if (page) await inspectPage(page);
    }
  };

  const workerCount = Math.min(3, candidates.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  return {
    items: [...items.values()],
    checked: candidates.length,
    failed
  };
}
