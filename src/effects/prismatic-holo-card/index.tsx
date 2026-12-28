import { useEffect, useRef, useState } from "react";
import type { EffectDefinition, EffectRenderProps } from "../types";

function PrismaticHoloCardCanvas({ mode, paused, params }: EffectRenderProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hoveringRef = useRef(false);
  const [pose, setPose] = useState({ px: 0.5, py: 0.5 });

  const maxTilt = params.tilt ?? 18;
  const foilIntensity = params.foilIntensity ?? 0.75;
  const glareStrength = params.glare ?? 0.65;

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (paused || reducedMotion) return;

    let rafId = 0;
    const start = performance.now();

    const orbit = (now: number) => {
      if (!hoveringRef.current) {
        const t = (now - start) / 1000;
        setPose({
          px: 0.5 + Math.sin(t * 0.95) * 0.28,
          py: 0.5 + Math.sin(t * 1.45) * 0.22,
        });
      }
      rafId = requestAnimationFrame(orbit);
    };

    rafId = requestAnimationFrame(orbit);
    return () => cancelAnimationFrame(rafId);
  }, [paused]);

  const rotateY = (pose.px - 0.5) * maxTilt * 2;
  const rotateX = (0.5 - pose.py) * maxTilt * 2;
  const angle = Math.round(115 + (pose.px - 0.5) * 140 + (pose.py - 0.5) * 80);

  const isStage = mode === "stage";

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full items-center justify-center overflow-hidden select-none"
      style={{
        background:
          "radial-gradient(circle at 50% 45%, rgba(168, 85, 247, 0.18), rgba(15, 23, 42, 0.92) 60%, #05060b 100%)",
        perspective: "1100px",
      }}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        hoveringRef.current = true;
        setPose({
          px: Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(rect.width, 1))),
          py: Math.min(1, Math.max(0, (e.clientY - rect.top) / Math.max(rect.height, 1))),
        });
      }}
      onPointerLeave={() => {
        hoveringRef.current = false;
      }}
    >
      <div
        className={`relative rounded-2xl border border-white/20 shadow-[0_24px_60px_rgba(0,0,0,0.65)] transition-transform duration-100 ease-out ${
          isStage ? "h-[390px] w-[280px] sm:h-[430px] sm:w-[310px]" : "h-[168px] w-[124px]"
        }`}
        style={{
          transform: `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`,
          transformStyle: "preserve-3d",
          background:
            "linear-gradient(145deg, rgba(17, 24, 39, 0.96) 0%, rgba(15, 23, 42, 0.98) 48%, rgba(30, 27, 75, 0.96) 100%)",
        }}
      >
        {/* Holographic prismatic foil */}
        <div
          className="pointer-events-none absolute inset-0 rounded-2xl mix-blend-color-dodge"
          style={{
            opacity: foilIntensity,
            backgroundImage: `
              repeating-linear-gradient(
                ${angle}deg,
                rgba(255, 119, 233, 0.55) 0%,
                rgba(99, 102, 241, 0.55) 16%,
                rgba(56, 189, 248, 0.65) 32%,
                rgba(52, 211, 153, 0.55) 48%,
                rgba(250, 204, 21, 0.55) 64%,
                rgba(255, 119, 233, 0.55) 80%
              )
            `,
            backgroundSize: "240% 240%",
            backgroundPosition: `${(pose.px * 100).toFixed(1)}% ${(pose.py * 100).toFixed(1)}%`,
          }}
        />

        {/* Micro-grid metallic sheen */}
        <div
          className="pointer-events-none absolute inset-0 rounded-2xl opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.45) 0.7px, transparent 0.7px)",
            backgroundSize: isStage ? "10px 10px" : "8px 8px",
          }}
        />

        {/* Specular pointer spotlight glare */}
        <div
          className="pointer-events-none absolute inset-0 rounded-2xl"
          style={{
            opacity: glareStrength,
            background: `radial-gradient(circle at ${(pose.px * 100).toFixed(1)}% ${(pose.py * 100).toFixed(1)}%, rgba(255,255,255,0.72), rgba(255,255,255,0.14) 24%, transparent 62%)`,
            mixBlendMode: "overlay",
          }}
        />

        {/* 3D parallax card content */}
        <div
          className={`relative flex h-full flex-col justify-between ${
            isStage ? "p-6" : "p-3"
          }`}
          style={{ transform: "translateZ(26px)" }}
        >
          <div className="flex items-center justify-between">
            <span
              className={`rounded-full border border-cyan-300/40 bg-cyan-400/15 font-mono uppercase tracking-widest text-cyan-200 ${
                isStage ? "px-3 py-1 text-[11px]" : "px-1.5 py-0.5 text-[7px]"
              }`}
            >
              PRISM · 01
            </span>
            <span className={`font-mono text-white/70 ${isStage ? "text-xs" : "text-[8px]"}`}>
              HOLO
            </span>
          </div>

          <div className="my-auto flex flex-col items-center text-center">
            <div
              className={`rounded-full border border-white/30 bg-gradient-to-tr from-cyan-400 via-fuchsia-400 to-amber-300 shadow-[0_0_32px_rgba(192,132,252,0.55)] ${
                isStage ? "h-24 w-24" : "h-10 w-10"
              }`}
            />
            <div
              className={`mt-3 font-semibold tracking-wide text-white drop-shadow ${
                isStage ? "text-xl" : "text-[10px]"
              }`}
            >
              CHROMATIC
            </div>
            {isStage && (
              <p className="mt-1 text-xs tracking-wider text-slate-300/85">
                SPECULAR FOIL · 3D TILT
              </p>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-white/15 pt-2 font-mono text-white/65">
            <span className={isStage ? "text-[11px]" : "text-[7px]"}>CSS 3D</span>
            <span className={isStage ? "text-[11px]" : "text-[7px]"}>60 FPS</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export const prismaticHoloCardEffect: EffectDefinition = {
  id: "prismatic-holo-card",
  title: "棱镜全息卡",
  subtitle: "Prismatic Holo Card",
  category: "css",
  categoryLabel: "CSS 3D",
  tech: ["CSS 3D", "Blend Mode", "Specular Glare"],
  tags: ["卡片", "全息", "3D", "微交互"],
  description:
    "利用纯 CSS 3D 透视变换、color-dodge 虹彩箔片层与动态镜面高光追踪，打造典藏级全息卡面手感；闲置时自动优雅巡航折射。",
  interactionHint: "移动指针倾斜卡面并观察虹彩高光折射",
  accent: "#c084fc",
  params: [
    { key: "tilt", label: "最大倾角", min: 6, max: 28, step: 1, defaultValue: 18, unit: "°" },
    { key: "foilIntensity", label: "镭射强度", min: 0.2, max: 1.0, step: 0.05, defaultValue: 0.75 },
    { key: "glare", label: "高光反射", min: 0.1, max: 1.0, step: 0.05, defaultValue: 0.65 },
  ],
  Component: PrismaticHoloCardCanvas,
};
