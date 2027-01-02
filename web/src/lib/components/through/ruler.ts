/** How the ruler of dates is laid out (MA-501, MA-505): what lies where along the edge of the ground, which words fit, and
 * which place a finger means. Pure: the component measures itself and draws this. */
import { along, edgeOf, type Edge } from './edge.ts';
import { clamp, mix } from './sums.ts';
import type { RulerMark, RulerProps } from './types.ts';

/** How far down the line lies in the middle, in px. */
export const LINE = 34;
/** A finger this near a mark means the mark. */
const SNAP = 13;
/** Marks nearer than this to each other run together into one bar. */
const TIGHT = 8;
/** Today's flag and its word need this much of the line beside it. */
const FLAG = 52;
/** What is kept clear on a phone for the two buttons at the ends. */
const ENDS = 60;

export interface RulerAsk extends Pick<RulerProps, 'max' | 'marks' | 'today'> {
	width: number;
	pad: number;
	roomy: boolean;
	scale?: RulerProps['scale'] | undefined;
	from?: number | undefined;
	to?: number | undefined;
	flows?: RulerProps['flows'] | undefined;
}

export interface Word {
	at: number;
	x: number;
	y: number;
	short: string;
	sub: string;
}
export interface RulerLay {
	edge: Edge;
	/** The ways, as SVG paths: what has gone, what is to come, the marks done and to come, the money in and out. */
	gone: string;
	ahead: string;
	done: string;
	next: string;
	/** The marks that stand too near each other to be told apart, as a tape measure has its small ones. Those to come stand
	 * over the line and not across it: a mark this small cannot be hollow. */
	fine: string;
	later: string;
	paid: string;
	out: string;
	flag: { d: string; x: number; y: number; end: boolean };
	words: readonly Word[];
	/** From a place to px, and back. */
	x: (place: number) => number;
	place: (x: number) => number;
	/** How far down the line lies at `x`. */
	y: (x: number) => number;
	/** The place a finger at `x` means, once it lets go. */
	snap: (place: number) => number;
}

/** Where a place lies on the line's own measure, and the place that lies there. */
function measures(scale: readonly number[] | undefined, max: number) {
	if (!scale || scale.length < 2) return { of: (p: number) => p, back: (v: number) => v };
	const at = (i: number): number => scale[clamp(i, 0, scale.length - 1)] ?? 0;
	return {
		of(p: number): number {
			const i = Math.floor(clamp(p, 0, max));
			return mix(at(i), at(i + 1), clamp(p, 0, max) - i);
		},
		back(v: number): number {
			const next = scale.findIndex((s) => s >= v);
			if (next <= 0) return next === 0 ? 0 : max;
			const [a, b] = [at(next - 1), at(next)];
			return next - 1 + (v - a) / (b - a || 1);
		}
	};
}

const wordy = (o: RulerAsk, m: RulerMark): { short: string; sub: string } => ({
	short: m.short ?? '',
	sub: o.roomy ? (m.sub ?? '') : ''
});

/** The heaviest first, and none so near another that the two touch. */
function wordsOf(o: RulerAsk, x: (p: number) => number, y: (x: number) => number): Word[] {
	const kept: (Word & { half: number })[] = [];
	const [wide, side] = o.roomy ? [3.7, 4] : [4, ENDS];
	for (const mark of o.marks.filter((m) => m.short).sort((a, b) => (b.weight ?? 1) - (a.weight ?? 1))) {
		const words = wordy(o, mark);
		const half = Math.max(words.short.length, words.sub.length) * wide;
		const middle = clamp(x(mark.at), half + side, Math.max(half + side, o.width - half - side));
		if (kept.some((k) => Math.abs(k.x - middle) < k.half + half + 12)) continue;
		kept.push({ at: mark.at, x: middle, y: y(middle) + 34, half, ...words });
	}
	return kept.sort((a, b) => a.at - b.at);
}

