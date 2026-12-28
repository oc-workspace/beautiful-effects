import { Pause, Play, Search, Sparkles } from "lucide-react";
import { CATEGORY_OPTIONS, type EffectCategory } from "../effects/types";

interface HeaderProps {
  totalCount: number;
  visibleCount: number;
  category: "all" | EffectCategory;
  onCategoryChange: (value: "all" | EffectCategory) => void;
  query: string;
  onQueryChange: (value: string) => void;
  globalPaused: boolean;
  onToggleGlobalPaused: () => void;
}

export function Header({
  totalCount,
  visibleCount,
  category,
  onCategoryChange,
  query,
  onQueryChange,
  globalPaused,
  onToggleGlobalPaused,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#06070b]/80 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-gradient-to-br from-cyan-400/20 via-purple-500/20 to-pink-500/20 shadow-[0_0_24px_rgba(56,189,248,0.2)]">
                <Sparkles className="h-5 w-5 text-cyan-300" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-semibold tracking-tight text-white">
                    Beautiful Effects
                  </h1>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                    {visibleCount} / {totalCount}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  光影特效馆 · 持续收集高颜值 Web 视觉与交互特效
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleGlobalPaused}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:bg-white/10 lg:hidden"
              title={globalPaused ? "恢复画廊动效" : "暂停画廊动效"}
            >
              {globalPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {globalPaused ? "恢复" : "暂停"}
            </button>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:w-64 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="搜索特效、标签或技术栈..."
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-cyan-400/50 focus:bg-white/[0.07]"
              />
            </div>

            <button
              type="button"
              onClick={onToggleGlobalPaused}
              className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:bg-white/10 lg:inline-flex"
              title={globalPaused ? "恢复画廊动效" : "暂停画廊动效"}
            >
              {globalPaused ? <Play className="h-3.5 w-3.5 text-cyan-300" /> : <Pause className="h-3.5 w-3.5 text-slate-300" />}
              {globalPaused ? "恢复全部" : "暂停全部"}
            </button>
          </div>
        </div>

        <nav className="mt-3.5 flex items-center gap-2 overflow-x-auto pb-1" aria-label="特效分类">
          {CATEGORY_OPTIONS.map((item) => {
            const active = category === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onCategoryChange(item.value)}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-white text-slate-950 shadow-[0_0_20px_rgba(255,255,255,0.22)]"
                    : "border border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
