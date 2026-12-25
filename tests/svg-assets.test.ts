import { readFileSync } from 'node:fs';

describe('interface SVG assets', () => {
	it('uses external, offline-cached SVGs for the controls and countdown', () => {
		const html = readFileSync('_site/index.html', 'utf8');
		const css = readFileSync('_site/stil.css', 'utf8');
		const worker = readFileSync('_site/sw.js', 'utf8');
		const doc = new DOMParser().parseFromString(html, 'text/html');
		expect(doc.querySelector('svg')).toBeNull();

		for (const name of [
			'copy', 'play', 'pause', 'avg-play', 'avg-pause',
			'share', 'share-apple', 'share-windows', 'countdown'
		]) {
			const svg = readFileSync(`_site/${name}.svg`, 'utf8');
			const image = new DOMParser().parseFromString(svg, 'image/svg+xml');
			expect(image.querySelector('parsererror')).toBeNull();
			expect(image.documentElement.localName).toBe('svg');
			expect(css).toContain(`url("${name}.svg")`);
			expect(worker).toContain(`'/${name}.svg'`);
		}
	});
});