export function layRuler(o: RulerAsk): RulerLay {
	const edge = edgeOf(o.width);
	const { of, back } = measures(o.scale, o.max);
	const [start, end] = [o.from ?? of(0), Math.max(o.to ?? of(o.max), o.today)];
	const run = Math.max(1, o.width - 2 * o.pad);
	const on = (v: number): number => o.pad + (run * (v - start)) / (end - start || 1);
	const x = (place: number): number => on(of(clamp(place, 0, o.max)));
	const place = (px: number): number => clamp(back(start + ((px - o.pad) / run) * (end - start)), 0, o.max);
	const y = (px: number): number => LINE + edge.at(px);
	const mark = (px: number, a: number, b: number): string =>
		`M${px.toFixed(1)} ${(y(px) + a).toFixed(1)}v${String(b - a)}`;
	const words = wordsOf(o, x, y);
	// where the marks crowd, those with a word stand whole, and the first and the last; the others are small
	const places = o.marks.map((m) => x(m.at)).sort((a, b) => a - b);
	const crowds = (at: number): boolean => places.some((p) => p !== at && Math.abs(p - at) < TIGHT);
	const whole = new Set([0, o.max, ...words.map((w) => w.at)]);
	const small = (m: RulerMark): boolean => !whole.has(m.at) && crowds(x(m.at));
	const marks = (list: readonly RulerMark[], a = -8, b = 8): string => list.map((m) => mark(x(m.at), a, b)).join('');
	const flows = (out: boolean, a: number, b: number): string =>
		(o.flows ?? []).flatMap((f) => (Boolean(f.out) === out ? [mark(on(f.at), a, b)] : [])).join('');

	const today = on(clamp(o.today, start, end));
	const last = today > o.width - 100;
	const beside = y(today + (last ? -FLAG : FLAG));
	return {
		edge,
		x,
		place,
		y,
		gone: along(edge, LINE, on(start), today),
		ahead: on(end) > today + 1 ? along(edge, LINE, today, on(end)) : '',
		done: marks(o.marks.filter((m) => m.done && !small(m))),
		next: marks(o.marks.filter((m) => !m.done && !small(m))),
		fine: marks(
			o.marks.filter((m) => m.done && small(m)),
			-4,
			4
		),
		later: marks(
			o.marks.filter((m) => !m.done && small(m)),
			-10,
			-4
		),
		paid: o.roomy ? flows(false, 5, 11) : '',
		out: flows(true, -13, -2),
		flag: {
			d: `M${today.toFixed(1)} ${Math.min(y(today) - 30, beside - 31).toFixed(1)}V${y(today).toFixed(1)}`,
			x: today + (last ? -6 : 6),
			y: Math.min(y(today), beside) - 19,
			end: last
		},
		words,
		snap(at) {
			let [best, far] = [Math.round(at), SNAP];
			for (const m of o.marks) {
				const away = Math.abs(x(m.at) - x(at));
				if (away < far) [best, far] = [m.at, away];
			}
			return best;
		}
	};
}

/** Where a key takes it; null for a key that is not the ruler's. */
export function keyTo(key: string, at: number, max: number, jump: number): number | null {
	const here = Math.round(at);
	const to = new Map<string, number>([
		['ArrowRight', here + 1],
		['ArrowUp', here + 1],
		['ArrowLeft', here - 1],
		['ArrowDown', here - 1],
		['PageUp', here + jump],
		['PageDown', here - jump],
		['Home', 0],
		['End', max]
	]).get(key);
	return to === undefined ? null : clamp(to, 0, max);
}

/** What keys ask of it. While it is still on its way to where the last one sent it, for `way` ms, the next one counts from
 * there and not from wherever it has got to, so a key that is held or pressed fast loses nothing. */
export function keysOf(way: number): {
	to: (key: string, now: number, o: { at: number; max: number; jump: number }) => number | null;
	/** Something else has hold of it. */
	forget: () => void;
} {
	let last = { to: 0, until: Number.NEGATIVE_INFINITY };
	return {
		to(key, now, { at, max, jump }) {
			const to = keyTo(key, now < last.until ? last.to : at, max, jump);
			if (to !== null) last = { to, until: now + way };
			return to;
		},
		forget() {
			last = { to: 0, until: Number.NEGATIVE_INFINITY };
		}
	};
}

/** What a finger asks of it. A press goes where it lands. A drag is followed place by place, and comes to rest at the last
 * one it was over: what it turns may be slower than the finger, and would say another. */
export function fingerOf(slop: number): {
	/** False while another finger has it. */
	down: (id: number, x: number) => boolean;
	/** The place to follow it to; null while it may still be a press, or is not the finger that has it. */
	move: (id: number, x: number, place: number) => number | null;
	/** The last place of a drag, null of a press; undefined for another finger. */
	up: (id: number) => number | null | undefined;
} {
	let held: { id: number; x: number; place: number | null } | null = null;
	return {
		down(id, x) {
			if (held) return false;
			held = { id, x, place: null };
			return true;
		},
		move(id, x, place) {
			if (held?.id !== id || (held.place === null && Math.abs(x - held.x) < slop)) return null;
			held.place = place;
			return place;
		},
		up(id) {
			if (held?.id !== id) return undefined;
			const { place } = held;
			held = null;
			return place;
		}
	};
}
