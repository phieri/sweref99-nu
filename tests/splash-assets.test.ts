import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const profiles = [
	'320x568-2', '360x780-3', '375x667-2', '375x812-3', '390x844-3',
	'393x852-3', '402x874-3', '414x896-2', '414x896-3', '420x912-3',
	'428x926-3', '430x932-3', '440x956-3'
];

describe('iPhone startup images', () => {
	it('matches every media query to a correctly sized PNG and offline asset', () => {
		const html = readFileSync('_site/index.html', 'utf8');
		const worker = readFileSync('_site/sw.js', 'utf8');
		const doc = new DOMParser().parseFromString(html, 'text/html');
		const links = Array.from(doc.querySelectorAll('link[rel="apple-touch-startup-image"]'));
		const seen = new Set<string>();

		for (const link of links) {
			const path = link.getAttribute('href')!;
			const match = /^\/images\/splash-(\d+)x(\d+)-(\d+)-(portrait|landscape)\.png$/.exec(path);
			expect(match).not.toBeNull();
			if (!match) throw new Error(`Unexpected startup image path: ${path}`);

			const [, w, h, scale, orientation] = match;
			const profile = `${w}x${h}-${scale}`;
			const key = `${profile}-${orientation}`;
			expect(seen.has(key)).toBe(false);
			seen.add(key);
			const mediaWidth = orientation === 'landscape' ? h : w;
			const mediaHeight = orientation === 'landscape' ? w : h;
			expect(link.getAttribute('media')).toBe(
				`(device-width: ${mediaWidth}px) and (device-height: ${mediaHeight}px) and ` +
				`(-webkit-device-pixel-ratio: ${scale}) and (orientation: ${orientation})`
			);
			const png = readFileSync(`_site${path}`);
			expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
			const expected = [Number(w) * Number(scale), Number(h) * Number(scale)];
			if (orientation === 'landscape') expected.reverse();
			expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual(expected);
			expect(worker).toContain(`'${path}'`);
		}

		expect(seen).toEqual(new Set(profiles.flatMap(profile =>
			[`${profile}-portrait`, `${profile}-landscape`]
		)));
	});

	it('includes all linked images in the icon build', () => {
		const commands = execFileSync('make', ['-n', '-B', 'icons'], { encoding: 'utf8' });
		expect(commands).not.toContain('splash-iphone');
		for (const profile of profiles) {
			for (const orientation of ['portrait', 'landscape']) {
				expect(commands).toContain(`_site/images/splash-${profile}-${orientation}.png`);
			}
		}
	});

	it('builds portrait and landscape images at physical pixel dimensions', () => {
		const dir = mkdtempSync(join(tmpdir(), 'splash-build-'));
		try {
			mkdirSync(join(dir, 'src'));
			mkdirSync(join(dir, 'scripts'));
			mkdirSync(join(dir, 'bin'));
			copyFileSync('Makefile', join(dir, 'Makefile'));
			copyFileSync('src/icon.svg', join(dir, 'src/icon.svg'));
			copyFileSync('scripts/oklch-to-srgb.cjs', join(dir, 'scripts/oklch-to-srgb.cjs'));
			writeFileSync(join(dir, 'bin/rsvg-convert'),
				'#!/bin/sh\nfor last do :; done\n: > "$last"\n', { mode: 0o755 });
			writeFileSync(join(dir, 'bin/convert'),
				'#!/bin/sh\nsize="$2"\nfor last do :; done\nprintf %s "$size" > "$last"\n', { mode: 0o755 });
			for (const [orientation, size] of [['portrait', '1206x2622'], ['landscape', '2622x1206']]) {
				const target = `_site/images/splash-402x874-3-${orientation}.png`;
				execFileSync('make', [target], {
					cwd: dir,
					env: { ...process.env, PATH: `${join(dir, 'bin')}:${process.env.PATH}` }
				});
				expect(readFileSync(join(dir, target), 'utf8')).toBe(size);
			}
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});
});
