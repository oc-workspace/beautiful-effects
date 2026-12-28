import {
  Flame,
  RotateCcw,
  Snowflake,
  Sparkles,
  Sun,
  TreePine,
  Volume2,
  VolumeX,
  Wind,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { EffectDefinition, EffectRenderProps } from "../types";
import { WinterSoundEngine } from "./sound";

interface Star {
  nx: number;
  ny: number;
  r: number;
  phase: number;
  speed: number;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  layer: 0 | 1 | 2;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  rot: number;
  rotSpeed: number;
  alpha: number;
  crystal: boolean;
  vx: number;
  vy: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  rotSpeed: number;
  life: number;
  crystal: boolean;
  color: string;
}

interface SmokePuff {
  x: number;
  y: number;
  r: number;
  life: number;
}

interface PineTree {
  nx: number;
  layer: 0 | 1;
  scale: number;
  phase: number;
  lights: Array<{ rx: number; ry: number; color: string; phase: number }>;
}

interface Snowman {
  id: number;
  nx: number; // normalized X [0.08..0.92] so resize preserves placement
  stage: 1 | 2 | 3; // 1=base, 2=torso, 3=complete
  scale: number;
  scarfColor: string;
  hatStyle: "tophat" | "beanie";
  hatColor: string;
  bounce: number; // 0..1 spring animation
}

interface SceneSwitches {
  cabinLit: boolean;
  auroraOn: boolean;
  treeLightsOn: boolean;
  frostEnabled: boolean;
  buildMode: "flurry" | "snowman";
}

const SCARF_COLORS = ["#e11d48", "#0ea5e9", "#f59e0b", "#10b981", "#8b5cf6"];
const LIGHT_COLORS = ["#fde047", "#fb7185", "#38bdf8", "#4ade80", "#fb923c"];
const MAX_SNOWMEN = 5;
const BANK_STEP = 4;

function LetItSnowCanvas({ mode, paused, params }: EffectRenderProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [cabinLit, setCabinLit] = useState(true);
  const [auroraOn, setAuroraOn] = useState(true);
  const [treeLightsOn, setTreeLightsOn] = useState(true);
  const [frostEnabled, setFrostEnabled] = useState(true);
  const [buildMode, setBuildMode] = useState<"flurry" | "snowman">("flurry");
  const [soundOn, setSoundOn] = useState(false);
  const [snowmanCount, setSnowmanCount] = useState(1);

  const paramsRef = useRef(params);
  const pausedRef = useRef(paused);
  const switchesRef = useRef<SceneSwitches>({
    cabinLit: true,
    auroraOn: true,
    treeLightsOn: true,
    frostEnabled: true,
    buildMode: "flurry",
  });

  paramsRef.current = params;
  pausedRef.current = paused;
  switchesRef.current = {
    cabinLit,
    auroraOn,
    treeLightsOn,
    frostEnabled,
    buildMode,
  };

  // Actions exposed from canvas engine to React toolbar
  const actionsRef = useRef<{
    triggerDefrost: () => void;
    triggerGust: () => void;
    triggerMeltSnow: () => void;
    addQuickSnowman: () => void;
  }>({
    triggerDefrost: () => {},
    triggerGust: () => {},
    triggerMeltSnow: () => {},
    addQuickSnowman: () => {},
  });

  const soundRef = useRef<WinterSoundEngine | null>(null);

  useEffect(() => {
    soundRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    if (!soundRef.current) {
      soundRef.current = new WinterSoundEngine();
    }
    return () => {
      soundRef.current?.dispose();
      soundRef.current = null;
    };
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const frostCanvas = document.createElement("canvas");
    const frostCtx = frostCanvas.getContext("2d");

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 1;
    let height = 1;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let time = 0;
    let lastTs = performance.now();
    let rafId = 0;

    let gustImpulse = 0;
    let frostLevel = 0;
    let defrosting = false;
    let meltingBank = false;
    let roofSnow = 0.25; // 0..1 extra thickness on cabin roof
    let nextSnowmanId = 2;

    // 1D heightmap for dynamic snow accumulation along foreground snowbank
    let snowBank = new Float32Array(2);
    let snowBankScratch = new Float32Array(2);

    const pointer = {
      x: -9999,
      y: -9999,
      px: -9999,
      py: -9999,
      vx: 0,
      vy: 0,
      active: false,
    };

    const stars: Star[] = Array.from({ length: mode === "card" ? 40 : 95 }, () => ({
      nx: Math.random(),
      ny: Math.random() * 0.56,
      r: 0.6 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      speed: 0.8 + Math.random() * 1.9,
    }));

    const treeSlots =
      mode === "card"
        ? [0.08, 0.17, 0.34, 0.54, 0.86, 0.94]
        : [0.05, 0.11, 0.17, 0.25, 0.34, 0.45, 0.54, 0.61, 0.85, 0.91, 0.96];

    const trees: PineTree[] = treeSlots.map((slot, i) => {
      const layer: 0 | 1 = i % 3 === 0 ? 0 : 1;
      const scale = layer === 0 ? 0.58 + (i % 3) * 0.1 : 0.82 + (i % 2) * 0.26;
      const lights =
        layer === 1
          ? Array.from({ length: 6 }, (_, li) => {
              const row = li / 5;
              const spread = (1 - row * 0.65) * 0.62;
              return {
                rx: (li % 2 === 0 ? -1 : 1) * spread * (0.45 + (li % 3) * 0.22),
                ry: 0.18 + row * 0.66,
                color: LIGHT_COLORS[(i + li) % LIGHT_COLORS.length],
                phase: i * 1.1 + li * 0.9,
              };
            })
          : [];
      return {
        nx: slot,
        layer,
        scale,
        phase: i * 1.37,
        lights,
      };
    });

    let snowmen: Snowman[] = [
      {
        id: 1,
        nx: 0.24,
        stage: 3,
        scale: mode === "card" ? 0.82 : 1.0,
        scarfColor: "#e11d48",
        hatStyle: "tophat",
        hatColor: "#1e293b",
        bounce: 0,
      },
    ];

    let flakes: Flake[] = [];
    const bursts: BurstParticle[] = [];
    const smokes: SmokePuff[] = [];

    const hillYFar = (x: number) => {
      const nx = x / Math.max(width, 1);
      return (
        height * 0.72 -
        Math.sin(nx * Math.PI * 1.6 + 0.4) * (height * 0.065) -
        Math.cos(nx * Math.PI * 3.1) * (height * 0.022)
      );
    };

    const hillYMid = (x: number) => {
      const nx = x / Math.max(width, 1);
      return (
        height * 0.8 -
        Math.sin(nx * Math.PI * 1.35 + 2.1) * (height * 0.055) -
        Math.sin(nx * Math.PI * 2.8) * (height * 0.016)
      );
    };

    const hillYNearBase = (x: number) => {
      const nx = x / Math.max(width, 1);
      return height * 0.89 + Math.sin(nx * Math.PI * 1.7 - 0.5) * (height * 0.026);
    };

    const getBankOffset = (x: number) => {
      if (snowBank.length === 0) return 0;
      const idx = Math.max(0, Math.min(snowBank.length - 1, Math.round(x / BANK_STEP)));
      return snowBank[idx];
    };

    const hillYNear = (x: number) => hillYNearBase(x) - getBankOffset(x);

    const getCabinRect = () => {
      const unit = Math.max(0.72, Math.min(1.38, Math.min(width, height) / 420));
      const x = width * 0.74;
      const y = hillYMid(x) - 3 * unit;
      const w = 52 * unit;
      const h = 30 * unit;
      return { x, y, w, h, unit };
    };

    const desiredFlakeCount = () => {
      const raw = Math.round(paramsRef.current.snowDensity ?? 150);
      const motionScale = prefersReducedMotion ? 0.55 : 1;
      const modeScale = mode === "card" ? 0.48 : 1;
      return Math.max(24, Math.round(raw * modeScale * motionScale));
    };

    const createFlake = (randomY = false): Flake => {
      const roll = Math.random();
      const layer: 0 | 1 | 2 = roll < 0.45 ? 0 : roll < 0.82 ? 1 : 2;
      const r =
        layer === 0
          ? 0.9 + Math.random() * 1.1
          : layer === 1
            ? 1.8 + Math.random() * 1.7
            : 3.1 + Math.random() * 2.5;
      return {
        x: Math.random() * (width + 80) - 40,
        y: randomY ? Math.random() * height : -14 - Math.random() * 32,
        r,
        layer,
        speedY: (layer === 0 ? 20 : layer === 1 ? 36 : 54) + Math.random() * 22,
        swayAmp: 10 + Math.random() * 20,
        swayFreq: 0.65 + Math.random() * 1.15,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 1.25,
        alpha:
          layer === 0
            ? 0.42 + Math.random() * 0.25
            : layer === 1
              ? 0.68 + Math.random() * 0.24
              : 0.86 + Math.random() * 0.14,
        crystal: layer === 2 && Math.random() < 0.65,
        vx: 0,
        vy: 0,
      };
    };

    const syncFlakes = () => {
      const target = desiredFlakeCount();
      while (flakes.length < target) {
        flakes.push(createFlake(flakes.length < target * 0.85 && time < 0.2));
      }
      if (flakes.length > target) {
        flakes.length = target;
      }
    };

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const nextW = Math.max(200, Math.round(rect.width));
      const nextH = Math.max(160, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Preserve frost bitmap
      let prevFrost: HTMLCanvasElement | null = null;
      if (frostCanvas.width > 0 && frostCanvas.height > 0) {
        prevFrost = document.createElement("canvas");
        prevFrost.width = frostCanvas.width;
        prevFrost.height = frostCanvas.height;
        prevFrost.getContext("2d")?.drawImage(frostCanvas, 0, 0);
      }

      // Resample snowBank heightmap cleanly
      const nextCols = Math.ceil(nextW / BANK_STEP) + 2;
      const prevBank = snowBank;
      const nextBank = new Float32Array(nextCols);
      if (prevBank.length > 2) {
        for (let i = 0; i < nextCols; i++) {
          const srcIdx = Math.min(
            prevBank.length - 1,
            Math.round((i / Math.max(1, nextCols - 1)) * (prevBank.length - 1)),
          );
          nextBank[i] = prevBank[srcIdx];
        }
      }
      snowBank = nextBank;
      snowBankScratch = new Float32Array(nextCols);

      width = nextW;
      height = nextH;

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      frostCanvas.width = width;
      frostCanvas.height = height;
      if (prevFrost && frostCtx) {
        frostCtx.drawImage(prevFrost, 0, 0, width, height);
      }

      if (flakes.length === 0) {
        const initCount = desiredFlakeCount();
        for (let i = 0; i < initCount; i++) {
          flakes.push(createFlake(true));
        }
      }
    };

    const depositSnowAt = (x: number, amount: number) => {
      const maxPile = Math.min(height * 0.22, 130);
      const center = Math.round(x / BANK_STEP);
      const spread = 4;
      for (let offset = -spread; offset <= spread; offset++) {
        const idx = center + offset;
        if (idx < 0 || idx >= snowBank.length) continue;
        const weight = Math.exp(-(offset * offset) / 6.5);
        snowBank[idx] = Math.min(maxPile, snowBank[idx] + amount * weight);
      }
    };

    const brushSnowAt = (x: number, y: number) => {
      const groundY = hillYNear(x);
      if (y < groundY - 22 || y > groundY + 26) return;
      const center = Math.round(x / BANK_STEP);
      for (let offset = -4; offset <= 4; offset++) {
        const idx = center + offset;
        if (idx < 0 || idx >= snowBank.length) continue;
        const w = Math.exp(-(offset * offset) / 7);
        snowBank[idx] = Math.max(0, snowBank[idx] - 1.15 * w);
      }
    };

    const spawnBurst = (x: number, y: number, count = 18, color = "#ffffff") => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const speed = 38 + Math.random() * 100;
        bursts.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 24,
          r: 2 + Math.random() * 3.1,
          rot: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 4.2,
          life: 1,
          crystal: Math.random() < 0.58,
          color,
        });
      }
    };

    const addFrostSpore = () => {
      if (!frostCtx) return;
      const edgeBias = Math.random();
      let fx: number;
      let fy: number;
      if (edgeBias < 0.76) {
        const side = Math.floor(Math.random() * 4);
        const margin = 14 + Math.random() * Math.min(width, height) * (0.18 + frostLevel * 0.22);
        if (side === 0) {
          fx = Math.random() * width;
          fy = Math.random() * margin;
        } else if (side === 1) {
          fx = Math.random() * width;
          fy = height - Math.random() * margin;
        } else if (side === 2) {
          fx = Math.random() * margin;
          fy = Math.random() * height;
        } else {
          fx = width - Math.random() * margin;
          fy = Math.random() * height;
        }
      } else {
        fx = Math.random() * width;
        fy = Math.random() * height;
      }

      const radius = 16 + Math.random() * 38;
      const g = frostCtx.createRadialGradient(fx, fy, 0, fx, fy, radius);
      g.addColorStop(0, "rgba(214, 236, 255, 0.05)");
      g.addColorStop(0.6, "rgba(214, 236, 255, 0.022)");
      g.addColorStop(1, "rgba(214, 236, 255, 0)");
      frostCtx.fillStyle = g;
      frostCtx.beginPath();
      frostCtx.arc(fx, fy, radius, 0, Math.PI * 2);
      frostCtx.fill();
    };

    const wipeFrost = (x: number, y: number, px: number, py: number) => {
      if (!frostCtx) return;
      frostCtx.save();
      frostCtx.globalCompositeOperation = "destination-out";
      const steps = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / 9));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const ix = px + (x - px) * t;
        const iy = py + (y - py) * t;
        const r = 42;
        const g = frostCtx.createRadialGradient(ix, iy, 6, ix, iy, r);
        g.addColorStop(0, "rgba(0, 0, 0, 0.88)");
        g.addColorStop(0.65, "rgba(0, 0, 0, 0.42)");
        g.addColorStop(1, "rgba(0, 0, 0, 0)");
        frostCtx.fillStyle = g;
        frostCtx.beginPath();
        frostCtx.arc(ix, iy, r, 0, Math.PI * 2);
        frostCtx.fill();
      }
      frostCtx.restore();
    };

    const buildOrAdvanceSnowman = (clickX: number) => {
      const clampedNx = Math.max(0.08, Math.min(0.92, clickX / Math.max(1, width)));

      // Check if clicking near an existing snowman
      let nearest: Snowman | null = null;
      let nearestDist = Infinity;
      for (const sm of snowmen) {
        const sx = sm.nx * width;
        const dist = Math.abs(sx - clickX);
        if (dist < 46 && dist < nearestDist) {
          nearest = sm;
          nearestDist = dist;
        }
      }

      if (nearest) {
        const sx = nearest.nx * width;
        const sy = hillYNear(sx);
        if (nearest.stage < 3) {
          nearest.stage = (nearest.stage + 1) as 2 | 3;
          nearest.bounce = 1;
          if (nearest.stage === 3) {
            spawnBurst(sx, sy - 38 * nearest.scale, 22, "#fde68a");
            soundRef.current?.playSnowmanComplete();
          } else {
            spawnBurst(sx, sy - 24 * nearest.scale, 12, "#ffffff");
            soundRef.current?.playSnowCrunch();
          }
        } else {
          // Completed snowman hops joyfully
          nearest.bounce = 1;
          spawnBurst(sx, sy - 44 * nearest.scale, 10, "#e0f2fe");
          soundRef.current?.playChime(2, true);
        }
        return;
      }

      // Create a new snowman base (replace oldest if at max)
      if (snowmen.length >= MAX_SNOWMEN) {
        snowmen.shift();
      }
      const scarfColor = SCARF_COLORS[nextSnowmanId % SCARF_COLORS.length];
      const hatStyle: "tophat" | "beanie" = nextSnowmanId % 2 === 0 ? "beanie" : "tophat";
      const created: Snowman = {
        id: nextSnowmanId++,
        nx: clampedNx,
        stage: 1,
        scale: 0.86 + Math.random() * 0.28,
        scarfColor,
        hatStyle,
        hatColor: hatStyle === "beanie" ? scarfColor : "#1e293b",
        bounce: 1,
      };
      snowmen.push(created);
      setSnowmanCount(snowmen.length);
      const sx = created.nx * width;
      const sy = hillYNear(sx);
      depositSnowAt(sx, 4);
      spawnBurst(sx, sy - 10, 12, "#ffffff");
      soundRef.current?.playSnowCrunch();
    };

    // Wire toolbar button actions
    actionsRef.current = {
      triggerDefrost: () => {
        defrosting = true;
        soundRef.current?.playDefrost();
      },
      triggerGust: () => {
        const baseW = paramsRef.current.windSpeed ?? 0.8;
        const dir = baseW < 0 ? -1 : 1;
        gustImpulse = dir * 6.8;
        for (let i = 0; i < 22; i++) {
          bursts.push({
            x: dir > 0 ? Math.random() * width * 0.35 : width - Math.random() * width * 0.35,
            y: Math.random() * height * 0.78,
            vx: dir * (150 + Math.random() * 110),
            vy: 14 + Math.random() * 44,
            r: 2 + Math.random() * 2.8,
            rot: Math.random() * Math.PI,
            rotSpeed: (Math.random() - 0.5) * 5.2,
            life: 1.25,
            crystal: Math.random() < 0.5,
            color: "#ffffff",
          });
        }
        soundRef.current?.playChime(0, false);
      },
      triggerMeltSnow: () => {
        meltingBank = true;
        snowmen = snowmen.slice(0, 1);
        if (snowmen.length === 1) {
          snowmen[0].stage = 3;
          snowmen[0].bounce = 0.8;
        }
        setSnowmanCount(snowmen.length);
        soundRef.current?.playDefrost();
      },
      addQuickSnowman: () => {
        // Place a fresh completed snowman on an open spot
        let candidateNx = 0.14 + Math.random() * 0.72;
        for (let attempt = 0; attempt < 8; attempt++) {
          const tryNx = 0.12 + Math.random() * 0.76;
          if (snowmen.every((sm) => Math.abs(sm.nx - tryNx) > 0.11)) {
            candidateNx = tryNx;
            break;
          }
        }
        if (snowmen.length >= MAX_SNOWMEN) {
          snowmen.shift();
        }
        const scarfColor = SCARF_COLORS[nextSnowmanId % SCARF_COLORS.length];
        const hatStyle: "tophat" | "beanie" = nextSnowmanId % 2 === 0 ? "beanie" : "tophat";
        const sm: Snowman = {
          id: nextSnowmanId++,
          nx: candidateNx,
          stage: 3,
          scale: 0.86 + Math.random() * 0.28,
          scarfColor,
          hatStyle,
          hatColor: hatStyle === "beanie" ? scarfColor : "#1e293b",
          bounce: 1,
        };
        snowmen.push(sm);
        setSnowmanCount(snowmen.length);
        const sx = sm.nx * width;
        const sy = hillYNear(sx);
        spawnBurst(sx, sy - 36 * sm.scale, 20, "#fde68a");
        soundRef.current?.playSnowmanComplete();
      },
    };

    const drawCrystal = (
      x: number,
      y: number,
      radius: number,
      rot: number,
      alpha: number,
      color: string,
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(0.85, radius * 0.22);
      ctx.lineCap = "round";

      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -radius);
        ctx.moveTo(0, -radius * 0.58);
        ctx.lineTo(-radius * 0.28, -radius * 0.8);
        ctx.moveTo(0, -radius * 0.58);
        ctx.lineTo(radius * 0.28, -radius * 0.8);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawPine = (tree: PineTree, windVal: number, lightsEnabled: boolean) => {
      const unit = Math.max(0.75, Math.min(1.45, Math.min(width, height) / 380));
      const x = tree.nx * width;
      const y = (tree.layer === 0 ? hillYFar(x) : hillYMid(x)) + 4 * unit;
      const s = tree.scale * unit;
      const sway =
        Math.sin(time * 1.45 + tree.phase) * (1.2 + Math.abs(windVal) * 0.55) * s +
        windVal * 0.8 * s;
      const h = 44 * s;
      const w = 19 * s;

      ctx.save();
      ctx.fillStyle = "#111827";
      ctx.fillRect(x - 1.6 * s, y - 5 * s, 3.2 * s, 7 * s);

      const tiers = 3;
      for (let t = 0; t < tiers; t++) {
        const frac = t / tiers;
        const ty = y - 4 * s - frac * h * 0.62;
        const topY = ty - h * (0.48 - frac * 0.08);
        const halfW = w * (1 - frac * 0.28);
        const tipSway = sway * ((t + 1) / tiers);

        ctx.beginPath();
        ctx.moveTo(x + tipSway, topY);
        ctx.lineTo(x - halfW + tipSway * 0.35, ty);
        ctx.lineTo(x + halfW + tipSway * 0.35, ty);
        ctx.closePath();
        ctx.fillStyle = tree.layer === 0 ? "#0d2136" : "#14314a";
        ctx.fill();

        // Snow cap
        ctx.beginPath();
        ctx.moveTo(x + tipSway, topY);
        ctx.lineTo(x - halfW * 0.52 + tipSway * 0.7, topY + (ty - topY) * 0.42);
        ctx.quadraticCurveTo(
          x + tipSway * 0.75,
          topY + (ty - topY) * 0.32,
          x + halfW * 0.52 + tipSway * 0.7,
          topY + (ty - topY) * 0.42,
        );
        ctx.closePath();
        ctx.fillStyle = "#d9ecfb";
        ctx.fill();
      }

      // Twinkling warm fairy lights on midground pines
      if (lightsEnabled && tree.lights.length > 0) {
        for (const bulb of tree.lights) {
          const bx = x + bulb.rx * w + sway * (1 - bulb.ry) * 0.7;
          const by = y - 6 * s - (1 - bulb.ry) * h * 0.88;
          const twinkle = 0.5 + 0.5 * Math.sin(time * 3.1 + bulb.phase);

          ctx.fillStyle = bulb.color;
          ctx.globalAlpha = 0.24 * twinkle;
          ctx.beginPath();
          ctx.arc(bx, by, 4.6 * s, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = 0.7 + 0.3 * twinkle;
          ctx.beginPath();
          ctx.arc(bx, by, 1.55 * s, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      ctx.restore();
    };

    const drawCabin = (lit: boolean) => {
      const { x, y, w, h, unit } = getCabinRect();
      const left = x - w / 2;
      const top = y - h;

      ctx.save();

      // Warm window spill on snow
      if (lit) {
        const glow = ctx.createRadialGradient(x, y + 4 * unit, 4, x, y + 4 * unit, 58 * unit);
        glow.addColorStop(0, "rgba(255, 198, 92, 0.38)");
        glow.addColorStop(1, "rgba(255, 198, 92, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.ellipse(x, y + 6 * unit, 58 * unit, 19 * unit, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Chimney
      ctx.fillStyle = "#16151c";
      ctx.fillRect(x + w * 0.16, top - 17 * unit, 8 * unit, 16 * unit);

      // Walls
      ctx.fillStyle = "#262126";
      ctx.fillRect(left, top, w, h);

      // Roof overhang
      ctx.beginPath();
      ctx.moveTo(left - 7 * unit, top + 2 * unit);
      ctx.lineTo(x, top - 18 * unit);
      ctx.lineTo(left + w + 7 * unit, top + 2 * unit);
      ctx.closePath();
      ctx.fillStyle = "#14141a";
      ctx.fill();

      // Dynamic thickening snow blanket on roof
      const snowThick = (3 + roofSnow * 6.5) * unit;
      ctx.beginPath();
      ctx.moveTo(left - 8 * unit, top + 1 * unit);
      ctx.lineTo(x, top - 18 * unit - snowThick * 0.65);
      ctx.lineTo(left + w + 8 * unit, top + 1 * unit);
      ctx.lineTo(left + w + 5 * unit, top + 4.5 * unit);
      ctx.lineTo(x, top - 12 * unit);
      ctx.lineTo(left - 5 * unit, top + 4.5 * unit);
      ctx.closePath();
      ctx.fillStyle = "#dfeffc";
      ctx.fill();

      // Door & warm porch lantern
      ctx.fillStyle = "#14141a";
      ctx.fillRect(x - 4.5 * unit, y - 14 * unit, 9 * unit, 14 * unit);
      if (lit) {
        const lx = x + 6.5 * unit;
        const ly = y - 12 * unit;
        ctx.fillStyle = "rgba(255, 206, 102, 0.32)";
        ctx.beginPath();
        ctx.arc(lx, ly, 6.5 * unit, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fde68a";
        ctx.beginPath();
        ctx.arc(lx, ly, 1.8 * unit, 0, Math.PI * 2);
        ctx.fill();
      }

      // Windows
      const winColor = lit ? "#ffcb6b" : "#162436";
      const winW = 10 * unit;
      const winH = 10 * unit;
      ctx.fillStyle = winColor;
      ctx.fillRect(left + 6.5 * unit, top + 8.5 * unit, winW, winH);
      ctx.fillRect(left + w - 6.5 * unit - winW, top + 8.5 * unit, winW, winH);

      // Crossbars
      ctx.strokeStyle = "#16151c";
      ctx.lineWidth = Math.max(1, unit);
      ctx.beginPath();
      ctx.moveTo(left + 6.5 * unit + winW / 2, top + 8.5 * unit);
      ctx.lineTo(left + 6.5 * unit + winW / 2, top + 8.5 * unit + winH);
      ctx.moveTo(left + 6.5 * unit, top + 8.5 * unit + winH / 2);
      ctx.lineTo(left + 6.5 * unit + winW, top + 8.5 * unit + winH / 2);

      const rx = left + w - 6.5 * unit - winW;
      ctx.moveTo(rx + winW / 2, top + 8.5 * unit);
      ctx.lineTo(rx + winW / 2, top + 8.5 * unit + winH);
      ctx.moveTo(rx, top + 8.5 * unit + winH / 2);
      ctx.lineTo(rx + winW, top + 8.5 * unit + winH / 2);
      ctx.stroke();

      ctx.restore();
    };

    const drawSnowman = (sm: Snowman) => {
      const unit = Math.max(0.75, Math.min(1.25, Math.min(width, height) / 460)) * sm.scale;
      const x = sm.nx * width;
      const groundY = hillYNear(x);
      const hop = Math.sin(sm.bounce * Math.PI) * 9 * unit;
      const squashX = 1 + Math.sin(sm.bounce * Math.PI * 2) * 0.06;
      const squashY = 1 - Math.sin(sm.bounce * Math.PI * 2) * 0.06;

      ctx.save();
      ctx.translate(x, groundY + 2 * unit - hop);
      ctx.scale(squashX, squashY);

      // Soft ground shadow
      ctx.fillStyle = "rgba(20, 44, 72, 0.22)";
      ctx.beginPath();
      ctx.ellipse(0, hop + 2 * unit, 16 * unit, 4.5 * unit, 0, 0, Math.PI * 2);
      ctx.fill();

      const r1 = 14.5 * unit; // base
      const r2 = 10.8 * unit; // torso
      const r3 = 7.8 * unit; // head
      const y1 = -r1 + 3 * unit;
      const y2 = y1 - r1 * 0.82 - r2 * 0.68;
      const y3 = y2 - r2 * 0.85 - r3 * 0.72;

      const drawBall = (cy: number, r: number) => {
        const g = ctx.createRadialGradient(-r * 0.3, cy - r * 0.3, r * 0.15, 0, cy, r);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.75, "#e8f3fc");
        g.addColorStop(1, "#bdd7ee");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, cy, r, 0, Math.PI * 2);
        ctx.fill();
      };

      // Stage 1: Base snowball
      drawBall(y1, r1);

      // Stage 2: Torso + twig arms + coal buttons
      if (sm.stage >= 2) {
        // Twig arms
        ctx.strokeStyle = "#4b382a";
        ctx.lineWidth = Math.max(1.3, 1.8 * unit);
        ctx.lineCap = "round";
        ctx.beginPath();
        // Left arm
        ctx.moveTo(-r2 * 0.85, y2 - 1 * unit);
        ctx.lineTo(-r2 * 1.95, y2 - 7 * unit);
        ctx.moveTo(-r2 * 1.55, y2 - 4.8 * unit);
        ctx.lineTo(-r2 * 1.85, y2 - 10 * unit);
        // Right arm
        ctx.moveTo(r2 * 0.85, y2 - 1 * unit);
        ctx.lineTo(r2 * 1.95, y2 - 8 * unit);
        ctx.moveTo(r2 * 1.55, y2 - 5.5 * unit);
        ctx.lineTo(r2 * 1.85, y2 - 10.5 * unit);
        ctx.stroke();

        drawBall(y2, r2);

        // Coal buttons
        ctx.fillStyle = "#1e293b";
        for (let b = -1; b <= 1; b++) {
          ctx.beginPath();
          ctx.arc(0, y2 + b * 4.2 * unit, 1.35 * unit, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Stage 3: Head + scarf + carrot nose + eyes + hat
      if (sm.stage >= 3) {
        drawBall(y3, r3);

        // Scarf
        ctx.fillStyle = sm.scarfColor;
        const neckY = y2 - r2 * 0.86;
        ctx.beginPath();
        ctx.roundRect(-r3 * 0.95, neckY - 2 * unit, r3 * 1.9, 4.2 * unit, 2 * unit);
        ctx.fill();
        // Hanging scarf tail
        ctx.beginPath();
        ctx.roundRect(r3 * 0.25, neckY + 1 * unit, 3.6 * unit, 9.5 * unit, 1.6 * unit);
        ctx.fill();

        // Eyes
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(-2.6 * unit, y3 - 1.6 * unit, 1.15 * unit, 0, Math.PI * 2);
        ctx.arc(2.6 * unit, y3 - 1.6 * unit, 1.15 * unit, 0, Math.PI * 2);
        ctx.fill();

        // Carrot nose
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.moveTo(0, y3 - 0.3 * unit);
        ctx.lineTo(7.2 * unit, y3 + 1.1 * unit);
        ctx.lineTo(0, y3 + 2.1 * unit);
        ctx.closePath();
        ctx.fill();

        // Smile dots
        ctx.fillStyle = "#334155";
        for (let m = -2; m <= 2; m++) {
          ctx.beginPath();
          ctx.arc(m * 1.45 * unit, y3 + 3.4 * unit - Math.abs(m) * 0.32 * unit, 0.7 * unit, 0, Math.PI * 2);
          ctx.fill();
        }

        // Hat
        if (sm.hatStyle === "tophat") {
          ctx.fillStyle = sm.hatColor;
          ctx.beginPath();
          ctx.roundRect(-r3 * 1.15, y3 - r3 * 0.92, r3 * 2.3, 2.6 * unit, 1.2 * unit);
          ctx.fill();
          ctx.beginPath();
          ctx.roundRect(-r3 * 0.72, y3 - r3 * 1.95, r3 * 1.44, r3 * 1.15, 1.5 * unit);
          ctx.fill();
          ctx.fillStyle = sm.scarfColor;
          ctx.fillRect(-r3 * 0.72, y3 - r3 * 1.12, r3 * 1.44, 2 * unit);
        } else {
          ctx.fillStyle = sm.hatColor;
          ctx.beginPath();
          ctx.arc(0, y3 - r3 * 0.65, r3 * 0.95, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#f8fafc";
          ctx.beginPath();
          ctx.roundRect(-r3 * 1.02, y3 - r3 * 0.85, r3 * 2.04, 3.1 * unit, 1.5 * unit);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(0, y3 - r3 * 1.72, 2.5 * unit, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Subtle prompt ring when snowman is partially built
        ctx.strokeStyle = "rgba(125, 211, 252, 0.55)";
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1.2;
        const targetY = sm.stage === 1 ? y2 : y3;
        const targetR = sm.stage === 1 ? r2 : r3;
        ctx.beginPath();
        ctx.arc(0, targetY, targetR * 0.92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();
    };

    const updateAndDrawFlakes = (layer: 0 | 1 | 2, dt: number, currentWind: number) => {
      const accumRate = paramsRef.current.accumulation ?? 1.0;

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        if (f.layer !== layer) continue;

        if (pointer.active) {
          const dx = f.x - pointer.x;
          const dy = f.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          const radius = 84;
          if (distSq < radius * radius && distSq > 1) {
            const dist = Math.sqrt(distSq);
            const force = (1 - dist / radius) * (layer === 2 ? 190 : 95);
            f.vx += ((dx / dist) * force * 0.55 + pointer.vx * 1.8) * dt;
            f.vy += ((dy / dist) * force * 0.45 + pointer.vy * 1.4) * dt;
          }
        }

        f.vx *= Math.pow(0.18, dt);
        f.vy *= Math.pow(0.18, dt);

        const windScale = layer === 0 ? 11 : layer === 1 ? 22 : 34;
        const sway = Math.cos(time * f.swayFreq + f.phase) * f.swayAmp;
        f.x += (currentWind * windScale + sway + f.vx) * dt;
        f.y += (f.speedY + f.vy) * dt;
        f.rot += (f.rotSpeed + currentWind * 0.25) * dt;

        if (f.x < -30) f.x = width + 25;
        if (f.x > width + 30) f.x = -25;

        const landingY = layer === 2 ? hillYNear(f.x) + 4 : height + 16;
        if (f.y > landingY) {
          if (layer === 2 && accumRate > 0 && !meltingBank) {
            depositSnowAt(f.x, 0.28 * accumRate);
          }
          f.y = -14;
          f.x = Math.random() * width;
          f.vx = 0;
          f.vy = 0;
        }

        if (f.crystal) {
          drawCrystal(f.x, f.y, f.r * 1.35, f.rot, f.alpha, "#ffffff");
        } else {
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.globalAlpha = f.alpha;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    };

    const step = (ts: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      const dt = pausedRef.current ? 0 : prefersReducedMotion ? rawDt * 0.55 : rawDt;
      time += dt;

      syncFlakes();

      const sw = switchesRef.current;
      const baseWind = paramsRef.current.windSpeed ?? 0.8;
      const accumRate = paramsRef.current.accumulation ?? 1.0;
      const frostRate = paramsRef.current.frostRate ?? 0.8;

      if (dt > 0) {
        gustImpulse *= Math.pow(0.26, dt);
      }
      const currentWind = baseWind + gustImpulse;
      soundRef.current?.updateWind(currentWind);

      // 1. Deep winter night sky
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, "#050c1a");
      sky.addColorStop(0.55, "#0e213c");
      sky.addColorStop(1, "#1c385a");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // 2. Toggleable northern lights curtains
      if (sw.auroraOn) {
        ctx.save();
        for (let a = 0; a < 2; a++) {
          const ay = height * (0.19 + a * 0.11);
          const ag = ctx.createLinearGradient(0, ay - 46, 0, ay + 64);
          ag.addColorStop(0, "rgba(0, 0, 0, 0)");
          ag.addColorStop(
            0.48,
            a === 0 ? "rgba(52, 211, 153, 0.16)" : "rgba(129, 140, 248, 0.13)",
          );
          ag.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = ag;
          ctx.beginPath();
          ctx.moveTo(0, ay);
          for (let sx = 0; sx <= width; sx += 24) {
            const wave =
              Math.sin(sx * 0.007 + time * (0.34 + a * 0.16) + a * 2.1) * 22 +
              Math.cos(sx * 0.015 - time * 0.22) * 8;
            ctx.lineTo(sx, ay + wave);
          }
          ctx.lineTo(width, ay + 72);
          ctx.lineTo(0, ay + 72);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 3. Twinkling stars
      for (const s of stars) {
        const tw = 0.42 + 0.58 * Math.sin(time * s.speed + s.phase);
        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = 0.85 * tw;
        ctx.beginPath();
        ctx.arc(s.nx * width, s.ny * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 4. Glowing winter moon
      const mx = width * 0.17;
      const my = height * 0.21;
      const moonR = Math.max(12, Math.min(22, Math.min(width, height) * 0.042));
      const moonGlow = ctx.createRadialGradient(mx, my, moonR * 0.6, mx, my, moonR * 3.8);
      moonGlow.addColorStop(0, "rgba(186, 224, 255, 0.26)");
      moonGlow.addColorStop(1, "rgba(186, 224, 255, 0)");
      ctx.fillStyle = moonGlow;
      ctx.beginPath();
      ctx.arc(mx, my, moonR * 3.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(241, 248, 255, 0.96)";
      ctx.beginPath();
      ctx.arc(mx, my, moonR, 0, Math.PI * 2);
      ctx.fill();

      // 5. Far hills + far pines + layer 0 flakes
      ctx.fillStyle = "#142943";
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 12) ctx.lineTo(x, hillYFar(x));
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();

      for (const t of trees) {
        if (t.layer === 0) drawPine(t, currentWind, false);
      }
      updateAndDrawFlakes(0, dt, currentWind);

      // 6. Mid hills + chimney smoke + cozy cabin + mid pines + layer 1 flakes
      ctx.fillStyle = "#1e3a5a";
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 12) ctx.lineTo(x, hillYMid(x));
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();

      const cabin = getCabinRect();
      if (dt > 0 && Math.random() < dt * (sw.cabinLit ? 6 : 1.1)) {
        smokes.push({
          x: cabin.x + cabin.w * 0.16 + 4 * cabin.unit,
          y: cabin.y - cabin.h - 18 * cabin.unit,
          r: (2.5 + Math.random() * 2.2) * cabin.unit,
          life: 1,
        });
      }
      for (let i = smokes.length - 1; i >= 0; i--) {
        const p = smokes[i];
        p.y -= 17 * dt;
        p.x += (currentWind * 9 + Math.sin(time * 2 + i) * 6) * dt;
        p.r += 7.5 * dt;
        p.life -= 0.4 * dt;
        if (p.life <= 0) {
          smokes.splice(i, 1);
          continue;
        }
        ctx.fillStyle = "rgba(210, 228, 245, 0.34)";
        ctx.globalAlpha = p.life * 0.78;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      drawCabin(sw.cabinLit);

      for (const t of trees) {
        if (t.layer === 1) drawPine(t, currentWind, sw.treeLightsOn);
      }
      updateAndDrawFlakes(1, dt, currentWind);

      // 7. Dynamic snowbank physics (smooth settling / melting)
      if (dt > 0) {
        if (meltingBank) {
          let maxLeft = 0;
          for (let i = 0; i < snowBank.length; i++) {
            snowBank[i] = Math.max(0, snowBank[i] - dt * 42);
            if (snowBank[i] > maxLeft) maxLeft = snowBank[i];
          }
          roofSnow = Math.max(0.12, roofSnow - dt * 0.9);
          if (maxLeft <= 0.15) {
            meltingBank = false;
          }
        } else {
          // Gentle horizontal smoothing so snowdrifts stay pillowy
          for (let i = 1; i < snowBank.length - 1; i++) {
            snowBankScratch[i] =
              snowBank[i] * 0.84 + (snowBank[i - 1] + snowBank[i + 1]) * 0.08;
          }
          snowBankScratch[0] = snowBank[0] * 0.9 + snowBank[1] * 0.1;
          snowBankScratch[snowBank.length - 1] =
            snowBank[snowBank.length - 1] * 0.9 + snowBank[snowBank.length - 2] * 0.1;
          snowBank.set(snowBankScratch);

          if (accumRate > 0) {
            roofSnow = Math.min(1, roofSnow + dt * 0.008 * accumRate);
          }
        }
      }

      // Draw foreground accumulated snowbank
      const snowGrad = ctx.createLinearGradient(0, height * 0.76, 0, height);
      snowGrad.addColorStop(0, "#cde2f5");
      snowGrad.addColorStop(0.45, "#e6f2fc");
      snowGrad.addColorStop(1, "#f4f9ff");
      ctx.fillStyle = snowGrad;
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += BANK_STEP) {
        ctx.lineTo(x, hillYNear(x));
      }
      ctx.lineTo(width, hillYNear(width));
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();

      // Subtle icy highlight along top edge of accumulated snowdrift
      ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = 0; x <= width; x += BANK_STEP) {
        const sy = hillYNear(x);
        if (x === 0) ctx.moveTo(x, sy);
        else ctx.lineTo(x, sy);
      }
      ctx.stroke();

      // 8. Snowmen standing on top of the dynamic snowbank
      for (const sm of snowmen) {
        if (dt > 0 && sm.bounce > 0) {
          sm.bounce = Math.max(0, sm.bounce - dt * 2.4);
        }
        drawSnowman(sm);
      }

      // 9. Foreground flakes & burst particles
      updateAndDrawFlakes(2, dt, currentWind);

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.vx *= Math.pow(0.25, dt);
        b.vy = b.vy * Math.pow(0.45, dt) + 38 * dt;
        b.x += (b.vx + currentWind * 12) * dt;
        b.y += b.vy * dt;
        b.rot += b.rotSpeed * dt;
        b.life -= 0.85 * dt;
        if (b.life <= 0) {
          bursts.splice(i, 1);
          continue;
        }
        if (b.crystal) {
          drawCrystal(b.x, b.y, b.r * 1.4, b.rot, b.life, b.color);
        } else {
          ctx.fillStyle = b.color;
          ctx.globalAlpha = b.life;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r * 0.72, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      // 10. Offscreen window frost accumulation / defrosting
      if (dt > 0 && frostCtx) {
        if (defrosting) {
          frostCtx.save();
          frostCtx.globalCompositeOperation = "destination-out";
          frostCtx.fillStyle = "rgba(0, 0, 0, 0.14)";
          frostCtx.fillRect(0, 0, width, height);
          frostCtx.restore();
          frostLevel = Math.max(0, frostLevel - dt * 1.6);
          if (frostLevel <= 0.01) {
            frostCtx.clearRect(0, 0, width, height);
            defrosting = false;
          }
        } else if (mode === "stage" && sw.frostEnabled && frostRate > 0 && frostLevel < 1) {
          frostLevel = Math.min(1, frostLevel + dt * 0.028 * frostRate);
          if (Math.random() < dt * 18 * frostRate) {
            addFrostSpore();
          }
        }
      }

      if (mode === "stage") {
        ctx.drawImage(frostCanvas, 0, 0, width, height);
      }

      pointer.vx *= 0.82;
      pointer.vy *= 0.82;

      rafId = requestAnimationFrame(step);
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (!pointer.active) {
        pointer.px = x;
        pointer.py = y;
      } else {
        pointer.px = pointer.x;
        pointer.py = pointer.y;
      }
      pointer.vx = Math.max(-200, Math.min(200, (x - pointer.px) * 14));
      pointer.vy = Math.max(-200, Math.min(200, (y - pointer.py) * 14));
      pointer.x = x;
      pointer.y = y;
      pointer.active = true;

      if (mode === "stage") {
        wipeFrost(x, y, pointer.px, pointer.py);
        brushSnowAt(x, y);
      }
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handlePointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      pointer.x = x;
      pointer.y = y;
      pointer.px = x;
      pointer.py = y;
      pointer.active = true;

      if (mode === "stage") {
        wipeFrost(x, y, x, y);
      }

      // 1. Check cabin hit -> toggle cabin lights & fireplace
      const cabin = getCabinRect();
      const inCabin =
        x >= cabin.x - cabin.w * 0.65 &&
        x <= cabin.x + cabin.w * 0.65 &&
        y >= cabin.y - cabin.h - 22 * cabin.unit &&
        y <= cabin.y + 8 * cabin.unit;

      if (inCabin) {
        const nextLit = !switchesRef.current.cabinLit;
        setCabinLit(nextLit);
        soundRef.current?.playSwitch(nextLit);
        for (let i = 0; i < 4; i++) {
          smokes.push({
            x: cabin.x + cabin.w * 0.16 + 4 * cabin.unit + (Math.random() - 0.5) * 4,
            y: cabin.y - cabin.h - 17 * cabin.unit - i * 4,
            r: (3 + Math.random() * 2.5) * cabin.unit,
            life: 1,
          });
        }
        return;
      }

      // 2. Check existing snowman click -> advance or bounce
      for (const sm of snowmen) {
        const sx = sm.nx * width;
        const sy = hillYNear(sx);
        if (Math.abs(x - sx) < 34 && y >= sy - 68 * sm.scale && y <= sy + 14) {
          buildOrAdvanceSnowman(x);
          return;
        }
      }

      // 3. In snowman build mode, click builds or upgrades snowman on snowbank
      if (mode === "stage" && switchesRef.current.buildMode === "snowman") {
        buildOrAdvanceSnowman(x);
        return;
      }

      // 4. Default: sparkling flurry burst + subtle chime
      spawnBurst(x, y, 18, "#ffffff");
      soundRef.current?.playChime();
    };

    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerleave", handlePointerLeave);
    canvas.addEventListener("pointerdown", handlePointerDown);

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();
    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
      canvas.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [mode]);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    soundRef.current?.setEnabled(next);
    if (next) {
      soundRef.current?.playChime(1, true);
    }
  };

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        className={`block h-full w-full ${
          mode === "stage" && buildMode === "snowman" ? "cursor-cell" : "cursor-crosshair"
        }`}
      />

      {/* Interactive Winter Switches Dock (Stage mode only, bottom-left) */}
      {mode === "stage" && (
        <div
          className="pointer-events-auto absolute left-4 top-28 z-10 flex max-w-[calc(100vw-2rem)] flex-wrap items-center gap-1.5 rounded-2xl border border-white/15 bg-black/60 p-2 text-xs text-slate-200 backdrop-blur-xl sm:bottom-5 sm:left-5 sm:top-auto sm:max-w-[calc(100vw-22rem)]"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              const next = buildMode === "snowman" ? "flurry" : "snowman";
              setBuildMode(next);
              soundRef.current?.playSwitch(next === "snowman");
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 transition ${
              buildMode === "snowman"
                ? "border-cyan-400/60 bg-cyan-500/25 text-cyan-100"
                : "border-white/10 bg-white/[0.06] text-slate-200 hover:bg-white/15"
            }`}
            title="开启后点击雪地分步滚雪球堆雪人（最多 5 个）"
          >
            <Snowflake className="h-3.5 w-3.5" />
            <span>堆雪人 ({snowmanCount}/{MAX_SNOWMEN})</span>
          </button>

          <button
            type="button"
            onClick={() => actionsRef.current.addQuickSnowman()}
            className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.06] px-2.5 py-1.5 text-slate-200 transition hover:bg-white/15"
            title="一键在雪坡上放一个堆好的小雪人"
          >
            <span>+1 雪人</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !cabinLit;
              setCabinLit(next);
              soundRef.current?.playSwitch(next);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 transition ${
              cabinLit
                ? "border-amber-400/50 bg-amber-500/20 text-amber-100"
                : "border-white/10 bg-white/[0.05] text-slate-400 hover:bg-white/15 hover:text-slate-200"
            }`}
            title="开关小屋壁炉与灯光（也可直接点击小木屋）"
          >
            <Flame className="h-3.5 w-3.5" />
            <span>小屋</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !treeLightsOn;
              setTreeLightsOn(next);
              soundRef.current?.playSwitch(next);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 transition ${
              treeLightsOn
                ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-100"
                : "border-white/10 bg-white/[0.05] text-slate-400 hover:bg-white/15 hover:text-slate-200"
            }`}
            title="开关松树小彩灯"
          >
            <TreePine className="h-3.5 w-3.5" />
            <span>彩灯</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !auroraOn;
              setAuroraOn(next);
              soundRef.current?.playSwitch(next);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 transition ${
              auroraOn
                ? "border-teal-400/50 bg-teal-500/20 text-teal-100"
                : "border-white/10 bg-white/[0.05] text-slate-400 hover:bg-white/15 hover:text-slate-200"
            }`}
            title="开关夜空流光帷幕"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>夜幕流光</span>
          </button>

          <button
            type="button"
            onClick={() => actionsRef.current.triggerGust()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] px-2.5 py-1.5 text-slate-200 transition hover:border-sky-400/40 hover:bg-sky-500/20 hover:text-sky-100"
            title="触发一阵呼啸冬风与横扫雪浪"
          >
            <Wind className="h-3.5 w-3.5" />
            <span>阵风</span>
          </button>

          <button
            type="button"
            onClick={() => actionsRef.current.triggerDefrost()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] px-2.5 py-1.5 text-slate-200 transition hover:bg-white/15"
            title="融化玻璃上的冰霜"
          >
            <Sun className="h-3.5 w-3.5" />
            <span>除霜</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !frostEnabled;
              setFrostEnabled(next);
              if (!next) actionsRef.current.triggerDefrost();
              soundRef.current?.playSwitch(next);
            }}
            className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1.5 transition ${
              frostEnabled
                ? "border-sky-400/40 bg-sky-500/15 text-sky-100"
                : "border-white/10 bg-white/[0.05] text-slate-400 hover:bg-white/15"
            }`}
            title="开关窗口自动结霜"
          >
            <span>{frostEnabled ? "霜窗开" : "霜窗关"}</span>
          </button>

          <button
            type="button"
            onClick={() => actionsRef.current.triggerMeltSnow()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] px-2.5 py-1.5 text-slate-200 transition hover:bg-white/15"
            title="融化增厚的积雪并重置雪人"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>融雪</span>
          </button>

          <button
            type="button"
            onClick={toggleSound}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 transition ${
              soundOn
                ? "border-violet-400/55 bg-violet-500/25 text-violet-100"
                : "border-white/10 bg-white/[0.06] text-slate-300 hover:bg-white/15"
            }`}
            title="开关实时合成的冬日风声、踩雪声与冰晶风铃"
          >
            {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span>{soundOn ? "音效开" : "音效"}</span>
          </button>
        </div>
      )}
    </div>
  );
}

export const letItSnowEffect: EffectDefinition = {
  id: "let-it-snow",
  title: "冬夜飘雪",
  subtitle: "Let It Snow",
  category: "canvas",
  categoryLabel: "Canvas 2D",
  tech: ["Canvas 2D", "Snow Heightmap", "Offscreen Frost", "Web Audio"],
  tags: ["雪景", "飘雪", "堆雪人", "积雪", "霜窗", "音效", "交互"],
  description:
    "三层视差飘雪与实时积雪高度场模拟，雪花落地后会越积越厚；支持手抹玻璃霜层、分步滚雪球堆雪人、小屋壁炉与松树彩灯机关，以及纯 Web Audio 合成的冬风与风铃音效。",
  interactionHint: "移动擦除窗霜并拨动雪花，点击小屋开关灯光，或开启左下角机关堆雪人与听风声",
  accent: "#7dd3fc",
  params: [
    { key: "snowDensity", label: "飘雪密度", min: 40, max: 300, step: 10, defaultValue: 150 },
    { key: "windSpeed", label: "风向风速", min: -4.0, max: 4.0, step: 0.2, defaultValue: 0.8 },
    { key: "accumulation", label: "积雪速度", min: 0.0, max: 2.5, step: 0.1, defaultValue: 1.0, unit: "x" },
    { key: "frostRate", label: "结霜速度", min: 0.0, max: 2.0, step: 0.1, defaultValue: 0.8, unit: "x" },
  ],
  Component: LetItSnowCanvas,
};
