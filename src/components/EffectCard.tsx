import { Code2, Maximize2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { getDefaultParams } from "../effects/registry";
import { getEffectSourceManifest } from "../effects/sourceLoader";
import type { EffectDefinition } from "../effects/types";

interface EffectCardProps {
  effect: EffectDefinition;
  globalPaused: boolean;
  onOpen: (effect: EffectDefinition) => void;
  onOpenSource: (effect: EffectDefinition) => void;
}

export function EffectCard({ effect, globalPaused, onOpen, onOpenSource }: EffectCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const [inView, setInView] = useState(true);

  const defaultParams = useMemo(() => getDefaultParams(effect), [effect]);
  const sourceCount = useMemo(() => getEffectSourceManifest(effect.id).length, [effect.id]);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { rootMargin: "120px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const EffectComponent = effect.Component;

  return (
    <article
      ref={cardRef}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] transition duration-300 hover:-translate-y-1 hover:border-white/25 hover:bg-white/[0.05] hover:shadow-[0_20px_50px_rgba(0,0,0,0.45)]"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#05060b]">
        <EffectComponent mode="card" paused={globalPaused || !inView} params={defaultParams} />

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-3">
          <span className="rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-md">
            {effect.categoryLabel}
          </span>

          <button
            type="button"
            onClick={() => onOpen(effect)}
            className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/60 px-2.5 py-1 text-[11px] font-medium text-slate-100 opacity-85 backdrop-blur-md transition hover:border-cyan-300/60 hover:bg-black/80 hover:text-cyan-200 group-hover:opacity-100"
            aria-label={`全屏预览 ${effect.title}`}
          >
            <Maximize2 className="h-3 w-3" />
            舞台
          </button>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#090b12] via-[#090b12]/35 to-transparent" />
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">{effect.title}</h2>
              <p className="text-xs font-medium tracking-wide text-slate-400">{effect.subtitle}</p>
            </div>
            <span
              className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor: effect.accent,
                boxShadow: `0 0 12px ${effect.accent}`,
              }}
            />
          </div>

          <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-300/85">
            {effect.description}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
          <div className="flex flex-wrap gap-1.5">
            {effect.tech.slice(0, 3).map((item) => (
              <span
                key={item}
                className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate-300"
              >
                {item}
              </span>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {sourceCount > 0 && (
              <button
                type="button"
                onClick={() => onOpenSource(effect)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-cyan-400/40 hover:bg-cyan-500/15 hover:text-cyan-200"
                title={`查看 ${effect.title} 源码（${sourceCount} 个文件）`}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>源码{sourceCount > 1 ? ` · ${sourceCount}` : ""}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpen(effect)}
              className="shrink-0 text-xs font-medium text-cyan-300 transition hover:text-cyan-200"
            >
              交互体验 →
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
