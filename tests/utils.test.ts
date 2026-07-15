import { describe, expect, it } from "vitest";
import { filenameForItem, getFileExtension, inferKindFromUrl, sanitizeFilename } from "../src/utils";
import type { MediaItem } from "../src/types";

describe("media URL helpers", () => {
  it("reads extensions while ignoring query strings", () => {
    expect(getFileExtension("https://cdn.example.com/photo.webp?w=1200")).toBe("webp");
  });

  it("infers common media types", () => {
    expect(inferKindFromUrl("https://example.com/still.avif")).toBe("image");
    expect(inferKindFromUrl("https://example.com/clip.webm#t=2")).toBe("video");
    expect(inferKindFromUrl("https://example.com/page")).toBeNull();
  });
});

describe("download filenames", () => {
  it("removes unsafe filename characters", () => {
    expect(sanitizeFilename('summer:trip/hero*01?')).toBe("summer-trip-hero-01-");
  });

  it("creates a deterministic numbered filename", () => {
    const item: MediaItem = {
      id: "abc",
      url: "https://cdn.example.com/assets/hero%20image.png?size=large",
      kind: "image",
      source: "element",
      width: 1600,
      height: 900,
      label: "Hero image"
    };

    expect(filenameForItem(item, 2)).toBe("03-hero image.png");
  });
});

