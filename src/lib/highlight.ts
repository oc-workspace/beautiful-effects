import hljs from "highlight.js/lib/core";
import css from "highlight.js/lib/languages/css";
import glsl from "highlight.js/lib/languages/glsl";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import type { SourceLanguage } from "../effects/sourceLoader";

hljs.registerLanguage("typescript", typescript);
hljs.registerLanguage("javascript", javascript);
hljs.registerLanguage("css", css);
hljs.registerLanguage("xml", xml);
hljs.registerLanguage("glsl", glsl);
hljs.registerLanguage("json", json);

const HLJS_LANG_MAP: Record<SourceLanguage, string | null> = {
  tsx: "typescript",
  ts: "typescript",
  jsx: "javascript",
  js: "javascript",
  css: "css",
  html: "xml",
  glsl: "glsl",
  json: "json",
  text: null,
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Highlights source code and splits it into per-line HTML strings while
 * properly reopening open <span> tags across line breaks (e.g. multiline
 * comments or template strings).
 */
export function highlightCodeToLines(code: string, language: SourceLanguage): string[] {
  const hljsLang = HLJS_LANG_MAP[language];
  const highlighted = hljsLang
    ? hljs.highlight(code, { language: hljsLang, ignoreIllegals: true }).value
    : escapeHtml(code);

  const rawLines = highlighted.split("\n");
  const openTagStack: string[] = [];
  const result: string[] = [];

  for (const rawLine of rawLines) {
    const prefix = openTagStack.join("");
    const tagRegex = /<\/?span(?:\s+class="[^"]*")?>/g;
    let match: RegExpExecArray | null;

    while ((match = tagRegex.exec(rawLine)) !== null) {
      const token = match[0];
      if (token.startsWith("</")) {
        openTagStack.pop();
      } else {
        openTagStack.push(token);
      }
    }

    const suffix = "</span>".repeat(openTagStack.length);
    result.push(prefix + rawLine + suffix);
  }

  return result;
}
