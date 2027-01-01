/** The paint of the picture (MA-497), by day and by night, as plain colours: what `stuff.ts` mixes for the solids and what
 * the flat pictures are drawn with, so the two never part. No three.js here. */
import type { PaintStep, PaintTone } from './types.ts';

export interface Tint {
	/** The design token that holds it, where one does; read as the page has it. */
	token?: string;
	/** The same value, for a page without the tokens and for Node. */
	hex: string;
}

/** By day the five kinds, the ink and the glass are the app's own tokens. */
export const DAY: Record<PaintTone, Tint> = {
	c1: { token: '--mp-accent', hex: '#C2381F' },
	c2: { token: '--mp-chart-2', hex: '#2453C9' },
	c3: { token: '--mp-chart-3', hex: '#1D7A3E' },
	c4: { token: '--mp-chart-4', hex: '#8A5300' },
	c5: { token: '--mp-chart-5', hex: '#6B3FB8' },
	stone: { hex: '#4A5872' },
	sand: { hex: '#DCC9A6' },
	leaf: { hex: '#4C8C4A' },
	cream: { hex: '#FFF1E2' },
	ink: { token: '--mp-hero', hex: '#13213A' },
	glass: { hex: '#22355A' },
	gold: { hex: '#E0A43A' },
	water: { hex: '#5FB8C9' }
};

/** By night the kinds are the day's a step brighter, not the dark theme's tokens: those are pastels made for a thin mark
 * on navy, and a whole roof in them glares. */
export const NIGHT: Record<PaintTone, Tint> = {
	c1: { hex: '#D8492C' },
	c2: { hex: '#3F6FE0' },
	c3: { hex: '#2F9A57' },
	c4: { hex: '#B4761A' },
	c5: { hex: '#8156D2' },
	stone: { hex: '#8D99AE' },
	sand: { hex: '#3A4766' },
	leaf: { hex: '#3F8060' },
	cream: { hex: '#E9DDD6' },
	ink: { hex: '#0C1526' },
	glass: { hex: '#FFD27A' },
	gold: { token: '--mp-chart-4', hex: '#F6BC4F' },
	water: { hex: '#3F8FB0' }
};

/** A tone goes from its darkest to its palest: what it is mixed with, and how much of that. */
export const STEPS: Record<PaintStep, readonly [string, number]> = {
	dark: ['#0B1224', 0.42],
	deep: ['#0F1A33', 0.2],
	base: ['#FFFFFF', 0],
	lit: ['#FFE9D2', 0.2],
	pale: ['#FFF4E8', 0.48],
	wash: ['#FFF8F0', 0.74]
};

/** The navy of the app's own hero, a step lighter by night so that it stands clear: the credit card's. */
export const NAVY = { day: '#1C2E4D', night: '#40598C' } as const;
/** The white of a card, a door and a page, warm in both lights. */
export const WHITE = { day: '#FFFAF3', night: '#EFE7E4' } as const;

/* ---------- colours mixed as light is, the way three.js mixes them ---------- */

type Light = readonly [number, number, number];

function lightOf(hex: string): Light {
	const one = (i: number): number => {
		const v = parseInt(hex.slice(i, i + 2), 16) / 255;
		return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
	};
	return [one(1), one(3), one(5)];
}
function hexOf(light: Light): string {
	const one = (v: number): string => {
		const seen = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
		return Math.round(Math.max(0, Math.min(1, seen)) * 255)
			.toString(16)
			.padStart(2, '0');
	};
	return `#${light.map(one).join('')}`;
}

/** `much` of the way from one colour to another, both as #rrggbb. */
export function mixed(from: string, to: string, much: number): string {
	const [a, b] = [lightOf(from), lightOf(to)];
	return hexOf([a[0] + (b[0] - a[0]) * much, a[1] + (b[1] - a[1]) * much, a[2] + (b[2] - a[2]) * much]);
}

/** A colour at one of its steps, from its darkest to its palest. */
export function stepped(hex: string, step: PaintStep = 'base'): string {
	const [into, much] = STEPS[step];
	return much ? mixed(hex, into, much) : hex;
}
