import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface Manifest {
  manifest_version: number;
  version: string;
  permissions?: string[];
  host_permissions?: string[];
  content_scripts?: unknown[];
  background?: { service_worker?: string; type?: string };
  action?: { default_popup?: string; default_icon?: Record<string, string> };
  icons?: Record<string, string>;
}

const manifest = JSON.parse(readFileSync(new URL("../public/manifest.json", import.meta.url), "utf8")) as Manifest;
const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };

describe("extension manifest", () => {
  it("uses Manifest V3 with the minimum declared permissions", () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.permissions).toEqual(["activeTab", "scripting", "downloads"]);
    expect(manifest.host_permissions).toBeUndefined();
    expect(manifest.content_scripts).toBeUndefined();
  });

  it("keeps package and extension versions aligned", () => {
    expect(manifest.version).toBe(packageJson.version);
  });

  it("references existing popup, worker, and icon source files", () => {
    expect(manifest.background).toEqual({ service_worker: "background.js", type: "module" });
    expect(manifest.action?.default_popup).toBe("popup.html");

    const referencedIcons = new Set([
      ...Object.values(manifest.icons ?? {}),
      ...Object.values(manifest.action?.default_icon ?? {})
    ]);
    expect(referencedIcons.size).toBe(4);
    for (const icon of referencedIcons) {
      expect(existsSync(new URL(`../public/${icon}`, import.meta.url)), icon).toBe(true);
    }
  });

  it("keeps executable code external for extension CSP compliance", () => {
    const popup = readFileSync(new URL("../popup.html", import.meta.url), "utf8");
    expect(popup).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/i);
    expect(popup).not.toMatch(/\son\w+\s*=/i);
  });
});

