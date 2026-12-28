// Static layout and flat "papercut" drawing helpers. All units are scene units (380 tall).

export const SCENE_H = 380;
export const ROOF_HALF = 62;
export const ROOF_CELLS = 32;
export const ROOF_CELL_W = (ROOF_HALF * 2) / (ROOF_CELLS - 1);

const ROOF_H = 48;
const SNOW = "#e8f0fa";
const TAU = Math.PI * 2;

export type Ctx = CanvasRenderingContext2D;

export interface Tree {
  nx: number;
  scale: number;
  /** Snow load of each tier, bottom to top, 0..1 */
  load: number[];
}

export interface Snowman {
  nx: number;
  /** 1 = base, 2 = torso, 3 = finished */
  stage: number;
  /** 0..1 progress of the pop-in animation */
  pop: number;
  color: string;
}

export const groundY = (x: number) => 318 + 14 * Math.sin(x / 95) + 7 * Math.sin(x / 41 + 1);

export const cabinBase = (x: number) => groundY(x) + 6;

/** Height of the bare roof at horizontal offset u from the ridge. */
export const roofY = (cabinX: number, u: number) =>
  cabinBase(cabinX) - 52 - ROOF_H * (1 - Math.abs(u) / ROOF_HALF);

export function tierBox(tree: Tree, sceneW: number, i: number) {
  const x = tree.nx * sceneW;
  const y = groundY(x) + 4 - (12 + i * 24) * tree.scale;
  return { x, y, w: (62 - i * 14) * tree.scale, h: 40 * tree.scale };
}

function disc(ctx: Ctx, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

export function drawSky(ctx: Ctx, sceneW: number, skyTop: number, time: number) {
  ctx.fillStyle = "#14213d";
  ctx.fillRect(0, skyTop, sceneW, SCENE_H - skyTop);

  ctx.fillStyle = "#a9bbdc";
  const skyH = 200 - skyTop;
  const count = Math.round((45 * sceneW * skyH) / (680 * 200));
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = 0.6 + 0.35 * Math.sin(time * 1.3 + i * 2.1);
    const x = (i * 0.61803 * sceneW) % sceneW;
    ctx.fillRect(x, skyTop + ((i * 71.3) % skyH), 1.4, 1.4);
  }

  const mx = sceneW * 0.82;
  const my = 70 + skyTop * 0.6;
  ctx.globalAlpha = 0.06;
  disc(ctx, mx, my, 58, "#f6eccb");
  ctx.globalAlpha = 0.09;
  disc(ctx, mx, my, 41, "#f6eccb");
  ctx.globalAlpha = 1;
  disc(ctx, mx, my, 26, "#f6eccb");
}

export function drawHill(ctx: Ctx, sceneW: number, y: number, amp: number, len: number, edge: string, fill: string) {
  for (const [offset, color] of [
    [0, edge],
    [3, fill],
  ] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, SCENE_H);
    for (let x = 0; x <= sceneW + 4; x += 4) ctx.lineTo(x, y + offset + amp * Math.sin(x / len + 2));
    ctx.lineTo(sceneW, SCENE_H);
    ctx.fill();
  }
}

export function drawTree(ctx: Ctx, tree: Tree, sceneW: number, sway: number) {
  const x = tree.nx * sceneW;
  const s = tree.scale;
  const base = groundY(x) + 4;

  ctx.save();
  // Shear around the trunk foot so the tip bends with the wind.
  ctx.transform(1, 0, -sway, 1, sway * base, 0);
  ctx.fillStyle = "#4a3428";
  ctx.fillRect(x - 4 * s, base - 14 * s, 8 * s, 16 * s);

  for (let i = 0; i < 3; i++) {
    const { y, w, h } = tierBox(tree, sceneW, i);
    const top = y - h;
    ctx.fillStyle = i % 2 ? "#24584f" : "#1f4d45";
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + w / 2, y);
    ctx.lineTo(x - w / 2, y);
    ctx.fill();

    // Snow cap: grows down the tier, with a scalloped lower edge.
    const q = 0.46 + 0.34 * tree.load[i];
    const half = (w / 2) * q;
    const capY = top + h * q;
    const lobe = (half * 2) / 3;
    ctx.fillStyle = SNOW;
    ctx.beginPath();
    ctx.moveTo(x, top - 2.5 * tree.load[i] * s);
    ctx.lineTo(x + half, capY);
    for (let k = 0; k < 3; k++) {
      const from = x + half - k * lobe;
      ctx.quadraticCurveTo(from - lobe / 2, capY + 6 * s, from - lobe, capY);
    }
    ctx.fill();
  }
  ctx.restore();
}

