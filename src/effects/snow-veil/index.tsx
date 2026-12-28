import { Check, Copy, Download, Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { EffectDefinition, EffectRenderProps } from "../types";
import "./snow-overlay.js";
import scriptUrl from "./snow-overlay.js?url&no-inline";

interface SnowOptions {
  target?: HTMLElement | null;
  density?: number;
  speed?: number;
  size?: number;
  wind?: number;
  opacity?: number;
  color?: string;
  zIndex?: number;
}

interface SnowHandle {
  set: (options: SnowOptions) => void;
  pause: () => void;
  resume: () => void;
  destroy: () => void;
}

declare global {
  interface Window {
    SnowOverlay: { create: (options?: SnowOptions) => SnowHandle };
  }
}

const NIGHT_SNOW = "#ffffff";
const DAY_SNOW = "#9db7dc";

const DRINKS = [
  { name: "热可可", note: "棉花糖加量" },
  { name: "肉桂拿铁", note: "少糖更香" },
  { name: "姜饼茶", note: "暖手首选" },
];

function SnowVeil({ mode, paused, params }: EffectRenderProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const snowRef = useRef<SnowHandle | null>(null);
  const [night, setNight] = useState(true);
  const [cups, setCups] = useState(0);
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");

  const color = night ? NIGHT_SNOW : DAY_SNOW;
  const { density = 140, speed = 1, size = 1, wind = 8 } = params;

  useEffect(() => {
    const snow = window.SnowOverlay.create({ target: wrapRef.current, zIndex: 5 });
    snowRef.current = snow;
    return () => {
      snowRef.current = null;
      snow.destroy();
    };
  }, []);

  useEffect(() => {
    snowRef.current?.set({ density: mode === "card" ? density * 2 : density, speed, size, wind, color });
  }, [mode, density, speed, size, wind, color]);

  useEffect(() => {
    if (paused) snowRef.current?.pause();
    else snowRef.current?.resume();
  }, [paused]);

  const copySnippet = async () => {
    const snippet = `<script src="snow-overlay.js" data-density="${density}" data-speed="${speed}" data-size="${size}" data-wind="${wind}" data-color="${color}" defer></script>`;
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
    window.setTimeout(() => setCopied("idle"), 1800);
  };

  const stage = mode === "stage";
  const buttonClass =
    "inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] px-2.5 py-1.5 text-slate-200 transition hover:bg-white/15";

  return (
    <div
      ref={wrapRef}
      className={`relative isolate h-full w-full overflow-hidden transition-colors duration-500 ${
        night ? "bg-[#17233b] text-slate-100" : "bg-[#f3f1ec] text-[#26324a]"
      }`}
    >
      {/* A sample page underneath, to show that the snow never blocks clicks */}
      <div className="flex h-full flex-col items-center justify-center px-5 pb-6 text-center">
        <p className={stage ? "text-3xl font-semibold sm:text-5xl" : "text-xl font-semibold"}>雪天小馆</p>
        <p className={`mt-2 opacity-75 ${stage ? "text-sm sm:text-base" : "text-xs"}`}>
          外面在下雪，进来喝杯热的
        </p>
        {stage && (
          <ul className="mt-7 hidden gap-3 sm:flex">
            {DRINKS.map((drink) => (
              <li
                key={drink.name}
                className={`w-36 rounded-xl border px-4 py-3 text-left ${
                  night ? "border-white/15 bg-white/[0.06]" : "border-[#26324a]/15 bg-white"
                }`}
              >
                <p className="text-sm font-medium">{drink.name}</p>
                <p className="mt-0.5 text-xs opacity-70">{drink.note}</p>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() => setCups((n) => n + 1)}
          className={`mt-6 rounded-full bg-[#d9542b] font-medium text-white transition hover:bg-[#c1471f] ${
            stage ? "px-6 py-2.5 text-sm" : "px-4 py-1.5 text-xs"
          }`}
        >
          {cups === 0 ? "来一杯" : `已点 ${cups} 杯`}
        </button>
      </div>

      {stage && (
        <div className="absolute left-4 top-72 z-10 flex max-w-[calc(100vw-2rem)] flex-wrap items-center gap-1.5 rounded-2xl border border-white/15 bg-black/75 p-2 text-xs backdrop-blur-xl sm:bottom-5 sm:left-5 sm:top-auto sm:max-w-[calc(100vw-22rem)]">
          <button type="button" onClick={() => setNight((v) => !v)} className={buttonClass} title="切换示例网页的深浅底色">
            {night ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{night ? "浅色网页" : "深色网页"}</span>
          </button>
          <a href={scriptUrl} download="snow-overlay.js" className={buttonClass} title="下载单文件脚本，放进自己的网站">
            <Download className="h-3.5 w-3.5" />
            <span>下载脚本</span>
          </a>
          <button type="button" onClick={copySnippet} className={buttonClass} title="复制带当前参数的嵌入代码">
            {copied === "done" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span aria-live="polite">
              {copied === "done" ? "已复制" : copied === "failed" ? "复制失败" : "复制嵌入代码"}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

export const snowVeilEffect: EffectDefinition = {
  id: "snow-veil",
  title: "轻雪图层",
  subtitle: "Snow Veil Overlay",
  category: "canvas",
  categoryLabel: "Canvas 2D",
  tech: ["Canvas 2D", "Transparent Overlay", "Zero Dependency"],
  tags: ["飘雪", "图层", "透明", "网页装饰", "嵌入"],
  description:
    "只有雪花的透明图层，盖在任意网页上也不挡点击；单文件、零依赖，下载脚本后加一行代码就能让自己的网站下雪。",
  interactionHint: "调好雪量与风向，再下载脚本并复制嵌入代码",
  accent: "#c7dcf7",
  params: [
    { key: "density", label: "雪花密度", min: 20, max: 500, step: 10, defaultValue: 140 },
    { key: "speed", label: "下落速度", min: 0.2, max: 3, step: 0.1, defaultValue: 1, unit: "x" },
    { key: "size", label: "雪花大小", min: 0.5, max: 3, step: 0.1, defaultValue: 1, unit: "x" },
    { key: "wind", label: "风向风力", min: -40, max: 40, step: 1, defaultValue: 8 },
  ],
  Component: SnowVeil,
};
