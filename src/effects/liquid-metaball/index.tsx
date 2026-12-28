import { useEffect, useId, useRef, useState } from "react";
import type { EffectDefinition, EffectRenderProps } from "../types";

interface OrbState {
  cx: number;
  cy: number;
  r: number;
  fill: string;
}

const ORB_COLORS = [
  "#38bdf8",
  "#818cf8",
  "#c084fc",
  "#f472b6",
  "#2dd4bf",
  "#60a5fa",
  "#a78bfa",
  "#fb7185",
  "#34d399",
  "#f59e0b",
];

function LiquidMetaballCanvas({ mode, paused, params }: EffectRenderProps) {
  const filterId = `goo-${useId().replace(/:/g, "")}`;
  const pointerRef = useRef({ x: 200, y: 125, tx: 200, ty: 125, active: false });
  const [orbs, setOrbs] = useState<OrbState[]>([]);

  const viscosity = params.viscosity ?? 16;
  const speed = params.speed ?? 1.0;
  const orbCount = Math.round(params.orbs ?? 7);

  const viewW = 400;
  const viewH = mode === "stage" ? 300 : 250;

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let elapsed = 0;
    let lastTs = performance.now();

    const update = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      if (!paused && !reducedMotion) {
        elapsed += dt * speed;
      }

      const ptr = pointerRef.current;
      ptr.x += (ptr.tx - ptr.x) * 0.12;
      ptr.y += (ptr.ty - ptr.y) * 0.12;

      const list: OrbState[] = [];
      for (let i = 0; i < orbCount; i++) {
        const angleA = elapsed * (0.65 + i * 0.11) + i * 1.15;
        const angleB = elapsed * (0.48 + i * 0.09) + i * 2.05;
        const rx = viewW * (0.24 + (i % 3) * 0.07);
        const ry = viewH * (0.22 + ((i + 1) % 3) * 0.07);
        list.push({
          cx: viewW * 0.5 + Math.cos(angleA) * rx,
          cy: viewH * 0.5 + Math.sin(angleB) * ry,
          r: 22 + (i % 4) * 7,
          fill: ORB_COLORS[i % ORB_COLORS.length],
        });
      }

      // Interactive mercury droplet controlled by pointer
      list.push({
        cx: ptr.active ? ptr.x : viewW * 0.5 + Math.sin(elapsed * 1.1) * 44,
        cy: ptr.active ? ptr.y : viewH * 0.5 + Math.cos(elapsed * 0.85) * 32,
        r: ptr.active ? 32 : 26,
        fill: "#67e8f9",
      });

      setOrbs(list);
      rafId = requestAnimationFrame(update);
    };

    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, [paused, speed, orbCount, viewH]);

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{
        background:
          "radial-gradient(circle at 50% 50%, rgba(14, 165, 233, 0.14), rgba(6, 8, 17, 0.98) 72%)",
      }}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current.tx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * viewW;
        pointerRef.current.ty = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * viewH;
        pointerRef.current.active = true;
      }}
      onPointerLeave={() => {
        pointerRef.current.active = false;
      }}
    >
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full block"
      >
        <defs>
          <filter id={filterId} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur in="SourceGraphic" stdDeviation={viscosity} result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -9"
              result="goo"
            />
            <feBlend in="SourceGraphic" in2="goo" />
          </filter>
        </defs>

        <g filter={`url(#${filterId})`}>
          {orbs.map((orb, idx) => (
            <circle key={idx} cx={orb.cx} cy={orb.cy} r={orb.r} fill={orb.fill} />
          ))}
        </g>
      </svg>
    </div>
  );
}

export const liquidMetaballEffect: EffectDefinition = {
  id: "liquid-metaball",
  title: "液态融球",
  subtitle: "Liquid Metaball Glow",
  category: "svg",
  categoryLabel: "SVG / 物理",
  tech: ["SVG Filter", "Gooey Matrix", "Lissajous"],
  tags: ["流体", "融球", "霓虹", "有机动效"],
  description:
    "通过 SVG 高斯模糊与 Alpha 通道矩阵阈值实现粘稠的液态融合张力，多颗发光液滴在李萨如轨道上自然聚散并与指针水滴交融。",
  interactionHint: "拖动指针引导中心水滴与其它液滴融合",
  accent: "#f472b6",
  params: [
    { key: "viscosity", label: "液态张力", min: 8, max: 24, step: 1, defaultValue: 16 },
    { key: "speed", label: "运动速度", min: 0.2, max: 2.5, step: 0.1, defaultValue: 1.0, unit: "x" },
    { key: "orbs", label: "液滴数量", min: 4, max: 10, step: 1, defaultValue: 7, unit: "颗" },
  ],
  Component: LiquidMetaballCanvas,
};
