import { scanInstagramReels, scanPage } from "./scanner";
import type {
  DownloadRequest,
  DownloadResponse,
  LinkedPage,
  MediaItem,
  MediaKind,
  ScanResult,
  SiteScanResult
} from "./types";
import { formatDimensions, hostnameFromUrl } from "./utils";

type Filter = "all" | MediaKind;

const elements = {
  controls: getElement<HTMLElement>("controls"),
  content: getElement<HTMLElement>("content"),
  downloadSelected: getElement<HTMLButtonElement>("download-selected-button"),
  emptyCopy: getElement<HTMLElement>("empty-copy"),
  emptyRescan: getElement<HTMLButtonElement>("empty-rescan-button"),
  emptyState: getElement<HTMLElement>("empty-state"),
  emptyTitle: getElement<HTMLElement>("empty-title"),
  loadingState: getElement<HTMLElement>("loading-state"),
  mediaGrid: getElement<HTMLElement>("media-grid"),
  rescan: getElement<HTMLButtonElement>("rescan-button"),
  scanSummary: getElement<HTMLElement>("scan-summary"),
  search: getElement<HTMLInputElement>("search-input"),
  selectedCount: getElement<HTMLElement>("selected-count"),
  selectionBar: getElement<HTMLElement>("selection-bar"),
  selectVisible: getElement<HTMLButtonElement>("select-visible-button"),
  siteScan: getElement<HTMLButtonElement>("site-scan-button"),
  siteScanAction: getElement<HTMLElement>("site-scan-action"),
  siteScanCopy: getElement<HTMLElement>("site-scan-copy"),
  siteScanTitle: getElement<HTMLElement>("site-scan-title"),
  siteName: getElement<HTMLElement>("site-name"),
  toast: getElement<HTMLElement>("toast"),
  totalBadge: getElement<HTMLElement>("total-badge")
};

let items: MediaItem[] = [];
let linkedPages: LinkedPage[] = [];
let selectedIds = new Set<string>();
let activeFilter: Filter = "all";
let activeTabId: number | undefined;
let currentPageUrl = "";
let query = "";
let toastTimer: ReturnType<typeof setTimeout> | undefined;

elements.rescan.addEventListener("click", () => void scanActivePage());
elements.emptyRescan.onclick = () => void scanActivePage();
elements.search.addEventListener("input", () => {
  query = elements.search.value.trim().toLowerCase();
  renderGrid();
});
elements.selectVisible.addEventListener("click", toggleVisibleSelection);
elements.siteScan.addEventListener("click", () => void scanLinkedPages());
elements.downloadSelected.addEventListener("click", () => {
  const selectedItems = items.filter((item) => selectedIds.has(item.id));
  void requestDownloads(selectedItems);
});

for (const button of document.querySelectorAll<HTMLButtonElement>(".filter-button")) {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter as Filter;
    document.querySelectorAll(".filter-button").forEach((candidate) => candidate.classList.remove("is-active"));
    button.classList.add("is-active");
    renderGrid();
  });
}

void scanActivePage();

async function scanActivePage(): Promise<void> {
  setLoadingState();

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url) throw new Error("The active tab is unavailable.");
    activeTabId = tab.id;

    elements.siteName.textContent = hostnameFromUrl(tab.url);
    if (!isScannableUrl(tab.url)) {
      throw new Error("Chrome protects this page from extensions. Open a regular website and try again.");
    }

    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: scanPage
    });

    const result = injection?.result as ScanResult | undefined;
    if (!result) throw new Error("The page did not return a scan result.");
    applyScanResult(result);
  } catch (error) {
    showError(error instanceof Error ? error.message : "This page could not be scanned.");
  }
}

function applyScanResult(result: ScanResult): void {
  items = result.items;
  linkedPages = result.linkedPages ?? [];
  currentPageUrl = result.pageUrl;
  selectedIds = new Set();
  query = "";
  elements.search.value = "";
  elements.siteName.textContent = hostnameFromUrl(result.pageUrl);
  updateCounts();
  configureSiteScan();
  elements.controls.hidden = items.length === 0 && linkedPages.length === 0 && !isYouTubeMediaUrl(currentPageUrl);
  elements.loadingState.hidden = true;

  if (items.length === 0) {
    showEmpty("Nothing surfaced", "Try scrolling through the page to load more media, then scan again.");
    return;
  }

  elements.emptyState.hidden = true;
  elements.mediaGrid.hidden = false;
  elements.rescan.disabled = false;
  renderGrid();
  updateSelectionBar();
}

