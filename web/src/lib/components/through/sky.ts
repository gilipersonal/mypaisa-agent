/** What the sky over the island is at a place (MA-501): which hour and how much of it, where the sun stands, the stars that
 * are behind no word, the trees on the ground's edge. Pure: the component draws it. */
import { edgeOf } from './edge.ts';
import { clamp, soft } from './sums.ts';
import type { Box, Season } from './types.ts';

/** The seasons of the year, January first, as the northern hemisphere has them. */
export function seasonOf(month: number): Season {
	const at = (((month % 12) + 13) % 12) / 3;
	return at < 1 ? 'winter' : at < 2 ? 'spring' : at < 3 ? 'summer' : 'autumn';
}

/** How much of the dawn and of the evening lie over the noon, and how low the sun's colour is. */
export function lightAt(hour: number): { dawn: number; gold: number; low: number } {
	const [dawn, gold] = [1 - soft(hour / 0.36), soft((hour - 0.42) / 0.5)];
	return { dawn, gold, low: Math.max(gold, dawn * 0.5) };
}

/** The sky's hour for the light's (`Through.hour`), for a record of one date, whose sun a finger moves. */
export const skyHour = (light: number): number =>
	clamp(light < 0.12 ? (0.4 * (light + 0.35)) / 0.47 : 0.4 + (0.6 * (light - 0.12)) / 0.88, 0, 1);

/** It comes up on the left, stands over the island today, and goes down before the words, or across the page on a phone. */
export function sunAt(hour: number, w: number, h: number, beside: boolean): { x: number; y: number } {
	const t = clamp(hour, 0, 1);
	const up = (from: number, by: number): number => Math.sin(Math.PI * clamp(from + t * by, 0, 1));
	return beside
		? { x: w * (0.02 + 0.42 * t), y: h * 0.72 - up(0.05, 1.12) * h * 0.66 }
		: { x: w * (0.04 + 0.84 * t), y: h * 0.66 - up(0.04, 1.08) * h * 0.2 };
}

export interface Star {
	x: number;
	y: number;
	r: number;
	o: number;
}
const STARS: readonly Star[] = (() => {
	let die = 7;
	const next = (): number => {
		die = (die * 16807) % 2147483647;
		return die / 2147483647;
	};
	return Array.from({ length: 46 }, () => ({
		x: next(),
		y: next() * 0.52,
		r: 0.7 + next(),
		o: 0.4 + next() * 0.5
	}));
})();

/** None behind a word. */
export function starsIn(w: number, h: number, words: readonly Box[]): Star[] {
	return STARS.map((s) => ({ ...s, x: s.x * w, y: s.y * h })).filter(
		({ x, y }) => !words.some((b) => x > b.l - 10 && x < b.r + 10 && y > b.t - 8 && y < b.b + 8)
	);
}

export interface Tree {
	x: number;
	y: number;
	w: number;
	h: number;
	fir: boolean;
}
/** Where along the page, how large, and whether it is a fir. */
const TREES = [
	[0.026, 1.12, false],
	[0.062, 0.74, true],
	[0.106, 0.92, false],
	[0.946, 0.76, true],
	[0.976, 1.08, false]
] as const;

/** A few, cut from paper, at the two ends. Winter takes the leaves and leaves the firs. */
export function treesOf(season: Season, w: number): Tree[] {
	const edge = edgeOf(w);
	return TREES.map(([at, size, fir]) => ({
		x: w * at - 20,
		y: edge.at(w * at + 10) - 60 * size * 0.86,
		w: 44 * size,
		h: 60 * size,
		fir: fir || season === 'winter'
	}));
}

/** The sky is painted in the day's own colours and in the night's amber whatever the theme, so that a sky at night is the
 * day's made dark and not the dark theme's pastels: they are read inside an element that names the theme. */
const PAINTS = [
	['--thr-blue', '--mp-chart-2', 't-light'],
	['--thr-green', '--mp-chart-3', 't-light'],
	['--thr-amber', '--mp-chart-4', 't-light'],
	['--thr-plum', '--mp-chart-5', 't-light'],
	['--thr-gold', '--mp-pause', 't-dark']
] as const;

/** As a style: `--thr-blue:…`. Empty where there is no page; the stylesheet then has the theme's own. */
export function skyPaint(page: Document | undefined = typeof document === 'undefined' ? undefined : document): string {
	if (!page) return '';
	return PAINTS.flatMap(([name, token, theme]) => {
		const probe = page.createElement('i');
		probe.className = theme;
		probe.hidden = true;
		page.body.append(probe);
		const value = getComputedStyle(probe).getPropertyValue(token).trim();
		probe.remove();
		return value ? [`${name}:${value}`] : [];
	}).join(';');
}
