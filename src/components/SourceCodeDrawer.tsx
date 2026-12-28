import {
  Check,
  Code2,
  Copy,
  Download,
  Maximize2,
  Minimize2,
  Sparkles,
  WrapText,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  getEffectSourceManifest,
  loadEffectSources,
  type EffectSourceFile,
} from "../effects/sourceLoader";
import type { EffectDefinition } from "../effects/types";
import { highlightCodeToLines } from "../lib/highlight";

interface SourceCodeDrawerProps {
  effect: EffectDefinition;
  /** "modal" overlays the gallery; "side" docks beside the live fullscreen stage */
  layout: "modal" | "side";
  onClose: () => void;
  onOpenStage?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function SourceCodeDrawer({
  effect,
  layout,
  onClose,
  onOpenStage,
}: SourceCodeDrawerProps) {
  const manifest = useMemo(() => getEffectSourceManifest(effect.id), [effect.id]);
  const [files, setFiles] = useState<EffectSourceFile[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activePath, setActivePath] = useState<string>(() => manifest[0]?.path ?? "");
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [wordWrap, setWordWrap] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFiles(null);
    setError(null);
    setActivePath(manifest[0]?.path ?? "");
    setCopiedPath(null);

    loadEffectSources(effect.id)
      .then((loaded) => {
        if (cancelled) return;
        setFiles(loaded);
        if (loaded.length > 0) {
          setActivePath((prev) =>
            loaded.some((item) => item.path === prev) ? prev : loaded[0].path,
          );
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "源码加载失败");
      });

    return () => {
      cancelled = true;
    };
  }, [effect.id, manifest]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  const activeFile = useMemo(() => {
    if (!files || files.length === 0) return null;
    return files.find((item) => item.path === activePath) ?? files[0];
  }, [files, activePath]);

  const highlightedLines = useMemo(() => {
    if (!activeFile) return [];
    return highlightCodeToLines(activeFile.code, activeFile.language);
  }, [activeFile]);

  const handleCopy = async () => {
    if (!activeFile) return;
    const ok = await copyTextToClipboard(activeFile.code);
    if (ok) {
      setCopiedPath(activeFile.path);
      window.setTimeout(() => {
        setCopiedPath((prev) => (prev === activeFile.path ? null : prev));
      }, 2000);
    }
  };

  const handleDownload = () => {
    if (!activeFile) return;
    const blob = new Blob([activeFile.code + "\n"], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${effect.id}-${activeFile.path.replace(/\//g, "-")}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const isSide = layout === "side";

  const panelClassName = isSide
    ? expanded
      ? "fixed inset-3 sm:inset-5 z-[60] flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#090c15]/95 shadow-[0_30px_90px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
      : "fixed inset-y-3 right-3 left-3 sm:left-auto sm:w-[min(700px,54vw)] z-[60] flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#090c15]/92 shadow-[0_30px_90px_rgba(0,0,0,0.82)] backdrop-blur-2xl"
    : expanded
      ? "relative z-10 flex h-[92vh] w-[min(1280px,96vw)] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#090c15]/97 shadow-[0_30px_90px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
      : "relative z-10 flex h-[min(84vh,820px)] w-[min(1000px,94vw)] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#090c15]/97 shadow-[0_30px_90px_rgba(0,0,0,0.85)] backdrop-blur-2xl";

  const content = (
    <section
      className={panelClassName}
      role="dialog"
      aria-modal={!isSide}
      aria-label={`${effect.title} 源码查看器`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-white/[0.03] px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-400/25 bg-cyan-400/10 text-cyan-300">
            <Code2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-sm font-semibold text-white">{effect.title} · 源码</h2>
              <span className="hidden rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300 sm:inline-flex">
                实时运行代码
              </span>
            </div>
            <p className="truncate font-mono text-[11px] text-slate-400">
              {activeFile ? activeFile.repoPath : `src/effects/${effect.id}/`}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {onOpenStage && (
            <button
              type="button"
              onClick={onOpenStage}
              className="hidden items-center gap-1.5 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-400/20 sm:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5" />
              全屏舞台
            </button>
          )}

          <button
            type="button"
            onClick={() => setWordWrap((w) => !w)}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
              wordWrap
                ? "border-cyan-400/40 bg-cyan-400/15 text-cyan-200"
                : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:text-white"
            }`}
            title={wordWrap ? "关闭自动换行" : "开启自动换行"}
          >
            <WrapText className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-white/25 hover:text-white sm:flex"
            title={expanded ? "恢复默认宽度" : "最大化源码视图"}
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-rose-400/50 hover:bg-rose-500/20 hover:text-rose-200"
            title="关闭源码 (Esc)"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Multi-file Tabs + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#070a12] px-3 py-2 sm:px-4">
        <div
          className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5"
          role="tablist"
          aria-label="特效源码文件"
        >
          {manifest.map((item) => {
            const isActive = item.path === (activeFile?.path ?? activePath);
            return (
              <button
                key={item.path}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActivePath(item.path)}
                className={`group inline-flex shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? "border-cyan-400/40 bg-white/[0.09] text-white shadow-[0_0_16px_rgba(56,189,248,0.12)]"
                    : "border-transparent bg-transparent text-slate-400 hover:border-white/10 hover:bg-white/[0.04] hover:text-slate-200"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: item.accent }}
                />
                <span className="font-mono">{item.path}</span>
                <span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                  {item.badge}
                </span>
              </button>
            );
          })}
        </div>

        {activeFile && (
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden font-mono text-[11px] text-slate-500 md:inline">
              {activeFile.lineCount} 行 · {formatBytes(activeFile.bytes)}
            </span>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-white/25 hover:bg-white/[0.09] hover:text-white"
              title="下载当前文件"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">下载</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                copiedPath === activeFile.path
                  ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                  : "border-cyan-400/35 bg-cyan-500/15 text-cyan-100 hover:border-cyan-300/60 hover:bg-cyan-500/25"
              }`}
            >
              {copiedPath === activeFile.path ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  已复制
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  复制代码
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Code Viewport */}
      <div className="relative flex-1 overflow-auto bg-[#060811]">
        {error ? (
          <div className="flex h-full items-center justify-center p-8 text-sm text-rose-300">
            加载源码失败：{error}
          </div>
        ) : !activeFile ? (
          <div className="flex h-full items-center justify-center p-8 text-xs text-slate-400">
            {manifest.length === 0 ? "当前特效目录下未找到可展示的源码文件。" : "正在加载源码..."}
          </div>
        ) : (
          <pre
            className={`fx-code-view m-0 min-h-full py-4 font-mono text-[12.5px] leading-6 text-slate-200 ${
              wordWrap ? "whitespace-pre-wrap break-words" : "whitespace-pre"
            }`}
          >
            <code className="block min-w-max">
              {highlightedLines.map((lineHtml, idx) => (
                <div
                  key={idx}
                  className="flex px-4 transition-colors hover:bg-white/[0.03]"
                >
                  <span
                    aria-hidden="true"
                    className="mr-5 w-10 shrink-0 select-none text-right font-mono text-[11px] text-slate-600"
                  >
                    {idx + 1}
                  </span>
                  <span
                    className="min-w-0 flex-1"
                    dangerouslySetInnerHTML={{ __html: lineHtml || " " }}
                  />
                </div>
              ))}
            </code>
          </pre>
        )}
      </div>
    </section>
  );

  if (isSide) {
    return content;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      {content}
    </div>
  );
}
