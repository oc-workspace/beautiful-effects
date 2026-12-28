import { Layers, Sparkles } from "lucide-react";
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import { EffectCard } from "./components/EffectCard";
import { EffectStageModal } from "./components/EffectStageModal";
import { Header } from "./components/Header";
import { EFFECTS, filterEffects, getEffectById } from "./effects/registry";
import type { EffectCategory, EffectDefinition } from "./effects/types";

const SourceCodeDrawer = lazy(() =>
  import("./components/SourceCodeDrawer").then((mod) => ({ default: mod.SourceCodeDrawer })),
);

function readEffectIdFromUrl(): string | null {
  const match = window.location.pathname.match(/^\/effect\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function App() {
  const [category, setCategory] = useState<"all" | EffectCategory>("all");
  const [query, setQuery] = useState("");
  const [globalPaused, setGlobalPaused] = useState(false);
  const [sourceEffectId, setSourceEffectId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(() => {
    const slug = readEffectIdFromUrl();
    return slug && getEffectById(slug) ? slug : null;
  });

  useEffect(() => {
    const onPopState = () => {
      const slug = readEffectIdFromUrl();
      setActiveId(slug && getEffectById(slug) ? slug : null);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const openEffect = useCallback((effect: EffectDefinition) => {
    setActiveId(effect.id);
    const nextUrl = `/effect/${encodeURIComponent(effect.id)}`;
    if (window.location.pathname !== nextUrl) {
      window.history.pushState({ effectId: effect.id }, "", nextUrl);
    }
  }, []);

  const closeEffect = useCallback(() => {
    setActiveId(null);
    if (window.location.pathname !== "/") {
      window.history.pushState({}, "", "/");
    }
  }, []);

  const visibleEffects = useMemo(
    () => filterEffects(EFFECTS, category, query),
    [category, query],
  );

  const activeEffect = useMemo(
    () => (activeId ? getEffectById(activeId) ?? null : null),
    [activeId],
  );

  const sourceModalEffect = useMemo(
    () => (sourceEffectId ? getEffectById(sourceEffectId) ?? null : null),
    [sourceEffectId],
  );

  const navigateRelative = useCallback(
    (delta: number) => {
      if (!activeEffect) return;
      const list = visibleEffects.length > 0 ? visibleEffects : EFFECTS;
      const idx = list.findIndex((item) => item.id === activeEffect.id);
      const safeIdx = idx >= 0 ? idx : 0;
      const next = list[(safeIdx + delta + list.length) % list.length];
      if (next) openEffect(next);
    },
    [activeEffect, visibleEffects, openEffect],
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        totalCount={EFFECTS.length}
        visibleCount={visibleEffects.length}
        category={category}
        onCategoryChange={setCategory}
        query={query}
        onQueryChange={setQuery}
        globalPaused={globalPaused}
        onToggleGlobalPaused={() => setGlobalPaused((p) => !p)}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Intro Hero Banner */}
        <section className="mb-8 rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.05] via-white/[0.02] to-transparent p-6 sm:p-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1 text-[11px] font-medium text-cyan-200">
                <Sparkles className="h-3.5 w-3.5" />
                Curated Visual Effects Archive
              </div>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                把令人眼前一亮的 Web 特效，装进一座可交互的画廊
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300/85">
                每件作品都在卡片中实时运行，点击即可进入全屏舞台自由交互、实时调节参数并按快捷键切换。后续新收集的特效只需新增独立模块并注册即可上线。
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                <Layers className="h-4 w-4 text-purple-300" />
                模块化插件式收录
              </span>
            </div>
          </div>
        </section>

        {/* Effects Grid */}
        {visibleEffects.length > 0 ? (
          <section
            className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-2"
            aria-label="特效列表"
          >
            {visibleEffects.map((effect) => (
              <EffectCard
                key={effect.id}
                effect={effect}
                globalPaused={globalPaused || Boolean(activeEffect) || Boolean(sourceModalEffect)}
                onOpen={openEffect}
                onOpenSource={(item) => setSourceEffectId(item.id)}
              />
            ))}
          </section>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-16 text-center">
            <p className="text-base font-medium text-slate-200">没有找到匹配的特效</p>
            <p className="mt-1 text-xs text-slate-400">试试清空搜索关键词或切换到“全部特效”。</p>
            <button
              type="button"
              onClick={() => {
                setCategory("all");
                setQuery("");
              }}
              className="mt-4 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-medium text-white transition hover:bg-white/20"
            >
              重置筛选
            </button>
          </div>
        )}
      </main>

      <footer className="border-t border-white/10 py-6 text-center text-xs text-slate-500">
        Beautiful Effects · 光影特效馆 — 使用快捷键 <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-slate-300">←</kbd>{" "}
        <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-slate-300">→</kbd> 切换舞台，
        <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-slate-300">C</kbd> 查看源码，
        <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-slate-300">H</kbd> 进入纯净观赏模式
      </footer>

      {activeEffect && (
        <EffectStageModal
          effect={activeEffect}
          onClose={closeEffect}
          onPrev={() => navigateRelative(-1)}
          onNext={() => navigateRelative(1)}
        />
      )}

      {sourceModalEffect && !activeEffect && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 text-xs text-slate-300 backdrop-blur-sm">
              正在加载源码查看器...
            </div>
          }
        >
          <SourceCodeDrawer
            effect={sourceModalEffect}
            layout="modal"
            onClose={() => setSourceEffectId(null)}
            onOpenStage={() => {
              const target = sourceModalEffect;
              setSourceEffectId(null);
              openEffect(target);
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