export function drawCabin(ctx: Ctx, x: number, roof: number[], lit: boolean, glow: number) {
  const base = cabinBase(x);

  ctx.fillStyle = "#5b3a29";
  ctx.fillRect(x + 22, base - 108, 14, 40);
  const cap = 4 + roof[Math.round(ROOF_CELLS * 0.73)] * 0.4;
  ctx.fillStyle = SNOW;
  ctx.fillRect(x + 20, base - 108 - cap, 18, cap + 1);

  ctx.fillStyle = "#7a4e36";
  ctx.fillRect(x - 48, base - 56, 96, 60);
  ctx.fillStyle = "#6b432e";
  for (let y = base - 44; y < base; y += 12) ctx.fillRect(x - 48, y, 96, 1.5);

  for (const wx of [x - 34, x + 14]) {
    if (lit) {
      ctx.globalAlpha = 0.2 * glow;
      ctx.fillStyle = "#ffcf70";
      ctx.fillRect(wx - 5, base - 47, 32, 30);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#c9812f";
      ctx.fillRect(wx, base - 42, 22, 20);
      ctx.globalAlpha = glow;
      ctx.fillStyle = "#ffdc8a";
      ctx.fillRect(wx, base - 42, 22, 20);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = "#2b3a5e";
      ctx.fillRect(wx, base - 42, 22, 20);
    }
    ctx.fillStyle = "#4a2c1f";
    ctx.fillRect(wx + 10, base - 42, 2, 20);
    ctx.fillRect(wx, base - 33, 22, 2);
  }
  ctx.fillStyle = "#4a2c1f";
  ctx.fillRect(x - 8, base - 36, 16, 38);
  disc(ctx, x + 4, base - 17, 1.3, "#ffcf70");

  ctx.fillStyle = "#4f2f22";
  ctx.beginPath();
  ctx.moveTo(x - ROOF_HALF - 2, base - 49);
  ctx.lineTo(x, base - 52 - ROOF_H);
  ctx.lineTo(x + ROOF_HALF + 2, base - 49);
  ctx.fill();

  ctx.fillStyle = SNOW;
  ctx.beginPath();
  ctx.moveTo(x - ROOF_HALF, roofY(x, ROOF_HALF) + 1);
  for (let i = 0; i < ROOF_CELLS; i++) {
    const u = -ROOF_HALF + i * ROOF_CELL_W;
    ctx.lineTo(x + u, roofY(x, u) - roof[i]);
  }
  ctx.lineTo(x + ROOF_HALF, roofY(x, ROOF_HALF) + 1);
  ctx.lineTo(x, roofY(x, 0) + 5);
  ctx.fill();
}

export function drawGround(ctx: Ctx, sceneW: number, depth: number[]) {
  for (const [offset, color] of [
    [0, "#ffffff"],
    [3, SNOW],
  ] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, SCENE_H);
    for (let i = 0; i < depth.length; i++) ctx.lineTo(i, groundY(i) - depth[i] + offset);
    ctx.lineTo(sceneW, SCENE_H);
    ctx.fill();
  }
}

/** Warm light spilling from the windows onto the snow. */
export function drawLightPools(ctx: Ctx, x: number, depth: number[], glow: number) {
  ctx.fillStyle = "#ffcf70";
  ctx.globalAlpha = 0.3 * glow;
  for (const dir of [-1, 1]) {
    const cx = x + dir * 24;
    const yAt = (px: number) => {
      const k = Math.max(0, Math.min(depth.length - 1, Math.round(px)));
      return groundY(k) - depth[k] + 1;
    };
    ctx.beginPath();
    ctx.moveTo(cx - 11, yAt(cx - 11));
    ctx.lineTo(cx + 11, yAt(cx + 11));
    ctx.lineTo(cx + 18 + dir * 14, yAt(cx + 18) + 24);
    ctx.lineTo(cx - 18 + dir * 14, yAt(cx - 18) + 24);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function snowball(ctx: Ctx, y: number, r: number) {
  disc(ctx, 0, y, r, "#b9cbe4");
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, y, r, 0, TAU);
  ctx.clip();
  disc(ctx, -r * 0.22, y - r * 0.16, r, "#ffffff");
  ctx.restore();
}

export function drawSnowman(ctx: Ctx, man: Snowman, x: number, y: number) {
  const p = man.pop;
  const spring = p >= 1 ? 1 : 1 - Math.cos(p * Math.PI * 2.5) * (1 - p) * 0.35;

  ctx.save();
  ctx.translate(x, y + 4);
  ctx.scale(2 - spring, spring);
  snowball(ctx, -14, 15);
  if (man.stage >= 2) {
    ctx.strokeStyle = "#5b3a29";
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-9, -36);
    ctx.lineTo(-21, -44);
    ctx.moveTo(9, -36);
    ctx.lineTo(21, -42);
    ctx.stroke();
    snowball(ctx, -34, 11);
    disc(ctx, 0, -37, 1.2, "#2b2f45");
    disc(ctx, 0, -31, 1.2, "#2b2f45");
  }
  if (man.stage >= 3) {
    snowball(ctx, -50, 8.5);
    disc(ctx, -3, -52, 1.2, "#2b2f45");
    disc(ctx, 3, -52, 1.2, "#2b2f45");
    ctx.fillStyle = "#f08a3c";
    ctx.beginPath();
    ctx.moveTo(0, -50.5);
    ctx.lineTo(9, -48.5);
    ctx.lineTo(0, -47.5);
    ctx.fill();
    ctx.fillStyle = man.color;
    ctx.fillRect(-8, -44, 16, 4);
    ctx.fillRect(3, -42, 4.5, 11);
    ctx.fillStyle = "#2b2f45";
    ctx.fillRect(-9.5, -58.5, 19, 2.5);
    ctx.fillRect(-6, -69, 12, 11);
    ctx.fillStyle = man.color;
    ctx.fillRect(-6, -61.5, 12, 3);
  }
  ctx.restore();
}
