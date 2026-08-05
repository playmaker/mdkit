# mdkit

[English](./README.md)

Markdown 转 **HTML / PDF / PNG** 的命令行工具。渲染管线与 [Markdown Preview Enhanced](https://github.com/shd101wyy/vscode-markdown-preview-enhanced) 同源：`markdown-it` + KaTeX + Mermaid + highlight.js。

## 特性

- **自包含 HTML**：KaTeX CSS/字体、Mermaid 运行时、本地图片全部内联，单文件离线可用
- 数学公式（KaTeX）、Mermaid 图、代码高亮、表格、脚注、任务列表、emoji
- PDF / PNG 通过 headless Chrome（puppeteer）导出，所见即所得
- **独立二进制**：目标机器无需安装 Node.js

## 安装

### npm 安装（推荐）

需要 Node.js >= 18，依赖会自动安装（和 `mmdc` 一样）。

```bash
npm install -g @zongchenghao/mdkit
```

### 源码安装

```bash
git clone https://github.com/playmaker/mdkit.git
cd mdkit
make deps && make build
make install          # 安装到 /usr/local/bin/mdkit
```

### 独立二进制（可选）

目标机器无需 Node.js，但产物约 250 MB：

```bash
make binary           # 当前平台 -> dist/mdkit
make binaries         # 所有平台 -> release/
```

## 使用

```bash
mdkit README.md                     # 输出 README.html
mdkit doc.md -f html,pdf,png        # 一次输出三种格式
mdkit doc.md -f pdf -o out/         # 输出到目录
mdkit doc.md -f png --scale 3       # PNG 3 倍清晰度
mdkit doc.md -f pdf --page-format Letter
```

## 选项

| 选项 | 说明 | 默认 |
| --- | --- | --- |
| `-f, --format <formats>` | 输出格式，逗号分隔 `html,pdf,png` | `html` |
| `-o, --output <path>` | 输出文件或目录 | 源文件同目录 |
| `-t, --title <title>` | 文档标题 | 首个一级标题 |
| `--page-format <size>` | PDF 纸张 | `A4` |
| `--scale <n>` | PNG 缩放倍率 | `2` |

## 说明

- PDF/PNG 导出需要 Chrome/Chromium：puppeteer 自带的 Chrome（`npx puppeteer browsers install chrome`），或自动探测系统已安装的 Chrome。
- 跨平台编译：`make binaries` 覆盖 macOS arm64/x64 与 Linux x64，更多平台可在 Makefile 中追加 target。

## License

MIT
