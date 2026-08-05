import * as fs from 'fs';
import * as path from 'path';
import { escapeHtml, resolveVendorPath, vendorFileBuffer } from './render';

export interface BuildHtmlOptions {
  title: string;
  bodyHtml: string;
  /** inline mermaid.js so the HTML renders diagrams fully offline */
  hasMermaid: boolean;
  /** base dir used to resolve local images into base64 data URIs */
  baseDir?: string;
}

function cssToDataUri(filePath: string): string {
  let css = fs.readFileSync(filePath, 'utf-8');
  const dir = path.dirname(filePath);
  css = css.replace(/url\((['"]?)fonts\/([^)'"]+)\1\)/g, (_m, q, fontRel) => {
    const fontPath = path.join(dir, 'fonts', fontRel);
    if (!fs.existsSync(fontPath)) return _m;
    const mime = fontRel.endsWith('.woff2')
      ? 'font/woff2'
      : fontRel.endsWith('.woff')
        ? 'font/woff'
        : 'font/ttf';
    const b64 = fs.readFileSync(fontPath).toString('base64');
    return `url(data:${mime};base64,${b64})`;
  });
  return `data:text/css;charset=utf-8;base64,${Buffer.from(css).toString('base64')}`;
}

function imageToDataUri(imgPath: string): string | null {
  if (!fs.existsSync(imgPath)) return null;
  const ext = path.extname(imgPath).toLowerCase().replace('.', '');
  const mime =
    { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp' }[
      ext
    ] || 'application/octet-stream';
  return `data:${mime};base64,${fs.readFileSync(imgPath).toString('base64')}`;
}

function embedLocalImages(bodyHtml: string, baseDir: string): string {
  return bodyHtml.replace(/<img([^>]*)\ssrc=(["'])([^"']+)\2/g, (match, attrs, q, src) => {
    if (/^(https?:|data:)/.test(src)) return match;
    try {
      const decoded = decodeURIComponent(src.split('#')[0].split('?')[0]);
      const abs = path.isAbsolute(decoded) ? decoded : path.resolve(baseDir, decoded);
      const dataUri = imageToDataUri(abs);
      return dataUri ? match.replace(src, dataUri) : match;
    } catch {
      return match;
    }
  });
}

export function buildHtml({ title, bodyHtml, hasMermaid, baseDir }: BuildHtmlOptions): string {
  let body = bodyHtml;
  if (baseDir) body = embedLocalImages(body, baseDir);

  // KaTeX css with fonts inlined as data URIs
  const katexCssPath = resolveVendorPath('katex/dist/katex.min.css');
  const katexCss = cssToDataUri(katexCssPath);

  const hljsCss = fs.readFileSync(resolveVendorPath('highlight.js/styles/github.css'), 'utf-8');

  let mermaidTag = '';
  if (hasMermaid) {
    const mermaidJs = fs.readFileSync(resolveVendorPath('mermaid/dist/mermaid.min.js'), 'utf-8');
    mermaidTag = `<script>\n${mermaidJs}\n</script>
<script>
  mermaid.initialize({ startOnLoad: true, theme: 'neutral', securityLevel: 'loose' });
</script>`;
  }

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="${katexCss}">
<style>
${hljsCss}
</style>
<style>
:root { color-scheme: light; }
body {
  max-width: 860px;
  margin: 0 auto;
  padding: 32px 24px 64px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue",
    "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  font-size: 16px;
  line-height: 1.7;
  color: #24292f;
}
img { max-width: 100%; }
pre.hljs, pre[data-role="codeBlock"] {
  padding: 12px 14px;
  border-radius: 6px;
  overflow: auto;
  background: #f6f8fa;
}
code { font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace; }
p > code, li > code, td > code {
  background: rgba(175, 184, 193, 0.2);
  border-radius: 4px;
  padding: 0.15em 0.35em;
  font-size: 0.9em;
}
blockquote {
  margin: 0;
  padding: 0 1em;
  color: #57606a;
  border-left: 0.25em solid #d0d7de;
}
table { border-collapse: collapse; margin: 1em 0; }
table th, table td { border: 1px solid #d0d7de; padding: 6px 13px; }
table tr:nth-child(2n) { background: #f6f8fa; }
hr { border: none; border-top: 1px solid #d0d7de; margin: 24px 0; }
a { color: #0969da; text-decoration: none; }
a:hover { text-decoration: underline; }
pre.mermaid {
  background: transparent;
  text-align: center;
  border: none;
}
.katex-display { overflow-x: auto; overflow-y: hidden; padding: 4px 0; }
.footnotes { font-size: 0.9em; color: #57606a; }
@media print {
  body { max-width: none; padding: 0; }
}
</style>
</head>
<body>
<article class="markdown-body">
${body}
</article>
${mermaidTag}
</body>
</html>`;
}

export { vendorFileBuffer };
