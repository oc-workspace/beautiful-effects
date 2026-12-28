import { Shovel, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef } from "react";
import type { EffectDefinition, EffectRenderProps } from "../types";
import { useWinterMusic } from "./music";

interface Flake {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
}

// The scene is laid out in a virtual space 380 units tall, anchored to the bottom edge.
const SCENE_H = 380;
const MIN_SCENE_W = 440;
const BASE_DEPTH = 4;
const MAX_DEPTH = 42;

const buttonClass =
  "inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/60 px-3 py-2 text-xs text-slate-100 backdrop-blur-xl transition hover:bg-black/80";

const groundY = (x: number) => 318 + 14 * Math.sin(x / 95) + 7 * Math.sin(x / 41 + 1);

function PapercutSnowCanvas({ mode, paused, params }: EffectRenderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paramsRef = useRef(params);
  const pausedRef = useRef(paused);
  const shovelRef = useRef<() => void>(() => {});
  const { musicOn, toggleMusic } = useWinterMusic(paused, params.wind ?? 5);

  paramsRef.current = params;
  pausedRef.current = paused;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let sceneW = 0;
    let skyTop = 0; // <= 0: extra sky above the scene on tall containers
    let depth: number[] = [];
    let flakes: Flake[] = [];
    let rafId = 0;
    let last = 0;

    const createFlake = (anywhere: boolean): Flake => {
      const near = Math.random();
      return {
        x: Math.random() * sceneW,
        y: anywhere ? skyTop + Math.random() * (SCENE_H - skyTop) : skyTop - 6,
        r: 0.8 + near * 2.4,
        speed: 22 + near * 50,
        phase: Math.random() * Math.PI * 2,
      };
    };

    const resize = () => {
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scale = Math.min(height / SCENE_H, width / MIN_SCENE_W);
      const nextW = width / scale;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      skyTop = SCENE_H - height / scale;
      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, -skyTop * scale * dpr);

      if (Math.abs(nextW - sceneW) > 0.5) {
        sceneW = nextW;
        depth = new Array<number>(Math.ceil(sceneW) + 1).fill(BASE_DEPTH);
        flakes = [];
      }
    };

    const step = (dt: number) => {
      const density = paramsRef.current.snowfall ?? 220;
      const wind = (paramsRef.current.wind ?? 5) * 3;
      const count = Math.round(density * (sceneW / 680));

      while (flakes.length < count) flakes.push(createFlake(true));
      flakes.length = count;

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.phase += dt * 1.5;
        f.y += f.speed * dt;
        f.x += (wind * (f.speed / 72) + Math.sin(f.phase) * 12) * dt;
        if (f.x < -5) f.x = sceneW + 4;
        else if (f.x > sceneW + 5) f.x = -4;

        const col = Math.max(0, Math.min(depth.length - 1, Math.round(f.x)));
        if (f.y <= groundY(col) - depth[col] + 12) continue;

        // Landed: spread the flake over neighbouring columns so drifts stay smooth.
        for (let j = -7; j <= 7; j++) {
          const k = col + j;
          if (k >= 0 && k < depth.length && depth[k] < MAX_DEPTH) {
            depth[k] += f.r * 0.05 * (1 - Math.abs(j) / 8);
          }
        }
        flakes[i] = createFlake(false);
      }
    };

    const triangle = (x: number, y: number, w: number, h: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x, y - h);
      ctx.lineTo(x + w / 2, y);
      ctx.lineTo(x - w / 2, y);
      ctx.fill();
    };

    const drawTree = (x: number, s: number) => {
      const base = groundY(x) + 4;
      ctx.fillStyle = "#4a3428";
      ctx.fillRect(x - 4 * s, base - 14 * s, 8 * s, 16 * s);
      for (let i = 0; i < 3; i++) {
        const y = base - (12 + i * 24) * s;
        const w = (62 - i * 14) * s;
        const h = 40 * s;
        triangle(x, y, w, h, "#1f4d45");
        triangle(x, y - h * 0.55, w * 0.45, h * 0.45, "#e8f0fa");
      }
    };

    const drawHill = (y: number, amp: number, len: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, SCENE_H);
      for (let x = 0; x <= sceneW + 4; x += 4) ctx.lineTo(x, y + amp * Math.sin(x / len + 2));
      ctx.lineTo(sceneW, SCENE_H);
      ctx.fill();
    };

    const drawCabin = (x: number) => {
      const base = groundY(x) + 6;
      ctx.fillStyle = "#5b3a29";
      ctx.fillRect(x + 22, base - 108, 14, 34);
      ctx.fillStyle = "#7a4e36";
      ctx.fillRect(x - 48, base - 56, 96, 60);
      ctx.fillStyle = "#ffcf70";
      ctx.fillRect(x - 34, base - 42, 22, 20);
      ctx.fillRect(x + 14, base - 42, 22, 20);
      ctx.fillStyle = "#4a2c1f";
      ctx.fillRect(x - 8, base - 36, 16, 38);
      ctx.fillRect(x - 24, base - 42, 2, 20);
      ctx.fillRect(x + 24, base - 42, 2, 20);
      triangle(x, base - 52, 124, 48, "#e8f0fa");
      ctx.fillRect(x + 20, base - 112, 18, 6);
    };

    const draw = () => {
      ctx.fillStyle = "#14213d";
      ctx.fillRect(0, skyTop, sceneW, SCENE_H - skyTop);

      ctx.fillStyle = "#8fa3c8";
      const skyH = 200 - skyTop;
      const starCount = Math.round((45 * sceneW * skyH) / (680 * 200));
      for (let i = 0; i < starCount; i++) {
        ctx.fillRect((i * 137.5) % sceneW, skyTop + ((i * 71) % skyH), 1.3, 1.3);
      }

      ctx.fillStyle = "#f6eccb";
      ctx.beginPath();
      ctx.arc(sceneW * 0.82, 70 + skyTop * 0.6, 26, 0, Math.PI * 2);
      ctx.fill();

      drawHill(235, 26, 120, "#24365c");
      drawHill(275, 16, 80, "#3a5080");
      drawTree(sceneW * 0.1, 1.15);
      drawTree(sceneW * 0.2, 0.8);
      drawTree(sceneW * 0.72, 0.9);
      drawTree(sceneW * 0.9, 1.25);
      drawCabin(sceneW * 0.46);

      ctx.fillStyle = "#e8f0fa";
      ctx.beginPath();
      ctx.moveTo(0, SCENE_H);
      for (let i = 0; i < depth.length; i++) ctx.lineTo(i, groundY(i) - depth[i]);
      ctx.lineTo(sceneW, SCENE_H);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      for (const f of flakes) {
        ctx.moveTo(f.x + f.r, f.y);
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      }
      ctx.fill();
    };

    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (!pausedRef.current) step(reducedMotion.matches ? 0 : dt);
      draw();
      rafId = requestAnimationFrame(tick);
    };

    shovelRef.current = () => {
      depth.fill(BASE_DEPTH);
    };

    const ro = new ResizeObserver(() => {
      resize();
      step(0);
      draw();
    });
    ro.observe(canvas);
    resize();
    step(0);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="夜空下雪花飘落，在小木屋与松树前越积越厚"
        className="block h-full w-full"
      />
      {mode === "stage" && (
        <div className="absolute left-4 top-56 z-10 flex gap-2 sm:bottom-5 sm:left-5 sm:top-auto">
          <button
            type="button"
            onClick={() => shovelRef.current()}
            className={buttonClass}
            title="把积雪铲回初始厚度"
          >
            <Shovel className="h-3.5 w-3.5" />
            <span>铲雪</span>
          </button>
          <button
            type="button"
            aria-pressed={musicOn}
            onClick={toggleMusic}
            className={buttonClass}
            title="开关原创冬夜配乐（含风声与铃声）"
          >
            {musicOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span>{musicOn ? "音乐开" : "音乐关"}</span>
          </button>
        </div>
      )}
    </div>
  );
}

export const letItSnowPapercutEffect: EffectDefinition = {
  id: "let-it-snow-papercut",
  title: "剪纸冬夜",
  subtitle: "Let It Snow · Papercut",
  category: "canvas",
  categoryLabel: "Canvas 2D",
  tech: ["Canvas 2D", "Flat Papercut", "Snow Heightmap", "Web Audio"],
  tags: ["雪景", "飘雪", "积雪", "剪纸", "扁平", "音乐"],
  description:
    "以纯色剪影叠出的极简冬夜：雪花随风飘过小木屋与松林，逐片落地堆成起伏的雪坡，积得太厚时一键铲雪重来；可开启实时合成的原创冬夜配乐。",
  interactionHint: "调节雪量与风向，看积雪慢慢变厚；左侧可铲雪、开音乐",
  accent: "#ffcf70",
  params: [
    { key: "snowfall", label: "雪量", min: 20, max: 600, step: 10, defaultValue: 220 },
    { key: "wind", label: "风向风力", min: -30, max: 30, step: 1, defaultValue: 5 },
  ],
  Component: PapercutSnowCanvas,
};