function setLoadingState(): void {
  items = [];
  linkedPages = [];
  currentPageUrl = "";
  selectedIds.clear();
  elements.controls.hidden = true;
  elements.mediaGrid.hidden = true;
  elements.emptyState.hidden = true;
  elements.loadingState.hidden = false;
  elements.selectionBar.hidden = true;
  elements.siteScan.hidden = true;
  elements.rescan.disabled = true;
  elements.scanSummary.textContent = "Sifting the visible page…";
  elements.totalBadge.textContent = "—";
}

function showError(message: string): void {
  elements.loadingState.hidden = true;
  elements.controls.hidden = true;
  elements.mediaGrid.hidden = true;
  elements.totalBadge.textContent = "0";
  elements.scanSummary.textContent = "Scan unavailable";
  elements.rescan.disabled = false;
  showEmpty("Can’t scan this page", message);
}

function showEmpty(title: string, copy: string): void {
  elements.emptyTitle.textContent = title;
  elements.emptyCopy.textContent = copy;
  elements.emptyState.hidden = false;
  elements.mediaGrid.hidden = true;
  elements.selectionBar.hidden = true;
  elements.rescan.disabled = false;
}

function renderGrid(): void {
  const visible = getVisibleItems();
  elements.mediaGrid.replaceChildren();

  if (visible.length === 0) {
    elements.mediaGrid.hidden = true;
    if (activeFilter === "video" && !query && isYouTubeMediaUrl(currentPageUrl)) {
      showEmpty(
        "YouTube stream isn’t a file",
        "This player uses adaptive streaming. Use YouTube Download/Premium or Studio for the video."
      );
      elements.emptyRescan.textContent = "Show thumbnails";
      elements.emptyRescan.onclick = () => {
        setActiveFilter("image");
        renderGrid();
      };
    } else {
      showEmpty(
        "No matching media",
        query ? "Try a different search or switch the media filter." : "This page has no media in the selected category."
      );
      elements.emptyRescan.textContent = "Clear filters";
      elements.emptyRescan.onclick = () => clearFilters();
    }
  } else {
    elements.emptyState.hidden = true;
    elements.mediaGrid.hidden = false;
    elements.emptyRescan.textContent = "Scan again";
    elements.emptyRescan.onclick = () => void scanActivePage();
    const fragment = document.createDocumentFragment();
    visible.forEach((item, index) => fragment.append(createMediaCard(item, index)));
    elements.mediaGrid.append(fragment);
  }

  updateSelectAllLabel(visible);
}

