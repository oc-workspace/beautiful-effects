import { describe, expect, it } from "vitest";
import { EFFECTS } from "../src/effects/registry";
import { getEffectSourceManifest, loadEffectSources } from "../src/effects/sourceLoader";
import { highlightCodeToLines } from "../src/lib/highlight";

describe("effect source loader", () => {
  it("discovers at least one real source file for every registered effect", () => {
    for (const effect of EFFECTS) {
      const manifest = getEffectSourceManifest(effect.id);
      expect(manifest.length).toBeGreaterThanOrEqual(1);
      expect(manifest[0].path).toBe("index.tsx");
      expect(manifest[0].repoPath).toBe(`src/effects/${effect.id}/index.tsx`);
    }
  });

  it("discovers multiple files for multi-file effects in deterministic order", async () => {
    const manifest = getEffectSourceManifest("let-it-snow");
    expect(manifest.map((f) => f.path)).toEqual(["index.tsx", "sound.ts"]);
    expect(manifest.map((f) => f.badge)).toEqual(["TSX", "TS"]);

    const loaded = await loadEffectSources("let-it-snow");
    expect(loaded).toHaveLength(2);
    expect(loaded[0].lineCount).toBeGreaterThan(100);
    expect(loaded[0].code).toContain("letItSnowEffect");
    expect(loaded[1].code.length).toBeGreaterThan(100);
  });

  it("exposes the standalone overlay script and shared music module", () => {
    expect(getEffectSourceManifest("snow-veil").map((f) => f.path)).toEqual(["index.tsx", "snow-overlay.js"]);
    expect(getEffectSourceManifest("let-it-snow-papercut").map((f) => f.path)).toEqual(["index.tsx", "music.ts"]);
  });

  it("loads single-file effect source lazily and handles unknown IDs safely", async () => {
    const auroraFiles = await loadEffectSources("aurora-ribbon");
    expect(auroraFiles).toHaveLength(1);
    expect(auroraFiles[0].code).toContain("auroraRibbonEffect");
    expect(auroraFiles[0].bytes).toBeGreaterThan(500);

    expect(getEffectSourceManifest("missing-effect")).toEqual([]);
    expect(await loadEffectSources("missing-effect")).toEqual([]);
  });

  it("highlights code into balanced per-line HTML preserving line counts", () => {
    const sample = [
      "/* multiline",
      "   comment */",
      "export const count: number = 42;",
      'const label = "aurora";',
    ].join("\n");

    const lines = highlightCodeToLines(sample, "tsx");
    expect(lines).toHaveLength(4);
    for (const line of lines) {
      const opens = (line.match(/<span\b/g) ?? []).length;
      const closes = (line.match(/<\/span>/g) ?? []).length;
      expect(opens).toBe(closes);
    }
  });
});
