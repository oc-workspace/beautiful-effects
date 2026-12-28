import { ChevronLeft, ChevronRight, Code2, Eye, EyeOff, Pause, Play, SlidersHorizontal, X } from "lucide-react";
import { Suspense, lazy, useEffect, useState } from "react";
import { getDefaultParams } from "../effects/registry";
import type { EffectDefinition } from "../effects/types";
import { ParameterControls } from "./ParameterControls";

const SourceCodeDrawer = lazy(() =>
  import("./SourceCodeDrawer").then((mod) => ({ default: mod.SourceCodeDrawer })),
);

interface EffectStageModalProps {
  effect: EffectDefinition;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function EffectStageModal({ effect, onClose, onPrev, onNext }: EffectStageModalProps) {
  const [params, setParams] = useState<Record<string, number>>(() => getDefaultParams(effect));
  const [paused, setPaused] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [sourceOpen, setSourceOpen] = useState(false);

  useEffect(() => {
    setParams(getDefaultParams(effect));
    setPaused(false);
  }, [effect]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "Escape") {
        if (!sourceOpen) {
          onClose();
        }
      } else if (e.key === "c" || e.key === "C") {
        setSourceOpen((prev) => !prev);
      } else if (sourceOpen) {
        return;
      } else if (e.key === "ArrowLeft") {
        onPrev();
      } else if (e.key === "ArrowRight") {
        onNext();
      } else if (e.key === " ") {
        e.preventDefault();
        setPaused((prev) => !prev);
      } else if (e.key === "h" || e.key === "H") {
        setHudVisible((prev) => !prev);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, onPrev, onNext, sourceOpen]);

  const EffectComponent = effect.Component;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05060b]"
      role="dialog"
      aria-modal="true"
      aria-label={`${effect.title} 全屏舞台`}
    >
      {/* Full-bleed live effect canvas */}
      <div className="absolute inset-0">
        <EffectComponent mode="stage" paused={paused} params={params} />
      </div>

      {/* Top HUD */}
      {hudVisible ? (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-4 sm:p-6">
          <div className="pointer-events-auto max-w-md rounded-2xl border border-white/15 bg-black/55 px-4 py-3 backdrop-blur-xl">
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  backgroundColor: effect.accent,
                  boxShadow: `0 0 12px ${effect.accent}`,
                }}
              />
              <h2 className="text-base font-semibold text-white">{effect.title}</h2>
              <span className="text-xs text-slate-400">{effect.subtitle}</span>
            </div>
            <p className="mt-1 text-xs text-slate-300/90">{effect.interactionHint}</p>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onPrev}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-black/55 text-slate-200 backdrop-blur-xl transition hover:border-white/30 hover:bg-black/80"
              title="上一个特效 (←)"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onNext}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-black/55 text-slate-200 backdrop-blur-xl transition hover:border-white/30 hover:bg-black/80"
              title="下一个特效 (→)"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-black/55 text-slate-200 backdrop-blur-xl transition hover:border-white/30 hover:bg-black/80"
              title={paused ? "继续播放 (Space)" : "暂停 (Space)"}
            >
              {paused ? <Play className="h-4 w-4 text-cyan-300" /> : <Pause className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setSourceOpen((s) => !s)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium backdrop-blur-xl transition ${
                sourceOpen
                  ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-200"
                  : "border-white/15 bg-black/55 text-slate-200 hover:border-white/30 hover:bg-black/80"
              }`}
              title="查看源码 (C)"
            >
              <Code2 className="h-4 w-4" />
              <span className="hidden sm:inline">源码</span>
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen((d) => !d)}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border backdrop-blur-xl transition ${
                drawerOpen && !sourceOpen
                  ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-200"
                  : "border-white/15 bg-black/55 text-slate-200 hover:border-white/30 hover:bg-black/80"
              }`}
              title="参数面板"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setHudVisible(false)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-black/55 text-slate-200 backdrop-blur-xl transition hover:border-white/30 hover:bg-black/80"
              title="纯净模式 (H)"
            >
              <EyeOff className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-black/55 text-slate-200 backdrop-blur-xl transition hover:border-rose-400/50 hover:bg-rose-500/20 hover:text-rose-200"
              title="关闭 (Esc)"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setHudVisible(true)}
          className="absolute right-5 top-5 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-slate-200 backdrop-blur-xl transition hover:border-white/35 hover:bg-black/75"
          title="显示界面 (H)"
        >
          <Eye className="h-3.5 w-3.5" />
          显示 HUD (H)
        </button>
      )}

      {/* Bottom-right live parameter drawer */}
      {hudVisible && drawerOpen && !sourceOpen && (
        <aside className="absolute bottom-5 right-5 w-72 max-w-[calc(100vw-2.5rem)] rounded-2xl border border-white/15 bg-black/65 p-4 backdrop-blur-xl">
          <ParameterControls
            specs={effect.params}
            values={params}
            onChange={(key, value) => setParams((prev) => ({ ...prev, [key]: value }))}
            onReset={() => setParams(getDefaultParams(effect))}
          />

          <div className="mt-4 flex flex-wrap gap-1.5 border-t border-white/10 pt-3">
            {effect.tech.map((item) => (
              <span
                key={item}
                className="rounded-md border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[10px] text-slate-300"
              >
                {item}
              </span>
            ))}
          </div>
        </aside>
      )}

      {sourceOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-y-3 right-3 z-[60] flex w-[min(700px,54vw)] items-center justify-center rounded-2xl border border-white/15 bg-[#090c15]/92 text-xs text-slate-400 backdrop-blur-2xl">
              正在加载源码查看器...
            </div>
          }
        >
          <SourceCodeDrawer
            effect={effect}
            layout="side"
            onClose={() => setSourceOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
