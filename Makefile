# mdkit Makefile
#
# Common targets:
#   make            # compile TypeScript
#   make test       # convert example.md to html/pdf/png in out/
#   make binary     # build standalone binary for the current platform (dist/mdkit)
#   make binaries   # build all release binaries into release/ (+ SHASUMS256.txt)
#   make install    # install the local binary to $(PREFIX)/bin (default /usr/local)
#   make release    # create a GitHub release with all binaries (requires gh)
#   make clean
#
# Overridable:
#   make binary PKG_TARGET=node20-linux-arm64 PKG_OUT=release/mdkit-linux-arm64
#
# Dependencies (node_modules) are installed automatically on first use.
# NOTE: always invoke pkg through node_modules/.bin/pkg, never `npx @yao-pkg/pkg`:
# on npm 11 `npx` mis-parses the scoped name and runs `npm` itself instead.
# pkg is pinned to 6.4.0 (pkg-fetch 3.5.x): pkg-fetch 3.6 ships no prebuilt
# node20 base binaries for linux/macos-x64, which turns a 1-minute build into
# a from-source Node build (17+ min) or a hard failure for linux.

PREFIX      ?= /usr/local
VERSION     := $(shell node -p "require('./package.json').version")
UNAME_S     := $(shell uname -s)
UNAME_M     := $(shell uname -m)

ifeq ($(UNAME_S),Darwin)
ifeq ($(UNAME_M),arm64)
PKG_TARGET  ?= node20-macos-arm64
else
PKG_TARGET  ?= node20-macos-x64
endif
else ifeq ($(UNAME_M),aarch64)
PKG_TARGET  ?= node20-linux-arm64
else
PKG_TARGET  ?= node20-linux-x64
endif

PKG_OUT     ?= dist/mdkit
DEPS_STAMP  := node_modules/.package-lock.json
PKG         := node_modules/.bin/pkg

# name:pkg-target pairs used by `binaries`
PKG_PLATFORMS = darwin-arm64:node20-macos-arm64 \
                darwin-x64:node20-macos-x64 \
                linux-x64:node20-linux-x64 \
                linux-arm64:node20-linux-arm64

.PHONY: all deps build test binary binaries install uninstall release clean

all: build

deps: $(DEPS_STAMP)

$(DEPS_STAMP): package.json package-lock.json
	npm install --no-fund --no-audit

# runs only when the file is missing (fresh clone, or after make clean)
$(PKG): | $(DEPS_STAMP)
	@test -x $@ || npm install --no-fund --no-audit

build: $(DEPS_STAMP)
	npx tsc -p tsconfig.json

test: build
	node dist/cli.js example.md -f html,pdf,png -o out

# single binary for the current platform (or PKG_TARGET)
binary: build $(PKG)
	$(PKG) . --target $(PKG_TARGET) --output $(PKG_OUT)
	@echo "--- binary ready: $(PKG_OUT) ---"
	@ls -lh $(PKG_OUT)

# all platform binaries for release
binaries: build $(PKG)
	@set -e; mkdir -p release; \
	for entry in $(PKG_PLATFORMS); do \
		name=$${entry%%:*}; target=$${entry#*:}; \
		echo "==> building release/mdkit-$$name ($$target)"; \
		$(PKG) . --target $$target --output release/mdkit-$$name; \
	done; \
	(cd release && shasum -a 256 mdkit-* > SHASUMS256.txt); \
	ls -lh release/

install: binary
	install -d $(DESTDIR)$(PREFIX)/bin
	install -m 755 $(PKG_OUT) $(DESTDIR)$(PREFIX)/bin/mdkit
	@echo "--- installed: $(DESTDIR)$(PREFIX)/bin/mdkit ---"

uninstall:
	rm -f $(DESTDIR)$(PREFIX)/bin/mdkit

# requires `gh auth login`; tag v$(VERSION) must point at the current HEAD.
# If a release for that tag already exists (e.g. a hand-written draft), its
# notes are kept: assets are uploaded and the draft is published.
release: binaries
	@git rev-parse -q --verify "refs/tags/v$(VERSION)" >/dev/null || \
		{ echo "error: tag v$(VERSION) does not exist (run: git tag v$(VERSION) && git push origin v$(VERSION))"; exit 1; }
	@[ "$$(git rev-list -n1 v$(VERSION))" = "$$(git rev-parse HEAD)" ] || \
		{ echo "error: HEAD does not match tag v$(VERSION); binaries would not match the release"; exit 1; }
	@if gh release view v$(VERSION) >/dev/null 2>&1; then \
		gh release upload v$(VERSION) release/mdkit-* release/SHASUMS256.txt --clobber && \
		gh release edit v$(VERSION) --draft=false --latest; \
	else \
		gh release create v$(VERSION) release/mdkit-* release/SHASUMS256.txt \
			--title "v$(VERSION)" \
			--generate-notes; \
	fi

clean:
	rm -rf dist out release
