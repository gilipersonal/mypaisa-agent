/* The day's light as the months go by (MA-504): seen in its colours, not in their numbers. */
import { describe, expect, it } from 'vitest';
import type { Rgb } from '../sky.ts';
import { groundCss, hourAt, litAt } from './hours.ts';
import { clothAt, clothCss, paintOf } from './hues.ts';
import { LOANS } from './testing.ts';

/** How light a colour looks, 0 to 1 (WCAG's relative luminance). */
function luminance(colour: Rgb): number {
	const [r = 0, g = 0, b = 0] = colour.map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: Rgb, b: Rgb): number => {
	const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (light + 0.05) / (dark + 0.05);
};
const apart = (a: Rgb, b: Rgb): number => Math.hypot(...a.map((v, i) => v - (b[i] ?? 0)));

describe('the hours', () => {
	it('MA-504: the light goes on from month to month, with no jump', () => {
		for (const night of [false, true])
			for (let t = 0; t < 1; t += 0.01) {
				const [a, b] = [hourAt(night, t), hourAt(night, t + 0.01)];
				a.sky.forEach((colour, i) => {
					expect(apart(colour, b.sky[i] ?? [9, 9, 9])).toBeLessThan(0.05);
				});
				expect(Math.abs(a.lamp - b.lamp)).toBeLessThan(0.05);
			}
	});
	it('MA-504: before today and after the last month it is as on those days', () => {
		expect(hourAt(false, -3)).toEqual(hourAt(false, 0));
		expect(hourAt(true, 7)).toEqual(hourAt(true, 1));
	});
	it('MA-504: the lamps are brightest on the day all is paid, and at night', () => {
		for (const t of [0, 0.3, 0.6, 0.9]) expect(hourAt(false, t).lamp).toBeLessThan(hourAt(false, 1).lamp);
		expect(hourAt(true, 0).lamp).toBe(1);
		expect(litAt(false, 1)).toEqual(litAt(true, 0));
		expect(litAt(false, 0.2)).not.toEqual(litAt(true, 0.2));
	});
	it('MA-504: night is dark over the house from the first month to the last', () => {
		for (const t of [0, 0.5, 1]) {
			expect(luminance(hourAt(true, t).sky[0])).toBeLessThan(0.03);
			expect(luminance(hourAt(false, t).sky[0])).toBeGreaterThan(0.3);
		}
	});
	it('MA-504: what stands in its place while it is fetched has the same sky', () => {
		expect(groundCss(true)).toContain('rgb(17,29,50)');
		expect(groundCss(false, 1)).not.toBe(groundCss(false));
	});
});

describe('the colours', () => {
	it('MA-504: a lit window stands out from a dark one, by day and by night', () => {
		for (const night of [false, true]) expect(contrast(litAt(night, 0.3), paintOf(night).glass)).toBeGreaterThan(4.5);
	});
	it('MA-504: each loan’s cloth is its own shade, and one after the ninth begins again', () => {
		for (const night of [false, true]) {
			const all = Array.from({ length: 9 }, (_, i) => clothAt(i, night));
			all.forEach((a, i) => {
				for (const b of all.slice(i + 1)) expect(apart(a, b)).toBeGreaterThan(0.04);
			});
			expect(clothAt(9, night)).toEqual(all[0]);
		}
	});
	it('MA-504: the page’s strip wears the very shades the cloth hangs in', () => {
		const shades = clothCss(LOANS, false);
		expect([...shades.keys()]).toEqual(['mortgage', 'home_loan', 'car']);
		expect(new Set(shades.values()).size).toBe(3);
		expect(shades.get('mortgage')).toMatch(/^rgb\(/);
	});
});