function createMediaCard(item: MediaItem, index: number): HTMLElement {
  const card = document.createElement("article");
  card.className = "media-card";
  card.classList.toggle("is-selected", selectedIds.has(item.id));
  card.style.animationDelay = `${Math.min(index * 24, 240)}ms`;
  card.tabIndex = 0;
  card.setAttribute("role", "button");
  card.setAttribute("aria-label", `${selectedIds.has(item.id) ? "Deselect" : "Select"} ${item.label}`);

  const preview = document.createElement("div");
  preview.className = "preview";
  applyPreviewRatio(preview, item.width, item.height);
  const media = item.kind === "image" ? document.createElement("img") : document.createElement("video");
  media.src = item.url;
  media.setAttribute("aria-label", item.label);
  if (media instanceof HTMLImageElement) {
    media.alt = item.label;
    media.loading = "lazy";
    media.referrerPolicy = "no-referrer";
    media.addEventListener("load", () => applyPreviewRatio(preview, media.naturalWidth, media.naturalHeight));
  } else {
    media.muted = true;
    media.preload = "metadata";
    media.addEventListener("loadedmetadata", () => applyPreviewRatio(preview, media.videoWidth, media.videoHeight));
  }
  media.addEventListener("error", () => preview.classList.add("is-broken"));
  preview.append(media);

  const check = document.createElement("span");
  check.className = "selection-check";
  check.setAttribute("aria-hidden", "true");
  preview.append(check);

  const kindBadge = document.createElement("span");
  kindBadge.className = "kind-badge";
  kindBadge.textContent = item.kind;
  preview.append(kindBadge);

  const info = document.createElement("div");
  info.className = "card-info";
  const text = document.createElement("div");
  const title = document.createElement("p");
  title.className = "card-title";
  title.textContent = item.label;
  title.title = item.label;
  const metadata = document.createElement("p");
  metadata.className = "card-meta";
  metadata.textContent = `${formatDimensions(item)} · ${sourceLabel(item.source)}`;
  text.append(title, metadata);

  const downloadButton = document.createElement("button");
  downloadButton.className = "card-download";
  downloadButton.type = "button";
  downloadButton.title = "Download this item";
  downloadButton.setAttribute("aria-label", `Download ${item.label}`);
  downloadButton.append(createDownloadIcon());
  downloadButton.addEventListener("click", (event) => {
    event.stopPropagation();
    void requestDownloads([item]);
  });
  info.append(text, downloadButton);
  card.append(preview, info);

  const toggle = (): void => {
    if (selectedIds.has(item.id)) selectedIds.delete(item.id);
    else selectedIds.add(item.id);
    card.classList.toggle("is-selected", selectedIds.has(item.id));
    card.setAttribute("aria-label", `${selectedIds.has(item.id) ? "Deselect" : "Select"} ${item.label}`);
    updateSelectionBar();
    updateSelectAllLabel(getVisibleItems());
  };
  card.addEventListener("click", toggle);
  card.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggle();
    }
  });

  return card;
}

function getVisibleItems(): MediaItem[] {
  return items.filter((item) => {
    const matchesKind = activeFilter === "all" || item.kind === activeFilter;
    const haystack = `${item.label} ${item.url}`.toLowerCase();
    return matchesKind && (!query || haystack.includes(query));
  });
}

function applyPreviewRatio(preview: HTMLElement, width: number | null, height: number | null): void {
  if (!width || !height || width <= 0 || height <= 0) return;
  const ratio = Math.min(2.2, Math.max(0.5, width / height));
  preview.style.setProperty("--media-ratio", String(ratio));
  preview.dataset.aspectRatio = ratio.toFixed(3);
}

function toggleVisibleSelection(): void {
  const visible = getVisibleItems();
  const allSelected = visible.length > 0 && visible.every((item) => selectedIds.has(item.id));
  for (const item of visible) {
    if (allSelected) selectedIds.delete(item.id);
    else selectedIds.add(item.id);
  }
  renderGrid();
  updateSelectionBar();
}

function updateSelectAllLabel(visible: MediaItem[]): void {
  const allSelected = visible.length > 0 && visible.every((item) => selectedIds.has(item.id));
  elements.selectVisible.textContent = allSelected ? "Clear visible" : "Select all";
}

function updateSelectionBar(): void {
  elements.selectedCount.textContent = String(selectedIds.size);
  elements.selectionBar.hidden = selectedIds.size === 0;
}

function clearFilters(): void {
  activeFilter = "all";
  query = "";
  elements.search.value = "";
  document.querySelectorAll<HTMLButtonElement>(".filter-button").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.filter === "all");
  });
  renderGrid();
}

async function scanLinkedPages(): Promise<void> {
  if (!activeTabId || linkedPages.length === 0 || elements.siteScan.disabled) return;

  elements.siteScan.disabled = true;
  elements.siteScanAction.textContent = "Checking…";
  elements.siteScanCopy.textContent = `Opening ${linkedPages.length} linked Reel${linkedPages.length === 1 ? "" : "s"} in the background`;

  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: activeTabId },
      func: scanInstagramReels,
      args: [linkedPages]
    });
    const result = injection?.result as SiteScanResult | undefined;
    if (!result) throw new Error("Instagram did not return a scan result.");

    const existing = new Map(items.map((item) => [`${item.kind}:${item.url}`, item]));
    let added = 0;
    for (const item of result.items) {
      const key = `${item.kind}:${item.url}`;
      if (!existing.has(key)) added += 1;
      existing.set(key, item);
    }
    items = [...existing.values()];
    updateCounts();

    if (added > 0) {
      linkedPages = [];
      elements.siteScan.hidden = true;
      setActiveFilter("video");
      renderGrid();
      showToast(`${added} Reel video${added === 1 ? "" : "s"} found`);
      return;
    }

    if (result.failed > 0) {
      elements.siteScanCopy.textContent = `${result.failed} Reel page${result.failed === 1 ? " was" : "s were"} blocked by Instagram`;
      elements.siteScanAction.textContent = "Retry";
      showToast("Instagram did not expose a downloadable video URL");
    } else {
      linkedPages = [];
      elements.siteScan.hidden = true;
      showToast("No direct Reel video URLs were exposed");
    }
  } catch {
    elements.siteScanCopy.textContent = "Instagram blocked the linked-page check";
    elements.siteScanAction.textContent = "Retry";
    showToast("Reel pages could not be checked");
  } finally {
    elements.siteScan.disabled = false;
  }
}

