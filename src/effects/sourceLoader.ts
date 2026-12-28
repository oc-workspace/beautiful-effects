export type SourceLanguage = "tsx" | "ts" | "jsx" | "js" | "css" | "html" | "glsl" | "json" | "text";

export interface EffectSourceMeta {
  /** Relative path inside the effect directory, e.g. "index.tsx" or "shaders/main.glsl" */
  path: string;
  /** Repo path shown in UI, e.g. "src/effects/aurora-ribbon/index.tsx" */
  repoPath: string;
  /** File extension without dot */
  ext: string;
  language: SourceLanguage;
  badge: string;
  accent: string;
}

export interface EffectSourceFile extends EffectSourceMeta {
  code: string;
  lineCount: number;
  bytes: number;
}

type RawImporter = () => Promise<string>;

const rawModules = import.meta.glob<string>(
  "./*/**/*.{tsx,ts,jsx,js,css,scss,html,glsl,frag,vert,wgsl,svg,json}",
  {
    query: "?raw",
    import: "default",
  },
);

interface ManifestEntry {
  meta: EffectSourceMeta;
  load: RawImporter;
}

const LANGUAGE_INFO: Record<string, { language: SourceLanguage; badge: string; accent: string; rank: number }> = {
  tsx: { language: "tsx", badge: "TSX", accent: "#38bdf8", rank: 10 },
  ts: { language: "ts", badge: "TS", accent: "#60a5fa", rank: 20 },
  jsx: { language: "jsx", badge: "JSX", accent: "#fbbf24", rank: 30 },
  js: { language: "js", badge: "JS", accent: "#facc15", rank: 40 },
  html: { language: "html", badge: "HTML", accent: "#fb923c", rank: 50 },
  css: { language: "css", badge: "CSS", accent: "#f472b6", rank: 60 },
  scss: { language: "css", badge: "SCSS", accent: "#e879f9", rank: 65 },
  glsl: { language: "glsl", badge: "GLSL", accent: "#34d399", rank: 70 },
  frag: { language: "glsl", badge: "FRAG", accent: "#34d399", rank: 71 },
  vert: { language: "glsl", badge: "VERT", accent: "#2dd4bf", rank: 72 },
  wgsl: { language: "glsl", badge: "WGSL", accent: "#2dd4bf", rank: 73 },
  svg: { language: "html", badge: "SVG", accent: "#c084fc", rank: 80 },
  json: { language: "json", badge: "JSON", accent: "#94a3b8", rank: 90 },
};

const ENTRY_PRIORITY = new Map<string, number>([
  ["index.tsx", 0],
  ["index.ts", 1],
  ["index.jsx", 2],
  ["index.js", 3],
  ["index.html", 4],
]);

function compareManifestEntries(a: ManifestEntry, b: ManifestEntry): number {
  const entryA = ENTRY_PRIORITY.get(a.meta.path);
  const entryB = ENTRY_PRIORITY.get(b.meta.path);
  if (entryA !== undefined || entryB !== undefined) {
    return (entryA ?? 999) - (entryB ?? 999);
  }

  const rankA = LANGUAGE_INFO[a.meta.ext]?.rank ?? 100;
  const rankB = LANGUAGE_INFO[b.meta.ext]?.rank ?? 100;
  if (rankA !== rankB) {
    return rankA - rankB;
  }

  return a.meta.path.localeCompare(b.meta.path);
}

const manifestByEffectId = new Map<string, ManifestEntry[]>();

for (const [key, importer] of Object.entries(rawModules)) {
  const cleaned = key.replace(/^\.\//, "");
  const slashIdx = cleaned.indexOf("/");
  if (slashIdx <= 0) continue;

  const effectId = cleaned.slice(0, slashIdx);
  const relativePath = cleaned.slice(slashIdx + 1);
  if (!relativePath) continue;
  if (/\.(test|spec)\.[a-z0-9]+$/i.test(relativePath)) continue;

  const dotIdx = relativePath.lastIndexOf(".");
  const ext = dotIdx >= 0 ? relativePath.slice(dotIdx + 1).toLowerCase() : "";
  const info = LANGUAGE_INFO[ext] ?? {
    language: "text" as const,
    badge: ext ? ext.toUpperCase() : "TXT",
    accent: "#94a3b8",
    rank: 100,
  };

  const entry: ManifestEntry = {
    meta: {
      path: relativePath,
      repoPath: `src/effects/${effectId}/${relativePath}`,
      ext,
      language: info.language,
      badge: info.badge,
      accent: info.accent,
    },
    load: importer,
  };

  const list = manifestByEffectId.get(effectId);
  if (list) {
    list.push(entry);
  } else {
    manifestByEffectId.set(effectId, [entry]);
  }
}

for (const list of manifestByEffectId.values()) {
  list.sort(compareManifestEntries);
}

const loadedCache = new Map<string, Promise<EffectSourceFile[]>>();

export function getEffectSourceManifest(effectId: string): EffectSourceMeta[] {
  return (manifestByEffectId.get(effectId) ?? []).map((entry) => entry.meta);
}

export function loadEffectSources(effectId: string): Promise<EffectSourceFile[]> {
  const cached = loadedCache.get(effectId);
  if (cached) return cached;

  const entries = manifestByEffectId.get(effectId) ?? [];
  const promise = Promise.all(
    entries.map(async (entry) => {
      const code = await entry.load();
      const normalized = code.replace(/\r\n/g, "\n");
      const trimmedEnd = normalized.endsWith("\n") ? normalized.slice(0, -1) : normalized;
      const lineCount = trimmedEnd.length === 0 ? 0 : trimmedEnd.split("\n").length;
      const bytes = new TextEncoder().encode(normalized).length;

      return {
        ...entry.meta,
        code: trimmedEnd,
        lineCount,
        bytes,
      };
    }),
  );

  loadedCache.set(effectId, promise);
  return promise;
}
