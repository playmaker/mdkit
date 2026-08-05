import * as fs from 'fs';
import * as path from 'path';
import MarkdownIt from 'markdown-it';
// @ts-ignore - no bundled types
import mk from '@vscode/markdown-it-katex';
// @ts-ignore
import { full as emoji } from 'markdown-it-emoji';
// @ts-ignore
import footnote from 'markdown-it-footnote';
// @ts-ignore
import sub from 'markdown-it-sub';
// @ts-ignore
import sup from 'markdown-it-sup';
// @ts-ignore
import taskLists from 'markdown-it-task-lists';
import hljs from 'highlight.js';

export interface RenderResult {
  /** body html (no <html> wrapper) */
  html: string;
  /** whether the doc contains mermaid diagrams */
  hasMermaid: boolean;
}

export function createMarkdownIt(): MarkdownIt {
  const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: false,
    breaks: false,
    highlight: (str: string, lang: string) => {
      if (lang && hljs.getLanguage(lang)) {
        try {
          return `<pre class="hljs"><code>${hljs.highlight(str, { language: lang, ignoreIllegals: true }).value}</code></pre>`;
        } catch {
          /* fall through */
        }
      }
      return '';
    },
  });

  md.use(mk, { throwOnError: false });
  md.use(emoji);
  md.use(footnote);
  md.use(sub);
  md.use(sup);
  md.use(taskLists, { enabled: true, label: true });

  // mermaid / plantuml-style fenced blocks: keep raw source for client-side render
  const defaultFence = md.renderer.rules.fence!.bind(md.renderer.rules);
  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const info = token.info.trim();
    if (info === 'mermaid') {
      const code = token.content;
      return `<pre class="mermaid">\n${escapeHtml(code)}</pre>\n`;
    }
    return defaultFence(tokens, idx, options, env, self);
  };

  // open external links in new tab
  const defaultLinkOpen =
    md.renderer.rules.link_open ||
    ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const href = token.attrGet('href') || '';
    if (/^https?:\/\//.test(href)) {
      token.attrSet('target', '_blank');
      token.attrSet('rel', 'noopener noreferrer');
    }
    return defaultLinkOpen(tokens, idx, options, env, self);
  };

  return md;
}

export function renderMarkdown(markdown: string): RenderResult {
  const md = createMarkdownIt();
  const html = md.render(markdown);
  return {
    html,
    hasMermaid: /```mermaid/.test(markdown),
  };
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** read a file from node_modules, used to inline vendor assets for offline HTML */
export function readVendorFile(relPath: string): string {
  const p = require.resolve(relPath);
  return fs.readFileSync(p, 'utf-8');
}

export function vendorFileBuffer(relPath: string): Buffer {
  const p = require.resolve(relPath);
  return fs.readFileSync(p);
}

export function resolveVendorPath(relPath: string): string {
  return require.resolve(relPath);
}

export { path };
