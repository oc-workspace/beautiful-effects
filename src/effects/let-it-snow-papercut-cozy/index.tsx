import { Flame, Shovel, Snowflake, Volume2, VolumeX, Wind } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useWinterMusic } from "../let-it-snow-papercut/music";
import type { EffectDefinition, EffectRenderProps } from "../types";
import {
  cabinBase,
  drawCabin,
  drawGround,
  drawHill,
  drawLightPools,
  drawSky,
  drawSnowman,
  drawTree,
  groundY,
  ROOF_CELL_W,
  ROOF_CELLS,
  ROOF_HALF,
  roofY,
  SCENE_H,
  tierBox,
  type Snowman,
  type Tree,
} from "./scene";

interface Flake {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
}

/** Loose snow shaken off roofs and trees; removed once it lands. */
interface Crumb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

interface Puff {
  x: number;
  y: number;
  age: number;
}

interface Streak {
  x: number;
  y: number;
  dir: number;
  age: number;
  len: number;
}

const MIN_SCENE_W = 440;
const BASE_DEPTH = 4;
const MAX_DEPTH = 42;
const ROOF_BASE = 3;
const ROOF_MAX = 14;
const MAX_SNOWMEN = 5;
const NEAR_R = 1.6; // flakes at least this big are in front and settle on roof and trees
const PUFF_LIFE = 5;
const STREAK_LIFE = 0.9;
const SCARVES = ["#e4572e", "#2a9d8f", "#e9b44c", "#7b6dd6", "#d1495b"];
const QUICK_SPOTS = [0.6, 0.3, 0.81, 0.04, 0.66];

type SceneAction = "gust" | "shovel" | "snowman";

