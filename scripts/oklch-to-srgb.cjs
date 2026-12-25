'use strict';

const fs = require('node:fs');

const OKLCH_PATTERN = /oklch\(\s*([-+]?(?:\d*\.?\d+))%\s+([-+]?(?:\d*\.?\d+))\s+([-+]?(?:\d*\.?\d+))(?:deg)?(?:\s*\/\s*([-+]?(?:\d*\.?\d+))(%?))?\s*\)/i;
const SVG_OKLCH_PATTERN = /oklch\(\s*[-+]?(?:\d*\.?\d+)%\s+[-+]?(?:\d*\.?\d+)\s+[-+]?(?:\d*\.?\d+)(?:deg)?(?:\s*\/\s*[-+]?(?:\d*\.?\d+)%?)?\s*\)/gi;

function oklchToSrgbHex(value) {
	const match = value.match(OKLCH_PATTERN);
	if (!match) {
		throw new Error(`Unsupported OKLCH color: ${value}`);
	}

	const lightness = Number(match[1]) / 100;
	const chroma = Number(match[2]);
	const hue = Number(match[3]) * Math.PI / 180;
	const alpha = match[4] === undefined ? 1 : Number(match[4]) / (match[5] ? 100 : 1);
	const a = chroma * Math.cos(hue);
	const b = chroma * Math.sin(hue);
	const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const linearRgb = [
		4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
		-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
		-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
	];
	const encodedRgb = linearRgb.map((channel) => {
		const encoded = channel <= 0.0031308
			? 12.92 * channel
			: 1.055 * channel ** (1 / 2.4) - 0.055;
		return Math.round(Math.max(0, Math.min(1, encoded)) * 255)
			.toString(16)
			.padStart(2, '0');
	});

	if (match[4] !== undefined) {
		encodedRgb.push(Math.round(Math.max(0, Math.min(1, alpha)) * 255).toString(16).padStart(2, '0'));
	}

	return `#${encodedRgb.join('')}`.toUpperCase();
}

function replaceOklchColors(source) {
	return source.replace(SVG_OKLCH_PATTERN, (color) => oklchToSrgbHex(color));
}

function run(args) {
	if (args[0] === '--color' && args[1]) {
		process.stdout.write(oklchToSrgbHex(args[1]));
		return;
	}

	if (args[0] === '--svg' && args[1] && args[2]) {
		fs.writeFileSync(args[2], replaceOklchColors(fs.readFileSync(args[1], 'utf8')));
		return;
	}

	throw new Error('Usage: oklch-to-srgb.cjs --color <oklch-color> | --svg <input.svg> <output.svg>');
}

if (require.main === module) {
	try {
		run(process.argv.slice(2));
	} catch (error) {
		console.error(error.message);
		process.exitCode = 1;
	}
}

module.exports = { oklchToSrgbHex, replaceOklchColors };
