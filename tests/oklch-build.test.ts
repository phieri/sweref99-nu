import { oklchToSrgbHex, replaceOklchColors } from '../scripts/oklch-to-srgb.cjs';

describe('OKLCH raster-build conversion', () => {
	it('preserves the app and icon palette in sRGB raster tools', () => {
		expect(oklchToSrgbHex('oklch(50.57829% 0.125899 244.461)')).toBe('#006AA7');
		expect(oklchToSrgbHex('oklch(86.42109% 0.176648 90.761)')).toBe('#FECC00');
		expect(oklchToSrgbHex('oklch(100% 0 0)')).toBe('#FFFFFF');
	});

	it('preserves alpha when converting colors in SVG input', () => {
		expect(oklchToSrgbHex('oklch(0% 0 0 / 40%)')).toBe('#00000066');
		expect(replaceOklchColors('<svg fill="oklch(0% 0 0)"/>')).toBe('<svg fill="#000000"/>');
	});
});
