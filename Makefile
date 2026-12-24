SPLASH_BACKGROUND := \#006AA7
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
	_site/images/splash-iphone.png \
	_site/images/splash-iphone-pro.png \
	_site/images/splash-iphone-plus.png \
	_site/images/splash-iphone-pro-max.png \
	_site/images/splash-iphone-se.png \
	_site/images/splash-iphone-landscape.png \
	_site/images/splash-iphone-landscape-pro.png \
	_site/images/splash-iphone-landscape-pro-max.png \
	$(SPLASH_IMAGES)

_site/favicon.ico: src/icon.svg
	rsvg-convert -w 32 -h 32 src/icon.svg -o /tmp/icon-32.png
	rsvg-convert -w 16 -h 16 src/icon.svg -o /tmp/icon-16.png
	rsvg-convert -w 48 -h 48 src/icon.svg -o /tmp/icon-48.png
	convert /tmp/icon-16.png /tmp/icon-32.png /tmp/icon-48.png _site/favicon.ico
	rm /tmp/icon-16.png /tmp/icon-32.png /tmp/icon-48.png

_site/apple-touch-icon.png: src/icon.svg
	rsvg-convert -w 180 -h 180 src/icon.svg -o _site/apple-touch-icon.png

_site/icon-192.png: src/icon.svg
	rsvg-convert -w 192 -h 192 src/icon.svg -o _site/icon-192.png

_site/icon-512.png: src/icon.svg
	rsvg-convert -w 512 -h 512 src/icon.svg -o _site/icon-512.png

_site/images/splash-%.png: src/icon.svg Makefile
	@mkdir -p _site/images
	@set -e; \
	set -- $(subst -, ,$(subst x, ,$*)); \
	width=$$(($$1 * $$3)); height=$$(($$2 * $$3)); \
	icon_size=$$(($$width * 62 / 100)); \
	if [ "$$4" = landscape ]; then size=$${height}x$${width}; else size=$${width}x$${height}; fi; \
	icon=$$(mktemp); trap 'rm -f "$$icon"' EXIT; \
	rsvg-convert -w "$$icon_size" -h "$$icon_size" src/icon.svg -o "$$icon"; \
	convert -size "$$size" xc:$(SPLASH_BACKGROUND) "$$icon" -gravity center -composite "$@"

_site/images/splash-iphone.png: src/icon.svg
	mkdir -p _site/images
	rsvg-convert -w 240 -h 240 src/icon.svg -o /tmp/splash-icon.png
	convert -size 390x844 xc:$(SPLASH_BACKGROUND) /tmp/splash-icon.png -gravity center -geometry +0-24 -composite _site/images/splash-iphone.png
	rm /tmp/splash-icon.png

_site/images/splash-iphone-pro.png: src/icon.svg
	mkdir -p _site/images
	rsvg-convert -w 250 -h 250 src/icon.svg -o /tmp/splash-icon.png
	convert -size 393x852 xc:$(SPLASH_BACKGROUND) /tmp/splash-icon.png -gravity center -geometry +0-28 -composite _site/images/splash-iphone-pro.png
	rm /tmp/splash-icon.png

_site/images/splash-iphone-plus.png: src/icon.svg
	mkdir -p _site/images
	rsvg-convert -w 260 -h 260 src/icon.svg -o /tmp/splash-icon.png
	convert -size 428x926 xc:$(SPLASH_BACKGROUND) /tmp/splash-icon.png -gravity center -geometry +0-28 -composite _site/images/splash-iphone-plus.png
	rm /tmp/splash-icon.png

_site/images/splash-iphone-pro-max.png: src/icon.svg
	mkdir -p _site/images
	rsvg-convert -w 270 -h 270 src/icon.svg -o /tmp/splash-icon.png
	convert -size 430x932 xc:$(SPLASH_BACKGROUND) /tmp/splash-icon.png -gravity center -geometry +0-30 -composite _site/images/splash-iphone-pro-max.png
	rm /tmp/splash-icon.png

_site/images/splash-iphone-se.png: src/icon.svg
	mkdir -p _site/images
	rsvg-convert -w 200 -h 200 src/icon.svg -o /tmp/splash-icon.png
	convert -size 320x568 xc:$(SPLASH_BACKGROUND) /tmp/splash-icon.png -gravity center -geometry +0-20 -composite _site/images/splash-iphone-se.png
	rm /tmp/splash-icon.png

_site/images/splash-iphone-landscape.png: src/icon.svg
	mkdir -p _site/images
	rsvg-convert -w 220 -h 220 src/icon.svg -o /tmp/splash-icon.png
	convert -size 844x390 xc:$(SPLASH_BACKGROUND) /tmp/splash-icon.png -gravity center -geometry +0-12 -composite _site/images/splash-iphone-landscape.png
	rm /tmp/splash-icon.png

_site/images/splash-iphone-landscape-pro.png: src/icon.svg
	mkdir -p _site/images
	rsvg-convert -w 220 -h 220 src/icon.svg -o /tmp/splash-icon.png
	convert -size 852x393 xc:$(SPLASH_BACKGROUND) /tmp/splash-icon.png -gravity center -geometry +0-12 -composite _site/images/splash-iphone-landscape-pro.png
	rm /tmp/splash-icon.png

_site/images/splash-iphone-landscape-pro-max.png: src/icon.svg
	mkdir -p _site/images
	rsvg-convert -w 260 -h 260 src/icon.svg -o /tmp/splash-icon.png
	convert -size 932x430 xc:$(SPLASH_BACKGROUND) /tmp/splash-icon.png -gravity center -geometry +0-15 -composite _site/images/splash-iphone-landscape-pro-max.png
	rm /tmp/splash-icon.png
