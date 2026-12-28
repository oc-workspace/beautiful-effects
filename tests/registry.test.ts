import { describe, expect, it } from "vitest";
import { EFFECTS, filterEffects, getDefaultParams, getEffectById } from "../src/effects/registry";

describe("effects registry", () => {
  it("contains valid starter effects with unique slug IDs", () => {
    expect(EFFECTS.length).toBeGreaterThanOrEqual(4);

    const ids = new Set<string>();
    for (const effect of EFFECTS) {
      expect(effect.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(ids.has(effect.id)).toBe(false);
      ids.add(effect.id);

      expect(effect.title.trim().length).toBeGreaterThan(0);
      expect(effect.subtitle.trim().length).toBeGreaterThan(0);
      expect(effect.description.trim().length).toBeGreaterThan(0);
      expect(effect.tech.length).toBeGreaterThan(0);
      expect(effect.tags.length).toBeGreaterThan(0);

      for (const param of effect.params) {
        expect(param.step).toBeGreaterThan(0);
        expect(param.min).toBeLessThanOrEqual(param.defaultValue);
        expect(param.defaultValue).toBeLessThanOrEqual(param.max);
      }
    }
  });

  it("looks up effects by ID and builds default parameter maps", () => {
    const aurora = getEffectById("aurora-ribbon");
    expect(aurora).toBeDefined();
    expect(aurora?.category).toBe("shader");

    const defaults = getDefaultParams(aurora!);
    expect(defaults.speed).toBe(1.0);
    expect(defaults.layers).toBe(4);
    expect(getEffectById("non-existent-effect")).toBeUndefined();
  });

  it("filters effects by category and search query", () => {
    const shaderOnly = filterEffects(EFFECTS, "shader", "");
    expect(shaderOnly.map((e) => e.id)).toEqual(["aurora-ribbon"]);

    const byKeyword = filterEffects(EFFECTS, "all", "全息");
    expect(byKeyword.map((e) => e.id)).toEqual(["prismatic-holo-card"]);

    const combinedMiss = filterEffects(EFFECTS, "canvas", "极光");
    expect(combinedMiss).toHaveLength(0);

    const snow = getEffectById("let-it-snow");
    expect(snow).toBeDefined();
    expect(snow?.category).toBe("canvas");
    expect(getDefaultParams(snow!).snowDensity).toBe(150);
    expect(filterEffects(EFFECTS, "canvas", "堆雪人").map((e) => e.id)).toEqual([
      "let-it-snow",
      "let-it-snow-papercut-cozy",
    ]);
    expect(filterEffects(EFFECTS, "canvas", "剪纸").map((e) => e.id)).toEqual([
      "let-it-snow-papercut",
      "let-it-snow-papercut-cozy",
    ]);
  });
});
