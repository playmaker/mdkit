# mdkit

[中文文档](./README_zh.md)

A command-line tool that converts Markdown to **HTML / PDF / PNG**. The rendering pipeline uses the same underlying components as [Markdown Preview Enhanced](https://github.com/shd101wyy/vscode-markdown-preview-enhanced): `markdown-it` + KaTeX + Mermaid + highlight.js.

## Features

- **Self-contained HTML** — KaTeX CSS/fonts, Mermaid runtime, and local images are all inlined; a single file works fully offline
- Math (KaTeX), Mermaid diagrams, syntax highlighting, tables, footnotes, task lists, emoji
- PDF / PNG export via headless Chrome (puppeteer) — what you see is what you get
- **Standalone binaries** — no Node.js required on the target machine

## Install

### npm (recommended)

Requires Node.js >= 18. Dependencies are installed automatically (like `mmdc`).

```bash
npm install -g @zongchenghao/mdkit
```

### Prebuilt binary (no Node.js)

Download from [GitHub Releases](https://github.com/playmaker/mdkit/releases) — available for macOS (arm64 / x64) and Linux (x64 / arm64):

```bash
curl -L https://github.com/playmaker/mdkit/releases/latest/download/mdkit-darwin-arm64 -o mdkit   # or mdkit-darwin-x64 / mdkit-linux-x64 / mdkit-linux-arm64
chmod +x mdkit && sudo mv mdkit /usr/local/bin/
```

Each release also ships `SHASUMS256.txt` for verification.

### From source

```bash
git clone https://github.com/playmaker/mdkit.git
cd mdkit
make deps && make build
make install          # installs to /usr/local/bin/mdkit
```

### Build the binary yourself

Builds a ~250 MB single binary for the current platform:

```bash
make binary           # current platform -> dist/mdkit
make binaries         # all platforms (macOS arm64/x64, Linux x64/arm64) -> release/ + SHASUMS256.txt
```

## Usage

```bash
mdkit README.md                     # -> README.html
mdkit doc.md -f html,pdf,png        # all three formats at once
mdkit doc.md -f pdf -o out/         # output into a directory
mdkit doc.md -f png --scale 3       # 3x resolution PNG
mdkit doc.md -f pdf --page-format Letter
```

## Options

| Option | Description | Default |
| --- | --- | --- |
| `-f, --format <formats>` | Output formats, comma separated: `html,pdf,png` | `html` |
| `-o, --output <path>` | Output file or directory | same dir as source |
| `-t, --title <title>` | Document title | first H1 heading |
| `--page-format <size>` | PDF paper size | `A4` |
| `--scale <n>` | PNG device scale factor | `2` |

## Notes

- PDF/PNG export needs a Chrome/Chromium binary, which is **not** bundled: a puppeteer-managed Chrome (`npx puppeteer browsers install chrome`), a system-installed Chrome, or `PUPPETEER_EXECUTABLE_PATH` pointing at one. HTML export works without it.
- Releases: pushing a `v*` tag makes GitHub Actions build all platforms natively and publish the GitHub Release. Locally, `make binaries` cross-compiles all platforms, and `make release` uploads them (requires `gh`).

## License

MIT
