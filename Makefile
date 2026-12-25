SPLASH_BACKGROUND := oklch(50.57829% 0.125899 244.461)
OKLCH_CONVERTER := node scripts/oklch-to-srgb.cjs
SPLASH_SIZES := 320x568-2 360x780-3 375x667-2 375x812-3 390x844-3 \
	393x852-3 402x874-3 414x896-2 414x896-3 420x912-3 \
	428x926-3 430x932-3 440x956-3
SPLASH_IMAGES := $(foreach size,$(SPLASH_SIZES),$(addprefix _site/images/splash-$(size)-,portrait.png landscape.png))

SCRIPT_SOURCES := $(sort $(wildcard src/*.ts))

script.js: _site/script.js _site/core.js

_site/script.js _site/core.js &: $(SCRIPT_SOURCES) tsconfig.json
	rm -f .tsbuildinfo
	./node_modules/.bin/tsc --incremental false

# Generate app icons from SVG source
icons: \
	_site/favicon.ico \
	_site/apple-touch-icon.png \
	_site/icon-192.png \
	_site/icon-512.png \
	$(SPLASH_IMAGES)

_site/favicon.ico: src/icon.svg scripts/oklch-to-srgb.cjs
	set -e; tmp_svg=$$(mktemp --suffix=.svg); trap 'rm -f "$$tmp_svg"' EXIT; \
	$(OKLCH_CONVERTER) --svg src/icon.svg "$$tmp_svg"; \
	rsvg-convert -w 32 -h 32 "$$tmp_svg" -o /tmp/icon-32.png; \
	rsvg-convert -w 16 -h 16 "$$tmp_svg" -o /tmp/icon-16.png; \
	rsvg-convert -w 48 -h 48 "$$tmp_svg" -o /tmp/icon-48.png; \
	convert /tmp/icon-16.png /tmp/icon-32.png /tmp/icon-48.png _site/favicon.ico
	rm /tmp/icon-16.png /tmp/icon-32.png /tmp/icon-48.png

_site/apple-touch-icon.png: src/icon.svg scripts/oklch-to-srgb.cjs
	tmp_svg=$$(mktemp --suffix=.svg); trap 'rm -f "$$tmp_svg"' EXIT; \
	$(OKLCH_CONVERTER) --svg src/icon.svg "$$tmp_svg"; \
	rsvg-convert -w 180 -h 180 "$$tmp_svg" -o _site/apple-touch-icon.png

_site/icon-192.png: src/icon.svg scripts/oklch-to-srgb.cjs
	tmp_svg=$$(mktemp --suffix=.svg); trap 'rm -f "$$tmp_svg"' EXIT; \
	$(OKLCH_CONVERTER) --svg src/icon.svg "$$tmp_svg"; \
	rsvg-convert -w 192 -h 192 "$$tmp_svg" -o _site/icon-192.png

_site/icon-512.png: src/icon.svg scripts/oklch-to-srgb.cjs
	tmp_svg=$$(mktemp --suffix=.svg); trap 'rm -f "$$tmp_svg"' EXIT; \
	$(OKLCH_CONVERTER) --svg src/icon.svg "$$tmp_svg"; \
	rsvg-convert -w 512 -h 512 "$$tmp_svg" -o _site/icon-512.png

_site/images/splash-%.png: src/icon.svg Makefile scripts/oklch-to-srgb.cjs
	@mkdir -p _site/images
	@set -e; \
	set -- $(subst -, ,$(subst x, ,$*)); \
	width=$$(($$1 * $$3)); height=$$(($$2 * $$3)); \
	icon_size=$$(($$width * 62 / 100)); \
	if [ "$$4" = landscape ]; then size=$${height}x$${width}; else size=$${width}x$${height}; fi; \
	icon=$$(mktemp); tmp_svg=$$(mktemp --suffix=.svg); trap 'rm -f "$$icon" "$$tmp_svg"' EXIT; \
	$(OKLCH_CONVERTER) --svg src/icon.svg "$$tmp_svg"; \
	rsvg-convert -w "$$icon_size" -h "$$icon_size" "$$tmp_svg" -o "$$icon"; \
	background=$$($(OKLCH_CONVERTER) --color "$(SPLASH_BACKGROUND)"); \
	convert -size "$$size" "xc:$$background" "$$icon" -gravity center -composite "$@"
