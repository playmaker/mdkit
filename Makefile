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

# pkg for macOS targets comes from devDependencies. Linux targets need the
# 6.4.x line (pkg-fetch 3.5.x): newer pkg-fetch releases have no prebuilt
# linux base binaries, so it is installed into its own gitignored prefix.
PKG_VERSION_LINUX := @yao-pkg/pkg@6.4.0
PKG_LINUX_DIR    ?= .pkg-linux
DEPS_STAMP       := node_modules/.package-lock.json
PKG_LOCAL        := node_modules/.bin/pkg
PKG_LINUX        := $(PKG_LINUX_DIR)/node_modules/.bin/pkg
ifeq ($(findstring -linux-,$(PKG_TARGET)),-linux-)
PKG := $(PKG_LINUX)
else
PKG := $(PKG_LOCAL)
endif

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
$(PKG_LOCAL): | $(DEPS_STAMP)
	@test -x $@ || npm install --no-fund --no-audit

$(PKG_LINUX):
	@mkdir -p $(PKG_LINUX_DIR)
	@printf '{"name":"mdkit-pkg-linux","private":true}\n' > $(PKG_LINUX_DIR)/package.json
	npm install --prefix $(PKG_LINUX_DIR) --no-fund --no-audit $(PKG_VERSION_LINUX)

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
binaries: build $(PKG_LOCAL) $(PKG_LINUX)
	@set -e; mkdir -p release; \
	build_one() { \
		echo "==> building release/mdkit-$$2 ($$3)"; \
		"$$1" . --target $$3 --output release/mdkit-$$2; \
	}; \
	for entry in $(PKG_PLATFORMS); do \
		name=$${entry%%:*}; target=$${entry#*:}; \
		if [ "$${target#node20-linux-}" != "$$target" ]; then tool=$(PKG_LINUX); else tool=$(PKG_LOCAL); fi; \
		build_one "$$tool" "$$name" "$$target"; \
	done; \
	(cd release && shasum -a 256 mdkit-* > SHASUMS256.txt); \
	ls -lh release/

install: binary
	install -d $(DESTDIR)$(PREFIX)/bin
	install -m 755 $(PKG_OUT) $(DESTDIR)$(PREFIX)/bin/mdkit
	@echo "--- installed: $(DESTDIR)$(PREFIX)/bin/mdkit ---"

uninstall:
	rm -f $(DESTDIR)$(PREFIX)/bin/mdkit

# requires `gh auth login`; tag v$(VERSION) must point at the current HEAD
release: binaries
	@git rev-parse -q --verify "refs/tags/v$(VERSION)" >/dev/null || \
		{ echo "error: tag v$(VERSION) does not exist (run: git tag v$(VERSION) && git push origin v$(VERSION))"; exit 1; }
	@[ "$$(git rev-list -n1 v$(VERSION))" = "$$(git rev-parse HEAD)" ] || \
		{ echo "error: HEAD does not match tag v$(VERSION); binaries would not match the release"; exit 1; }
	gh release create v$(VERSION) release/mdkit-* release/SHASUMS256.txt \
		--title "v$(VERSION)" \
		--generate-notes

clean:
	rm -rf dist out release $(PKG_LINUX_DIR)
