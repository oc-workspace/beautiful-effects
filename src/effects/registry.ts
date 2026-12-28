import { auroraRibbonEffect } from "./aurora-ribbon";
import { letItSnowEffect } from "./let-it-snow";
import { letItSnowPapercutEffect } from "./let-it-snow-papercut";
import { letItSnowPapercutCozyEffect } from "./let-it-snow-papercut-cozy";
import { liquidMetaballEffect } from "./liquid-metaball";
import { magneticConstellationEffect } from "./magnetic-constellation";
import { prismaticHoloCardEffect } from "./prismatic-holo-card";
import { snowVeilEffect } from "./snow-veil";
import type { EffectCategory, EffectDefinition } from "./types";

export const EFFECTS: EffectDefinition[] = [
  auroraRibbonEffect,
  letItSnowEffect,
  letItSnowPapercutEffect,
  letItSnowPapercutCozyEffect,
  snowVeilEffect,
  magneticConstellationEffect,
  prismaticHoloCardEffect,
  liquidMetaballEffect,
];

export function getEffectById(id: string): EffectDefinition | undefined {
  return EFFECTS.find((item) => item.id === id);
}

export function getDefaultParams(effect: EffectDefinition): Record<string, number> {
  return Object.fromEntries(effect.params.map((param) => [param.key, param.defaultValue]));
}

export function filterEffects(
  effects: EffectDefinition[],
  category: "all" | EffectCategory,
  query: string,
): EffectDefinition[] {
  const normalizedQuery = query.trim().toLowerCase();

  return effects.filter((effect) => {
    if (category !== "all" && effect.category !== category) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    const haystack = [
      effect.id,
      effect.title,
      effect.subtitle,
      effect.categoryLabel,
      effect.description,
      ...effect.tech,
      ...effect.tags,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}
