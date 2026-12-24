#!/usr/bin/env node
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { Command } from 'commander';
import chalk from 'chalk';
import { renderMarkdown } from './render';
import { buildHtml } from './html';
import { exportPdf, exportPng, replaceExt } from './export';

const FORMATS = ['html', 'pdf', 'png'] as const;
type Format = (typeof FORMATS)[number];

interface CliOptions {
  format: string;
  output?: string;
  title?: string;
  pageFormat?: string;
  scale?: string;
}

function parseFormats(raw: string): Format[] {
  const list = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  for (const f of list) {
    if (!FORMATS.includes(f as Format)) {
      throw new Error(`不支持的格式: ${f}（可选: ${FORMATS.join(', ')}）`);
    }
  }
  return list.length ? [...new Set(list as Format[])] : ['html'];
}

function extractTitle(markdown: string, fallback: string): string {
  const m = markdown.match(/^#\s+(.+)$/m);
  return m ? m[1].trim() : fallback;
}

async function run(input: string, opts: CliOptions): Promise<void> {
  const formats = parseFormats(opts.format);
  formats.sort((a, b) => (a === 'html' ? -1 : b === 'html' ? 1 : 0));
  const srcPath = path.resolve(input);
  if (!fs.existsSync(srcPath)) {
    throw new Error(`文件不存在: ${srcPath}`);
  }

  const markdown = fs.readFileSync(srcPath, 'utf-8');
  const { html: bodyHtml, hasMermaid } = renderMarkdown(markdown);
  const title = opts.title ?? extractTitle(markdown, path.basename(srcPath, '.md'));
  const html = buildHtml({
    title,
    bodyHtml,
    hasMermaid,
    baseDir: path.dirname(srcPath),
  });

  const outDir = opts.output ? path.dirname(path.resolve(opts.output)) : path.dirname(srcPath);
  fs.mkdirSync(outDir, { recursive: true });

  for (const format of formats) {
    const outputPath = resolveOutputPath(format, srcPath, opts.output);
    const started = Date.now();
    if (format === 'html') {
      fs.writeFileSync(outputPath, html, 'utf-8');
    } else {
      // pdf/png need a real HTML file for puppeteer to load
      let tmpHtml: string | null = null;
      let htmlPath: string;
      const htmlOutputPath = resolveOutputPath('html', srcPath, opts.output);
      if (formats.includes('html') && fs.existsSync(htmlOutputPath)) {
        htmlPath = htmlOutputPath;
      } else {
        tmpHtml = path.join(
          os.tmpdir(),
          `mdkit-${path.basename(srcPath, path.extname(srcPath))}-${process.pid}.html`,
        );
        fs.writeFileSync(tmpHtml, html, 'utf-8');
        htmlPath = tmpHtml;
      }
      try {
        if (format === 'pdf') {
          await exportPdf({ htmlPath, outputPath, format: opts.pageFormat });
        } else {
          await exportPng({ htmlPath, outputPath, scale: opts.scale ? Number(opts.scale) : undefined });
        }
      } finally {
        if (tmpHtml) fs.rmSync(tmpHtml, { force: true });
      }
    }
    console.log(`${chalk.green('✔')} ${format.padEnd(4)} → ${chalk.cyan(outputPath)}  ${chalk.gray(`(${Date.now() - started}ms)`)}`);
  }
}

function resolveOutputPath(format: Format, srcPath: string, output: string | undefined): string {
  const base = path.basename(srcPath, path.extname(srcPath));
  if (!output) return replaceExt(srcPath, '.' + format);
  const abs = path.resolve(output);
  const isDir = fs.existsSync(abs) && fs.statSync(abs).isDirectory();
  if (isDir || !path.extname(output)) {
    fs.mkdirSync(abs, { recursive: true });
    return path.join(abs, `${base}.${format}`);
  }
  return abs;
}

const program = new Command();
program
  .name('mdkit')
  .description('Markdown 转 HTML / PDF / PNG（markdown-it + KaTeX + Mermaid，与 MPE 同一底层组件）')
  .argument('<input>', 'Markdown 文件路径')
  .option('-f, --format <formats>', '输出格式，逗号分隔: html,pdf,png', 'html')
  .option('-o, --output <path>', '输出文件或目录（默认与源文件同目录）')
  .option('-t, --title <title>', '文档标题（默认取首个一级标题）')
  .option('--page-format <format>', 'PDF 纸张大小', 'A4')
  .option('--scale <n>', 'PNG 缩放倍率', '2')
  .version(require('../package.json').version as string)
  .action(async (input: string, opts: CliOptions) => {
    try {
      await run(input, opts);
    } catch (err) {
      console.error(chalk.red(`✖ ${err instanceof Error ? err.message : String(err)}`));
      process.exit(1);
    }
  });

program.parse();
