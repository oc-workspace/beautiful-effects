import { useEffect, useRef, useState } from "react";
import type { EffectDefinition, EffectRenderProps } from "../types";

const VERTEX_SHADER = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_pointer;
uniform float u_intensity;
uniform float u_layers;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution.xy;
  vec2 p = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);

  vec2 mouse = (u_pointer - 0.5) * vec2(u_resolution.x / min(u_resolution.x, u_resolution.y), u_resolution.y / min(u_resolution.x, u_resolution.y));
  float distToMouse = length(p - mouse);
  vec2 warp = (p - mouse) * exp(-distToMouse * 2.4) * 0.24;
  vec2 q = p + warp;

  vec3 col = vec3(0.015, 0.022, 0.055);
  col += vec3(0.02, 0.035, 0.09) * smoothstep(-0.6, 0.7, q.y);

  vec3 paletteA = vec3(0.11, 0.89, 0.74);
  vec3 paletteB = vec3(0.24, 0.58, 1.00);
  vec3 paletteC = vec3(0.75, 0.29, 0.96);

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi >= u_layers) break;

    float phase = u_time * (0.34 + fi * 0.09) + fi * 1.45;
    float wave =
      sin(q.x * (2.2 + fi * 0.55) + phase) * 0.16 +
      cos(q.x * (3.6 - fi * 0.32) - phase * 0.85) * 0.08 +
      sin(q.x * 5.2 + q.y * 2.0 + phase * 0.6) * 0.035;

    float offset = (fi - (u_layers - 1.0) * 0.5) * 0.13;
    float d = abs(q.y - (wave + offset));

    float core = 0.016 / (d + 0.022);
    float halo = exp(-d * 6.5) * 0.58;

    float mixT = clamp(0.5 + 0.5 * sin(q.x * 1.3 + fi * 0.9 + u_time * 0.25), 0.0, 1.0);
    vec3 tint = mix(paletteA, paletteB, mixT);
    tint = mix(tint, paletteC, clamp(fi / max(u_layers - 1.0, 1.0), 0.0, 1.0) * 0.72);

    col += tint * (core * 0.42 + halo) * u_intensity * (0.42 + 0.14 * sin(phase + q.x));
  }

  // Subtle starfield shimmer + film grain
  float grain = (hash(gl_FragCoord.xy + fract(u_time)) - 0.5) * 0.025;
  col += grain;

  // Soft vignette
  float vig = 1.0 - smoothstep(0.45, 1.35, length(uv - 0.5) * 1.55);
  col *= (0.72 + 0.28 * vig);

  // Filmic tone curve
  col = col / (1.0 + col * 0.68);
  gl_FragColor = vec4(pow(max(col, 0.0), vec3(0.92)), 1.0);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function AuroraRibbonCanvas({ paused, params }: EffectRenderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallback, setFallback] = useState(false);
  const pointerRef = useRef({ x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 });
  const paramsRef = useRef(params);
  const pausedRef = useRef(paused);

  paramsRef.current = params;
  pausedRef.current = paused;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      powerPreference: "high-performance",
    });

    if (!gl) {
      setFallback(true);
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      setFallback(true);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      setFallback(true);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFallback(true);
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const posLoc = gl.getAttribLocation(program, "a_pos");
    const resLoc = gl.getUniformLocation(program, "u_resolution");
    const timeLoc = gl.getUniformLocation(program, "u_time");
    const ptrLoc = gl.getUniformLocation(program, "u_pointer");
    const intLoc = gl.getUniformLocation(program, "u_intensity");
    const layLoc = gl.getUniformLocation(program, "u_layers");

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.floor(rect.width * dpr));
      const height = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let rafId = 0;
    let elapsed = 0;
    let lastTs = performance.now();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      const speed = paramsRef.current.speed ?? 1;
      const intensity = paramsRef.current.intensity ?? 1.05;
      const layers = paramsRef.current.layers ?? 4;

      if (!pausedRef.current && !reducedMotion) {
        elapsed += dt * speed;
      }

      const ptr = pointerRef.current;
      ptr.x += (ptr.tx - ptr.x) * 0.08;
      ptr.y += (ptr.ty - ptr.y) * 0.08;

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform1f(timeLoc, elapsed);
      gl.uniform2f(ptrLoc, ptr.x, 1 - ptr.y);
      gl.uniform1f(intLoc, intensity);
      gl.uniform1f(layLoc, layers);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  if (fallback) {
    return (
      <div
        className="h-full w-full"
        style={{
          background:
            "radial-gradient(circle at 25% 40%, rgba(34,211,238,0.45), transparent 55%), radial-gradient(circle at 75% 55%, rgba(168,85,247,0.45), transparent 55%), #070b18",
        }}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full block cursor-crosshair"
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current.tx = (e.clientX - rect.left) / Math.max(rect.width, 1);
        pointerRef.current.ty = (e.clientY - rect.top) / Math.max(rect.height, 1);
      }}
      onPointerLeave={() => {
        pointerRef.current.tx = 0.5;
        pointerRef.current.ty = 0.5;
      }}
    />
  );
}

export const auroraRibbonEffect: EffectDefinition = {
  id: "aurora-ribbon",
  title: "极光丝带",
  subtitle: "Aurora Mesh Ribbon",
  category: "shader",
  categoryLabel: "WebGL / Shader",
  tech: ["WebGL", "GLSL Fragment", "Pointer Warp"],
  tags: ["极光", "着色器", "流光", "背景"],
  description:
    "使用纯 GLSL 片元着色器叠加多层谐波光带，配合指针重力场扭曲与柔和胶片颗粒，呈现出丝绸般流动的极光幕布。",
  interactionHint: "移动指针可局部弯曲极光能量场",
  accent: "#2dd4bf",
  params: [
    { key: "speed", label: "流动速度", min: 0.2, max: 2.4, step: 0.1, defaultValue: 1.0, unit: "x" },
    { key: "intensity", label: "光带亮度", min: 0.5, max: 1.8, step: 0.05, defaultValue: 1.05 },
    { key: "layers", label: "极光层数", min: 2, max: 6, step: 1, defaultValue: 4, unit: "层" },
  ],
  Component: AuroraRibbonCanvas,
};
