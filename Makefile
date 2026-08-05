# mdkit Makefile
#
# Common targets:
#   make            # compile TypeScript
#   make test       # convert example.md to html/pdf/png in out/
#   make binary     # build standalone binary for the current platform (dist/mdkit)
#   make binaries   # cross-compile all release binaries into release/
#   make install    # install the local binary to $(PREFIX)/bin (default /usr/local)
#   make release    # create a GitHub release with all binaries (requires gh)
#   make clean

PREFIX      ?= /usr/local
VERSION     := $(shell node -p "require('./package.json').version")
UNAME_S     := $(shell uname -s)
UNAME_M     := $(shell uname -m)

ifeq ($(UNAME_S),Darwin)
ifeq ($(UNAME_M),arm64)
PKG_TARGET  ?= node20-macos-arm64
LOCAL_NAME  ?= mdkit-darwin-arm64
else
PKG_TARGET  ?= node20-macos-x64
LOCAL_NAME  ?= mdkit-darwin-x64
endif
else
PKG_TARGET  ?= node20-linux-x64
LOCAL_NAME  ?= mdkit-linux-x64
endif

# platform-name : pkg-target : pkg-version pairs used by `binaries`
# linux needs pkg 6.4.x: newer pkg-fetch releases dropped linux base binaries
PKG_PLATFORMS = darwin-arm64:node20-macos-arm64:@yao-pkg/pkg \
                darwin-x64:node20-macos-x64:@yao-pkg/pkg \
                linux-x64:node20-linux-x64:@yao-pkg/pkg@6.4.0

.PHONY: all deps build test binary binaries install uninstall release clean

all: build

deps:
	npm install --no-fund --no-audit

build:
	npx tsc -p tsconfig.json

test: build
	node dist/cli.js example.md -f html,pdf,png -o out

# single binary for the current platform
binary: build
	npx @yao-pkg/pkg . --target $(PKG_TARGET) --output dist/mdkit
	@echo "--- binary ready: dist/mdkit ---"
	@ls -lh dist/mdkit

# all platform binaries for release
binaries: build
	@mkdir -p release
	@for entry in $(PKG_PLATFORMS); do \
		name=$${entry%%:*}; rest=$${entry#*:}; target=$${rest%%:*}; pkger=$${rest#*:}; \
		echo "==> building release/mdkit-$$name ($$target via $$pkger)"; \
		npx -y $$pkger . --target $$target --output release/mdkit-$$name || exit 1; \
	done
	@ls -lh release/

install: binary
	install -d $(DESTDIR)$(PREFIX)/bin
	install -m 755 dist/mdkit $(DESTDIR)$(PREFIX)/bin/mdkit
	@echo "--- installed: $(DESTDIR)$(PREFIX)/bin/mdkit ---"

uninstall:
	rm -f $(DESTDIR)$(PREFIX)/bin/mdkit

# requires `gh auth login`
release: binaries
	gh release create v$(VERSION) release/mdkit-* \
		--title "v$(VERSION)" \
		--generate-notes

clean:
	rm -rf dist out release
