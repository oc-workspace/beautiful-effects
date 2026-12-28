import { useEffect, useRef } from "react";
import type { EffectDefinition, EffectRenderProps } from "../types";

interface StarNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hue: number;
}

interface PulseWave {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

function MagneticConstellationCanvas({ mode, paused, params }: EffectRenderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: -9999, y: -9999, active: false });
  const pulsesRef = useRef<PulseWave[]>([]);
  const paramsRef = useRef(params);
  const pausedRef = useRef(paused);

  paramsRef.current = params;
  pausedRef.current = paused;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 1;
    let height = 1;
    let nodes: StarNode[] = [];

    const desiredCount = () => {
      const base = Math.round(paramsRef.current.density ?? 72);
      return mode === "card" ? Math.max(28, Math.round(base * 0.55)) : base;
    };

    const seedNodes = (count: number) => {
      const list: StarNode[] = [];
      for (let i = 0; i < count; i++) {
        list.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.75,
          vy: (Math.random() - 0.5) * 0.75,
          radius: 1.2 + Math.random() * 2.0,
          hue: 190 + Math.random() * 95,
        });
      }
      return list;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (nodes.length === 0) {
        nodes = seedNodes(desiredCount());
      } else {
        for (const n of nodes) {
          n.x = Math.min(width, Math.max(0, n.x));
          n.y = Math.min(height, Math.max(0, n.y));
        }
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let rafId = 0;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const tick = () => {
      const targetCount = desiredCount();
      if (nodes.length < targetCount) {
        nodes = nodes.concat(seedNodes(targetCount - nodes.length));
      } else if (nodes.length > targetCount) {
        nodes.length = targetCount;
      }

      const linkDist = paramsRef.current.linkDistance ?? 125;
      const speed = paramsRef.current.speed ?? 0.9;
      const pointer = pointerRef.current;

      ctx.fillStyle = "#060813";
      ctx.fillRect(0, 0, width, height);

      // Subtle nebula backdrop glow
      const bgGlow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        10,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.7,
      );
      bgGlow.addColorStop(0, "rgba(56, 189, 248, 0.08)");
      bgGlow.addColorStop(0.55, "rgba(129, 140, 248, 0.04)");
      bgGlow.addColorStop(1, "rgba(6, 8, 19, 0)");
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, width, height);

      if (!pausedRef.current && !reducedMotion) {
        for (const n of nodes) {
          if (pointer.active) {
            const dx = pointer.x - n.x;
            const dy = pointer.y - n.y;
            const dist = Math.hypot(dx, dy);
            const influence = mode === "stage" ? 190 : 125;
            if (dist > 4 && dist < influence) {
              const pull = (1 - dist / influence) * 0.045;
              n.vx += (dx / dist) * pull - (dy / dist) * pull * 0.35;
              n.vy += (dy / dist) * pull + (dx / dist) * pull * 0.35;
            }
          }

          n.vx *= 0.988;
          n.vy *= 0.988;

          const minSpeed = 0.14;
          const mag = Math.hypot(n.vx, n.vy);
          if (mag < minSpeed) {
            const angle = Math.random() * Math.PI * 2;
            n.vx += Math.cos(angle) * 0.04;
            n.vy += Math.sin(angle) * 0.04;
          } else if (mag > 2.6) {
            n.vx = (n.vx / mag) * 2.6;
            n.vy = (n.vy / mag) * 2.6;
          }

          n.x += n.vx * speed;
          n.y += n.vy * speed;

          if (n.x < 0) {
            n.x = 0;
            n.vx *= -1;
          } else if (n.x > width) {
            n.x = width;
            n.vx *= -1;
          }
          if (n.y < 0) {
            n.y = 0;
            n.vy *= -1;
          } else if (n.y > height) {
            n.y = height;
            n.vy *= -1;
          }
        }
      }

      // Update and draw shockwave pulses
      const pulses = pulsesRef.current;
      for (let i = pulses.length - 1; i >= 0; i--) {
        const pulse = pulses[i];
        if (!pausedRef.current) {
          pulse.radius += 5.2;
          pulse.alpha *= 0.94;
        }
        ctx.beginPath();
        ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(56, 189, 248, ${pulse.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        if (pulse.alpha < 0.02) {
          pulses.splice(i, 1);
        }
      }

      // Draw connecting filaments
      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < linkDist) {
            const alpha = (1 - dist / linkDist) * 0.45;
            ctx.strokeStyle = `hsla(${(a.hue + b.hue) * 0.5}, 92%, 70%, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Draw luminous stars
      for (const n of nodes) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${n.hue}, 95%, 68%, 0.16)`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${n.hue}, 95%, 82%, 0.95)`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [mode]);

  const triggerShockwave = (x: number, y: number) => {
    pulsesRef.current.push({ x, y, radius: 6, alpha: 0.85 });
  };

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full block cursor-pointer"
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current = {
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          active: true,
        };
      }}
      onPointerLeave={() => {
        pointerRef.current.active = false;
      }}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        triggerShockwave(e.clientX - rect.left, e.clientY - rect.top);
      }}
    />
  );
}

export const magneticConstellationEffect: EffectDefinition = {
  id: "magnetic-constellation",
  title: "磁力星图",
  subtitle: "Magnetic Constellation",
  category: "canvas",
  categoryLabel: "Canvas 2D",
  tech: ["Canvas 2D", "Spring Physics", "Shockwave"],
  tags: ["粒子", "星图", "连线", "交互"],
  description:
    "在深空画布上实时模拟带旋涡吸引力的粒子星网，节点按距离动态编织霓虹连线，点击画布可激发扩散脉冲波纹。",
  interactionHint: "悬停产生旋涡引力，点击释放星环脉冲",
  accent: "#38bdf8",
  params: [
    { key: "density", label: "粒子数量", min: 35, max: 130, step: 5, defaultValue: 72 },
    { key: "linkDistance", label: "连线半径", min: 70, max: 185, step: 5, defaultValue: 125, unit: "px" },
    { key: "speed", label: "漂移速度", min: 0.2, max: 2.2, step: 0.1, defaultValue: 0.9, unit: "x" },
  ],
  Component: MagneticConstellationCanvas,
};