function configureSiteScan(): void {
  const reelCount = linkedPages.filter((page) => page.kind === "instagram-reel").length;
  if (reelCount > 0) {
    elements.siteScan.hidden = false;
    elements.siteScan.disabled = false;
    elements.siteScan.dataset.mode = "action";
    elements.siteScanTitle.textContent = "Reels detected";
    elements.siteScanAction.textContent = "Find videos";
    elements.siteScanCopy.textContent = `${reelCount} linked Reel${reelCount === 1 ? "" : "s"} · user-triggered check`;
    return;
  }

  if (isYouTubeMediaUrl(currentPageUrl)) {
    elements.siteScan.hidden = false;
    elements.siteScan.disabled = true;
    elements.siteScan.dataset.mode = "info";
    elements.siteScanTitle.textContent = "YouTube streaming";
    elements.siteScanCopy.textContent = "Current video thumbnails only · use YouTube Download or Studio for video";
    elements.siteScanAction.textContent = "Official only";
    return;
  }

  elements.siteScan.hidden = true;
}

function updateCounts(): void {
  const imageCount = items.filter((item) => item.kind === "image").length;
  const videoCount = items.length - imageCount;
  elements.totalBadge.textContent = String(items.length);
  elements.scanSummary.textContent = `${imageCount} image${imageCount === 1 ? "" : "s"} · ${videoCount} video${videoCount === 1 ? "" : "s"}`;
}

function setActiveFilter(filter: Filter): void {
  activeFilter = filter;
  document.querySelectorAll<HTMLButtonElement>(".filter-button").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.filter === filter);
  });
}

async function requestDownloads(downloadItems: MediaItem[]): Promise<void> {
  if (downloadItems.length === 0) return;

  try {
    const request: DownloadRequest = { type: "DOWNLOAD_ITEMS", items: downloadItems };
    const response = (await chrome.runtime.sendMessage(request)) as DownloadResponse;
    if (response.started > 0) {
      showToast(`${response.started} ${response.started === 1 ? "download" : "downloads"} started`);
    }
    if (response.failed > 0) showToast(response.error ?? "Some downloads could not be started");
  } catch {
    showToast("The download could not be started");
  }
}

function showToast(message: string): void {
  if (toastTimer) clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  toastTimer = setTimeout(() => elements.toast.classList.remove("is-visible"), 2400);
}

function sourceLabel(source: MediaItem["source"]): string {
  const labels: Record<MediaItem["source"], string> = {
    background: "CSS",
    element: "Page",
    link: "Link",
    metadata: "Meta",
    poster: "Poster",
    "site-adapter": "Instagram",
    "source-set": "Hi-res"
  };
  return labels[source];
}

function createDownloadIcon(): SVGElement {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(namespace, "path");
  path.setAttribute("d", "M12 3v12m-4-4 4 4 4-4M5 20h14");
  svg.append(path);
  return svg;
}

function isScannableUrl(url: string): boolean {
  return /^(https?|file):/i.test(url);
}

function isYouTubeMediaUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const isYouTube = parsed.hostname === "youtube.com" || parsed.hostname.endsWith(".youtube.com");
    const isWatch = parsed.pathname === "/watch" && Boolean(parsed.searchParams.get("v"));
    const isShort = /^\/shorts\/[^/]+\/?$/.test(parsed.pathname);
    return isYouTube && (isWatch || isShort);
  } catch {
    return false;
  }
}

function getElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing #${id}`);
  return element as T;
}
