/** The paper of the card's sky and sea (MA-496, 1d): the rings round the low sun, the stars, and four sheets of water, each
 * nearer one with a longer swell. All worked out from the picture's place. */
import type { Place } from './place.ts';

const f = (n: number): number => Math.round(n * 10) / 10;

export interface Ring {
	r: number;
	/** How far it has gone from the sky's colour to the sun's, 0 to 100. */
	warm: number;
}
export function rings({ sun, width }: Place): Ring[] {
	const out: Ring[] = [];
	const far = Math.hypot(Math.max(sun.x, width - sun.x), sun.y) + 20;
	for (let r = far; r > sun.r * 1.5; r *= 0.79)
		out.push({ r: f(r), warm: Math.round(100 * Math.min(1, out.length / 7)) });
	return out;
}

/** The same stars every night: they come from a fixed seed. */
export function stars({ big, free, water }: Place): { x: number; y: number; r: number }[] {
	let seed = 7;
	const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	return Array.from({ length: big ? 34 : 16 }, () => ({
		x: f(next() * free),
		y: f(next() * water * 0.55),
		r: f(0.7 + next() * 1.1)
	}));
}

export interface Bed {
	/** Px under the water line. */
	y: number;
	/** The length of one swell, how high it is, and how far this sheet goes with the view. */
	wave: number;
	swell: number;
	goes: number;
	width: number;
	height: number;
	d: string;
}
const BEDS = {
	big: [
		[0, 44, 5, 0.42],
		[30, 62, 7, 0.58],
		[74, 88, 10, 0.78],
		[146, 120, 13, 1]
	],
	small: [
		[0, 34, 4, 0.42],
		[24, 48, 6, 0.58],
		[72, 72, 8, 0.78],
		[150, 96, 10, 1]
	]
} as const;

export function beds({ big, width, height, water }: Place): Bed[] {
	return BEDS[big ? 'big' : 'small'].map(([y, wave, swell, goes]) => {
		const tall = Math.max(20, height - water - y + 14);
		const times = Math.ceil((width + wave * 2) / wave);
		const one = `q${String(wave / 4)} ${String(-swell * 1.6)} ${String(wave / 2)} 0t${String(wave / 2)} 0`;
		return {
			y,
			wave,
			swell,
			goes,
			width: times * wave,
			height: tall,
			d: `M0 ${String(swell)}${one.repeat(times)}V${String(tall)}H0Z`
		};
	});
}

/** The sun, laid on each of the first three sheets: bars that get shorter as they come nearer. */
export function glints({ big, sun }: Place): { y: number; bars: { x: number; width: number }[] }[] {
	const down = big ? [11, 42, 90] : [9, 33, 82];
	return [
		[1.75, 1.3],
		[1.3, 0.86],
		[0.6, 0.34]
	].map((bars, i) => ({
		y: down[i] ?? 0,
		bars: bars.map((k, j) => ({ x: f(sun.r * (1.2 - k / 2) + (j ? sun.r * 0.1 : 0)), width: f(sun.r * k) }))
	}));
}

/** The line of ripples a raft of this width lies in. */
export function lap(width: number): string {
	return `M2 8${'q6-7 12 0t12 0'.repeat(Math.max(1, Math.round((width - 4) / 24)))}`;
}

/** The end of a log: eight cut sides, `r` across, round a middle. */
export function octagon(x: number, y: number, r: number): string {
	const at = [
		[-0.42, -1],
		[0.42, -1],
		[1, -0.42],
		[1, 0.42],
		[0.42, 1],
		[-0.42, 1],
		[-1, 0.42],
		[-1, -0.42]
	];
	return `M${at.map(([a = 0, b = 0]) => `${String(f(x + a * r))} ${String(f(y + b * r))}`).join('L')}Z`;
}