function CozyPapercutCanvas({ mode, paused, params }: EffectRenderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [lit, setLit] = useState(true);
  const [building, setBuilding] = useState(false);
  const [snowmanCount, setSnowmanCount] = useState(1);
  const { musicOn, toggleMusic } = useWinterMusic(paused, params.wind ?? 5);

  const paramsRef = useRef(params);
  const pausedRef = useRef(paused);
  const litRef = useRef(lit);
  const buildingRef = useRef(building);
  const actRef = useRef<(action: SceneAction) => void>(() => {});

  paramsRef.current = params;
  pausedRef.current = paused;
  litRef.current = lit;
  buildingRef.current = building;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let sceneW = 0;
    let skyTop = 0; // <= 0: extra sky above the scene on tall containers
    let scale = 1;
    let depth: number[] = [];
    let flakes: Flake[] = [];
    let crumbs: Crumb[] = [];
    let puffs: Puff[] = [];
    let streaks: Streak[] = [];
    let time = 0;
    let nextPuff = 0;
    let gust = 0;
    let rafId = 0;
    let last = 0;
    let scarfIndex = 1;

    const roof = new Array<number>(ROOF_CELLS).fill(ROOF_BASE);
    const trees: Tree[] = [
      { nx: 0.1, scale: 1.15, load: [0, 0, 0] },
      { nx: 0.2, scale: 0.8, load: [0, 0, 0] },
      { nx: 0.72, scale: 0.9, load: [0, 0, 0] },
      { nx: 0.9, scale: 1.25, load: [0, 0, 0] },
    ];
    const snowmen: Snowman[] = [{ nx: QUICK_SPOTS[0], stage: 3, pop: 1, color: SCARVES[0] }];

    const cabinX = () => sceneW * 0.46;
    const column = (x: number) => Math.max(0, Math.min(depth.length - 1, Math.round(x)));
    const surfaceY = (x: number) => groundY(column(x)) - depth[column(x)];
    // Drifts stay lower around the cabin so they never bury its windows.
    const depthLimit = (x: number) => MAX_DEPTH - 30 * Math.exp(-(((x - cabinX()) / 75) ** 2));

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
      scale = Math.min(height / SCENE_H, width / MIN_SCENE_W);
      const nextW = width / scale;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      skyTop = SCENE_H - height / scale;
      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, -skyTop * scale * dpr);

      if (Math.abs(nextW - sceneW) > 0.5) {
        sceneW = nextW;
        depth = new Array<number>(Math.ceil(sceneW) + 1).fill(BASE_DEPTH);
        flakes = [];
        crumbs = [];
        puffs = [];
        streaks = [];
      }
    };

    /** Settles a near flake on the roof or a tree tier. Returns true when it landed. */
    const settle = (f: Flake, rate: number): boolean => {
      const cx = cabinX();
      const u = f.x - cx;
      if (Math.abs(u) <= ROOF_HALF) {
        const cell = Math.round((u + ROOF_HALF) / ROOF_CELL_W);
        const top = roofY(cx, u) - roof[cell];
        if (f.y >= top && f.y <= top + 14) {
          for (let j = -3; j <= 3; j++) {
            const k = cell + j;
            if (k >= 0 && k < ROOF_CELLS) {
              // Thinner towards the eaves, for a rounded blanket.
              const limit = ROOF_MAX * (1 - 0.45 * Math.abs((k / (ROOF_CELLS - 1)) * 2 - 1) ** 3);
              roof[k] = Math.min(limit, roof[k] + f.r * 0.14 * rate * (1 - Math.abs(j) / 4));
            }
          }
          return true;
        }
      }

      for (const tree of trees) {
        if (Math.abs(f.x - tree.nx * sceneW) > 31 * tree.scale) continue;
        for (let i = 2; i >= 0; i--) {
          const { x, y, w, h } = tierBox(tree, sceneW, i);
          const inside = f.y <= y && f.y >= y - h + (Math.abs(f.x - x) / (w / 2)) * h;
          // Once a tier is nearly full the snow slides on down to the ground.
          if (inside && Math.random() > tree.load[i]) {
            tree.load[i] = Math.min(1, tree.load[i] + f.r * 0.006 * rate);
            return true;
          }
        }
      }
      return false;
    };

    const shakeOff = (x: number, y: number, spread: number, count: number, dir: number) => {
      for (let i = 0; i < count; i++) {
        crumbs.push({
          x: x + (Math.random() - 0.5) * spread,
          y: y - Math.random() * 14,
          vx: dir * (40 + Math.random() * 120),
          vy: -20 - Math.random() * 50,
          r: 1 + Math.random() * 1.8,
        });
      }
    };

    const blow = (dir: number, y: number) => {
      if (reducedMotion.matches || pausedRef.current) return;
      gust = dir * 300;
      for (let i = 0; i < 6; i++) {
        streaks.push({
          x: dir > 0 ? Math.random() * sceneW * 0.35 : sceneW * (0.65 + Math.random() * 0.35),
          y: y + (i - 2.5) * 20 + Math.random() * 10,
          dir,
          age: -Math.random() * 0.25,
          len: 60 + Math.random() * 90,
        });
      }

      for (const tree of trees) {
        for (let i = 0; i < 3; i++) {
          const { x, y: ty, w, h } = tierBox(tree, sceneW, i);
          shakeOff(x, ty - h * 0.4, w * 0.7, Math.round(2 + tree.load[i] * 9), dir);
          tree.load[i] *= 0.45;
        }
      }
      const cx = cabinX();
      const loose = roof.reduce((sum, t) => sum + t - ROOF_BASE, 0) / ROOF_CELLS;
      shakeOff(cx, roofY(cx, 30), ROOF_HALF * 1.6, Math.round(4 + loose * 2.5), dir);
      for (let i = 0; i < ROOF_CELLS; i++) roof[i] = ROOF_BASE + (roof[i] - ROOF_BASE) * 0.6;
    };

    const startPop = () => (reducedMotion.matches ? 1 : 0);

    const addSnowman = (nx: number, stage: number) => {
      if (snowmen.length >= MAX_SNOWMEN) snowmen.shift();
      snowmen.push({ nx, stage, pop: startPop(), color: SCARVES[scarfIndex++ % SCARVES.length] });
      setSnowmanCount(snowmen.length);
    };

    const snowmanAt = (x: number, y: number) =>
      snowmen.find((m) => {
        const mx = m.nx * sceneW;
        const foot = surfaceY(mx);
        return Math.abs(x - mx) < 20 && y < foot + 10 && y > foot - 72;
      });

    actRef.current = (action) => {
      if (action === "gust") {
        blow((paramsRef.current.wind ?? 5) >= 0 ? 1 : -1, 170);
      } else if (action === "shovel") {
        depth.fill(BASE_DEPTH);
        roof.fill(ROOF_BASE);
        for (const tree of trees) tree.load.fill(0);
      } else {
        const free = QUICK_SPOTS.find((nx) => snowmen.every((m) => Math.abs(m.nx - nx) * sceneW > 44));
        addSnowman(free ?? 0.05 + Math.random() * 0.9, 3);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / scale;
      const y = (e.clientY - rect.top) / scale + skyTop;
      const man = snowmanAt(x, y);

      if (mode === "stage" && buildingRef.current) {
        if (man && man.stage < 3) {
          man.stage += 1;
          man.pop = startPop();
        } else if (man) {
          man.pop = startPop();
        } else {
          addSnowman(Math.max(0.03, Math.min(0.97, x / sceneW)), 1);
        }
        return;
      }

      if (man) {
        man.pop = startPop();
        return;
      }
      const base = cabinBase(cabinX());
      if (Math.abs(x - cabinX()) < 60 && y > base - 100 && y < base + 4) {
        setLit((v) => !v);
        return;
      }
      blow(x < sceneW / 2 ? 1 : -1, y);
    };

    /** Lets drifts slump towards an even surface, so sheltered spots fill in from the sides. */
    const relaxDrifts = (dt: number) => {
      const k = Math.min(0.45, dt * 14);
      for (let pass = 0; pass < 3; pass++) {
        let prev = depth[0];
        for (let i = 1; i < depth.length - 1; i++) {
          const here = depth[i];
          depth[i] = here + k * ((prev + depth[i + 1]) / 2 - here);
          prev = here;
        }
      }
    };

    const step = (dt: number) => {
      const wind = (paramsRef.current.wind ?? 5) * 3;
      const rate = paramsRef.current.accumulation ?? 1;
      const count = Math.round((paramsRef.current.snowfall ?? 220) * (sceneW / 680));

      time += dt;
      gust *= Math.exp(-dt * 1.7);

      while (flakes.length < count) flakes.push(createFlake(true));
      flakes.length = count;

      if (dt > 0) {
        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.phase += dt * 1.5;
          f.y += f.speed * dt;
          f.x += ((wind + gust) * (f.speed / 72) + Math.sin(f.phase) * 12) * dt;
          if (f.x < -5) f.x = sceneW + 4;
          else if (f.x > sceneW + 5) f.x = -4;

          if (f.r >= NEAR_R && settle(f, rate)) {
            flakes[i] = createFlake(false);
            continue;
          }
          const col = column(f.x);
          if (f.y <= groundY(col) - depth[col] + 8) continue;

          // Landed: spread over neighbouring columns so drifts stay smooth.
          for (let j = -7; j <= 7; j++) {
            const k = col + j;
            if (k >= 0 && k < depth.length && depth[k] < depthLimit(k)) {
              depth[k] += f.r * 0.15 * rate * (1 - Math.abs(j) / 8);
            }
          }
          flakes[i] = createFlake(false);
        }
        relaxDrifts(dt);
      }

      for (const c of crumbs) {
        c.vy += 130 * dt;
        c.vx *= Math.exp(-dt * 1.2);
        c.x += c.vx * dt;
        c.y += c.vy * dt;
      }
      crumbs = crumbs.filter((c) => c.x > -10 && c.x < sceneW + 10 && c.y < surfaceY(c.x) + 3);

      if (time >= nextPuff) {
        nextPuff = time + 0.55;
        if (litRef.current && !reducedMotion.matches) {
          puffs.push({ x: cabinX() + 29, y: cabinBase(cabinX()) - 116, age: 0 });
        }
      }
      for (const p of puffs) {
        p.age += dt;
        p.y -= (17 - p.age * 1.6) * dt;
        p.x += ((wind + gust * 0.5) * 0.35 * Math.min(1, p.age / 1.5) + Math.sin(p.age * 2 + p.y / 30) * 3) * dt;
      }
      puffs = puffs.filter((p) => p.age < PUFF_LIFE);

      for (const s of streaks) {
        s.age += dt;
        if (s.age > 0) s.x += s.dir * 520 * dt;
      }
      streaks = streaks.filter((s) => s.age < STREAK_LIFE);
    };

    const drawFlakes = (near: boolean) => {
      ctx.fillStyle = near ? "#ffffff" : "#b3c3e0";
      ctx.beginPath();
      for (const f of flakes) {
        if (f.r >= NEAR_R !== near) continue;
        ctx.moveTo(f.x + f.r, f.y);
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      }
      if (near) {
        for (const c of crumbs) {
          ctx.moveTo(c.x + c.r, c.y);
          ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    };

    const draw = () => {
      const wind = paramsRef.current.wind ?? 5;
      const flicker = paramsRef.current.flicker ?? 0.5;
      const wobble =
        0.5 + 0.22 * Math.sin(time * 7.3) + 0.16 * Math.sin(time * 12.7 + 1) + 0.12 * Math.sin(time * 2.1 + 2);
      const glow = 1 - flicker * 0.75 * wobble;
      const cx = cabinX();

      drawSky(ctx, sceneW, skyTop, time);
      drawHill(ctx, sceneW, 235, 26, 120, "#33487a", "#24365c");
      drawFlakes(false);
      drawHill(ctx, sceneW, 275, 16, 80, "#4e67a0", "#3a5080");

      trees.forEach((tree, i) => {
        const sway = wind * 0.002 + gust * 0.0007 + Math.sin(time * 1.4 + i * 1.7) * 0.012;
        drawTree(ctx, tree, sceneW, sway);
      });

      ctx.fillStyle = "#8c9cc0";
      for (const p of puffs) {
        const t = p.age / PUFF_LIFE;
        ctx.globalAlpha = 0.6 * (1 - t);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5 + t * 13, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      drawCabin(ctx, cx, roof, litRef.current, glow);
      drawGround(ctx, sceneW, depth);
      if (litRef.current) drawLightPools(ctx, cx, depth, glow);
      for (const man of snowmen) {
        const mx = man.nx * sceneW;
        drawSnowman(ctx, man, mx, surfaceY(mx));
      }
      drawFlakes(true);

      ctx.strokeStyle = "#dfe9f8";
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      for (const s of streaks) {
        if (s.age <= 0) continue;
        ctx.globalAlpha = 0.55 * Math.sin((s.age / STREAK_LIFE) * Math.PI);
        const tail = s.x - s.dir * s.len;
        ctx.beginPath();
        ctx.moveTo(tail, s.y);
        ctx.quadraticCurveTo(s.x - s.dir * s.len * 0.5, s.y - 7, s.x, s.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      // Snowmen respond to clicks even while the weather is paused.
      for (const man of snowmen) man.pop = Math.min(1, man.pop + dt * 1.8);
      if (!pausedRef.current) step(reducedMotion.matches ? 0 : dt);
      draw();
      rafId = requestAnimationFrame(tick);
    };

    const ro = new ResizeObserver(() => {
      resize();
      step(0);
      draw();
    });
    ro.observe(canvas);
    canvas.addEventListener("pointerdown", handlePointerDown);
    resize();
    step(0);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [mode]);

  const buttonClass = (active = false) =>
    `inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 transition ${
      active
        ? "border-amber-300/60 bg-amber-400/25 text-amber-100"
        : "border-white/10 bg-white/[0.06] text-slate-200 hover:bg-white/15"
    }`;

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="剪纸风雪夜：雪落在屋顶、松树和地面上，小木屋亮着灯，烟囱冒着烟，旁边站着雪人"
        className={`block h-full w-full ${building && mode === "stage" ? "cursor-cell" : "cursor-pointer"}`}
      />
      {mode === "stage" && (
        <div className="absolute left-4 top-72 z-10 flex max-w-[calc(100vw-2rem)] flex-wrap items-center gap-1.5 rounded-2xl border border-white/15 bg-black/60 p-2 text-xs backdrop-blur-xl sm:bottom-5 sm:left-5 sm:top-auto sm:max-w-[calc(100vw-22rem)]">
          <button
            type="button"
            aria-pressed={building}
            onClick={() => setBuilding((v) => !v)}
            className={buttonClass(building)}
            title="开启后点击雪地放雪球，再点两下堆成雪人（最多 5 个，超出会替换最早的）"
          >
            <Snowflake className="h-3.5 w-3.5" />
            <span>
              堆雪人 {snowmanCount}/{MAX_SNOWMEN}
            </span>
          </button>
          <button
            type="button"
            onClick={() => actRef.current("snowman")}
            className={buttonClass()}
            title="直接放一个堆好的雪人"
          >
            +1 雪人
          </button>
          <button
            type="button"
            onClick={() => actRef.current("gust")}
            className={buttonClass()}
            title="刮一阵风，吹落屋顶和树上的积雪"
          >
            <Wind className="h-3.5 w-3.5" />
            <span>阵风</span>
          </button>
          <button
            type="button"
            aria-pressed={lit}
            onClick={() => setLit((v) => !v)}
            className={buttonClass(lit)}
            title="开关小屋灯火与炊烟（也可直接点击小屋）"
          >
            <Flame className="h-3.5 w-3.5" />
            <span>灯火</span>
          </button>
          <button
            type="button"
            onClick={() => actRef.current("shovel")}
            className={buttonClass()}
            title="清掉地面、屋顶和树上的积雪"
          >
            <Shovel className="h-3.5 w-3.5" />
            <span>铲雪</span>
          </button>
          <button
            type="button"
            aria-pressed={musicOn}
            onClick={toggleMusic}
            className={buttonClass(musicOn)}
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

export const letItSnowPapercutCozyEffect: EffectDefinition = {
  id: "let-it-snow-papercut-cozy",
  title: "剪纸冬夜 · 暖屋",
  subtitle: "Let It Snow · Cozy Papercut",
  category: "canvas",
  categoryLabel: "Canvas 2D",
  tech: ["Canvas 2D", "Multi-surface Snow", "Particle Gusts", "Web Audio"],
  tags: ["雪景", "飘雪", "积雪", "剪纸", "扁平", "堆雪人", "炊烟", "阵风", "音乐", "交互"],
  description:
    "「剪纸冬夜」的升级版：雪会积在屋顶、松枝与地面，烟囱飘着炊烟，窗里灯火摇曳；点击夜空刮起阵风抖落积雪，还能在雪地上堆雪人、听原创冬夜配乐。",
  interactionHint: "点夜空刮阵风，点小屋开关灯火，打开「堆雪人」后点雪地",
  accent: "#ffb457",
  params: [
    { key: "snowfall", label: "雪量", min: 20, max: 600, step: 10, defaultValue: 220 },
    { key: "wind", label: "风向风力", min: -30, max: 30, step: 1, defaultValue: 5 },
    { key: "accumulation", label: "积雪速度", min: 0, max: 5, step: 0.1, defaultValue: 1, unit: "x" },
    { key: "flicker", label: "灯火摇曳", min: 0, max: 1, step: 0.05, defaultValue: 0.5 },
  ],
  Component: CozyPapercutCanvas,
};
