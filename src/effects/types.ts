import type { ComponentType } from "react";

export type EffectCategory = "shader" | "canvas" | "css" | "svg";

export interface EffectParam {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit?: string;
}

export interface EffectRenderProps {
  mode: "card" | "stage";
  paused: boolean;
  params: Record<string, number>;
}

export interface EffectDefinition {
  id: string;
  title: string;
  subtitle: string;
  category: EffectCategory;
  categoryLabel: string;
  tech: string[];
  tags: string[];
  description: string;
  interactionHint: string;
  accent: string;
  params: EffectParam[];
  Component: ComponentType<EffectRenderProps>;
}

export const CATEGORY_OPTIONS: Array<{ value: "all" | EffectCategory; label: string }> = [
  { value: "all", label: "全部特效" },
  { value: "shader", label: "WebGL / Shader" },
  { value: "canvas", label: "Canvas 2D" },
  { value: "css", label: "CSS 3D" },
  { value: "svg", label: "SVG / 物理" },
];
