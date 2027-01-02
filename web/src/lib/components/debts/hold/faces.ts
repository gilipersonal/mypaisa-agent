/** What is written on a held island (MA-505): the card's two faces, and the one day cut into a rock nobody has measured.
 * Each is laid out once and put down either on a canvas, for the 3D one, or as shapes, for the drawn one. The page says
 * the same words again for who cannot see them. */
import type { CardDraw, DebtDrawn } from '#lib/wealth/debt-drawn.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { maskedMoney } from '#lib/privacy/mask.ts';
import { PicPen } from '#lib/pictures/pen.ts';
import type { Shape } from '#lib/world/flat/pen.ts';
import { dayName } from '../card/days.ts';
import { knownOf, type Known } from '../known.ts';
import { written } from './letters.ts';

/* ---------- the words ---------- */

export interface FaceWords {
	head: string;
	/** An amount, or in its place a word. */
	figure: string;
	foot?: string;
	/** It is paid, or nothing is owed. */
	tick?: boolean;
	/** A word stands where the amount would: it is written smaller. */
	word?: boolean;
}
export interface CardWords {
	title: string;
	front: FaceWords;
	back: FaceWords | null;
}

function money(fig: Fig, hidden: boolean): string {
	if (hidden) return maskedMoney(fig.amount, fig.currency, true);
	return formatMoney(fig.amount, fig.currency, { whole: !/\.\d*[1-9]/.test(fig.amount) });
}

/** The first amount of its own sentence is what it stands at today; one that was closed has the last figure on its record. */
function frontOf(card: CardDraw, { over, value }: Known, hidden: boolean): FaceWords {
	if (over === 'left' && value) return { head: 'Last on record', figure: money(value, hidden) };
	const said = card.say.find((bit) => bit.fig)?.fig;
	if (card.state === 'credit' && said) return { head: 'In credit', figure: money(said, hidden), tick: true };
	if ((card.state === 'owed' || card.state === 'part') && said)
		return { head: 'Owed today', figure: money(said, hidden) };
	const none = card.statement?.fig;
	// where no currency is on record, nothing is a word
	const figure = none ? money({ amount: '0', currency: none.currency }, hidden) : 'Nothing';
	return { head: 'Owed today', figure, tick: true, ...(!none && { word: true }) };
}

/** What became of the statement, and whether nothing of it is left to pay. */
function footOf(
	{ state, statement }: CardDraw,
	{ bill }: Known,
	today: string,
	hidden: boolean
): Pick<FaceWords, 'foot' | 'tick'> {
	if (!statement) return {};
	const { paidDay, left, due } = statement;
	if (bill === 'nothing') return { foot: 'Nothing to pay', tick: true };
	if (bill === 'paid') return { foot: paidDay ? `Paid in full ${dayName(paidDay)}` : 'Paid in full', tick: true };
	const by = due ? `${due < today ? 'was due' : 'due'} ${dayName(due)}` : '';
	const part = left && (state === 'part' || bill === 'left') ? `${money(left, hidden)} left` : '';
	const foot = [part, by].filter(Boolean).join(', ');
	return foot ? { foot: foot.charAt(0).toUpperCase() + foot.slice(1) } : {};
}

export function cardWords(
	d: DebtDrawn,
	card: CardDraw,
	hidden: boolean,
	known: Known = knownOf({ drawn: { ...d, draw: card } })
): CardWords {
	const { statement } = card;
	return {
		title: d.title,
		front: frontOf(card, known, hidden),
		back: statement
			? {
					head: `Statement · ${dayName(statement.day)}`,
					figure: money(statement.fig, hidden),
					...footOf(card, known, d.today, hidden)
				}
			: null
	};
}

/* ---------- what they are put down on ---------- */

export type Point2 = readonly [number, number];
export interface WriteOptions {
	x: number;
	y: number;
	size: number;
	colour: string;
	/** Heavier and rounder: a figure. */
	heavy?: boolean;
	to?: 'left' | 'center';
	max?: number;
}
export interface Paper {
	fill: (colour: string, points: readonly Point2[], see?: number) => void;
	block: (colour: string, x: number, y: number, w: number, h: number, r: number) => void;
	line: (colour: string, points: readonly Point2[], wide: number) => void;
	/** A piece of a circle, its angles from the right and round by the foot. */
	arc: (colour: string, at: Point2, r: number, wide: number, from: number, to: number) => void;
	write: (text: string, o: WriteOptions) => void;
}

/** What a canvas is asked for; a test hands in its own. */
export type Ink2D = Pick<
	CanvasRenderingContext2D,
	| 'arc'
	| 'beginPath'
	| 'clearRect'
	| 'closePath'
	| 'fill'
	| 'fillStyle'
	| 'fillText'
	| 'font'
	| 'globalAlpha'
	| 'lineCap'
	| 'lineJoin'
	| 'lineTo'
	| 'lineWidth'
	| 'moveTo'
	| 'roundRect'
	| 'stroke'
	| 'strokeStyle'
	| 'textAlign'
	| 'textBaseline'
>;

const fontOf = (token: string): string =>
	getComputedStyle(document.body).getPropertyValue(token).trim() || 'sans-serif';
const fontFor = ({ heavy, size }: { heavy?: boolean; size: number }): string =>
	`${heavy ? '800' : '700'} ${String(size)}px ${fontOf(heavy ? '--mp-font-round' : '--mp-font')}`;

export function inkPaper(c: Ink2D, font = fontFor): Paper {
	const path = (points: readonly Point2[]): void => {
		c.beginPath();
		points.forEach(([x, y], i) => {
			if (i) c.lineTo(x, y);
			else c.moveTo(x, y);
		});
	};
	const pen = (colour: string, wide: number): void => {
		c.strokeStyle = colour;
		c.lineWidth = wide;
		c.lineCap = c.lineJoin = 'round';
	};
	return {
		fill(colour, points, see = 1) {
			path(points);
			c.closePath();
			c.fillStyle = colour;
			c.globalAlpha = see;
			c.fill();
			c.globalAlpha = 1;
		},
		block(colour, x, y, w, h, r) {
			c.beginPath();
			c.roundRect(x, y, w, h, r);
			c.fillStyle = colour;
			c.fill();
		},
		line(colour, points, wide) {
			pen(colour, wide);
			path(points);
			c.stroke();
		},
		arc(colour, [x, y], r, wide, from, to) {
			pen(colour, wide);
			c.beginPath();
			c.arc(x, y, r, from, to);
			c.stroke();
		},
		write(text, o) {
			c.fillStyle = o.colour;
			c.font = font(o);
			c.textAlign = o.to ?? 'left';
			c.textBaseline = 'alphabetic';
			c.fillText(text, o.x, o.y, o.max);
		}
	};
}

/** A canvas to write on; null where there is none. */
export function canvasPaper(
	wide: number,
	high: number
): { canvas: HTMLCanvasElement; paper: Paper; clear: () => void } | null {
	if (typeof document === 'undefined') return null;
	const canvas = document.createElement('canvas');
	canvas.width = wide;
	canvas.height = high;
	const c = canvas.getContext('2d');
	if (!c) return null;
	return {
		canvas,
		paper: inkPaper(c),
		clear: () => {
			c.clearRect(0, 0, wide, high);
		}
	};
}

/** A canvas does not wait for the page's letters: `then` writes it again once they are there. */
export function fontsIn(then: () => void): void {
	if (typeof document === 'undefined') return;
	const wanted = [true, false].map((heavy) => document.fonts.load(fontFor({ heavy, size: 40 }), '£0'));
	// without them the system's own letters stay
	Promise.all(wanted).then(then, () => undefined);
}

/** The same as shapes, in the same box. */
export function shapePaper(): { shapes: Shape[]; paper: Paper } {
	const shapes: Shape[] = [];
	const put = (tag: Shape['tag'], at: Shape['at']): void => {
		shapes.push({ tag, at, kids: [] });
	};
	const near = (n: number): string => String(Math.round(n * 10) / 10);
	const way = (points: readonly Point2[]): string =>
		points.map(([x, y], i) => `${i ? 'L' : 'M'}${near(x)} ${near(y)}`).join('');
	const pen = (colour: string, wide: number): Shape['at'] => ({
		fill: 'none',
		stroke: colour,
		'stroke-width': wide,
		'stroke-linecap': 'round',
		'stroke-linejoin': 'round'
	});
	const paper: Paper = {
		fill(colour, points, see = 1) {
			put('path', { d: `${way(points)}Z`, fill: colour, ...(see < 1 && { opacity: see }) });
		},
		block(colour, x, y, w, h, r) {
			put('rect', { x, y, width: w, height: h, rx: r, fill: colour });
		},
		line(colour, points, wide) {
			put('path', { d: way(points), ...pen(colour, wide) });
		},
		arc(colour, [x, y], r, wide, from, to) {
			const on = (a: number): string => `${near(x + Math.cos(a) * r)} ${near(y + Math.sin(a) * r)}`;
			const far = to - from > Math.PI ? 1 : 0;
			put('path', { d: `M${on(from)}A${near(r)} ${near(r)} 0 ${String(far)} 1 ${on(to)}`, ...pen(colour, wide) });
		},
		write(text, o) {
			const { heavy, size, ...rest } = o;
			// a capital is about seven tenths of its letters' size
			shapes.push(written(text, { ...rest, size: size * 0.71, thick: heavy ? 0.2 : 0.14 }));
		}
	};
	return { shapes, paper };
}

/* ---------- how they are laid out ---------- */

/** The size a face of the card is laid out at. */
export const FACE = { w: 1168, h: 736 } as const;

function facePaints(night: boolean) {
	const c = new PicPen({ tone: 'navy', night, small: false });
	return {
		navy: c.c('ink'),
		fold: c.mix('ink', 'c2', 0.2),
		blue: c.mix('ink', 'c2', 0.72),
		pale: c.mix('white', 'c2', 0.64),
		coral: c.mix('ink', 'c1', 0.82),
		lit: c.mix('white', 'c1', 0.7),
		white: c.c('white'),
		gold: c.c('gold'),
		green: c.mix('white', 'leaf', 0.62),
		mint: c.mix('white', 'leaf', 0.46),
		strip: c.mix('ink', 'ink-dark', 1)
	};
}
type FacePaints = ReturnType<typeof facePaints>;

/** Ink blue, and along its foot three ranges of folded paper: the card that stands on Debts. */
function ground(p: Paper, c: FacePaints, foot: number): void {
	const { w, h } = FACE;
	p.block(c.navy, 0, 0, w, h, 0);
	p.fill(c.fold, [
		[w * 0.5, 0],
		[w, 0],
		[w, h * 0.42]
	]);
	if (!foot) return;
	const y = h - foot;
	const at = (x: number, down: number): Point2 => [w * x, down >= 1 ? h : y + foot * down];
	p.fill(c.blue, [at(0, 1), at(0, 0.42), at(0.17, 0.12), at(0.36, 1)]);
	p.fill(c.pale, [at(0.17, 0.12), at(0.36, 1), at(0.2, 1)]);
	p.fill(c.coral, [at(0.2, 1), at(0.47, 0.34), at(0.74, 1)]);
	p.fill(c.lit, [at(0.47, 0.34), at(0.74, 1), at(0.52, 1)]);
	p.fill(c.blue, [at(0.55, 1), at(0.83, 0), at(1, 0.36), at(1, 1)]);
	p.fill(c.pale, [at(0.83, 0), at(1, 0.36), at(1, 1), at(0.88, 1)]);
}

function tick(p: Paper, c: FacePaints, x: number, y: number, r: number): void {
	p.arc(c.green, [x, y], r / 2, r, 0, Math.PI * 1.999);
	p.line(
		c.navy,
		[
			[x - r * 0.46, y + r * 0.02],
			[x - r * 0.13, y + r * 0.37],
			[x + r * 0.49, y - r * 0.38]
		],
		r * 0.23
	);
}

/** Its chip, and the sign for paying by touch. */
function chip(p: Paper, c: FacePaints): void {
	const [x, y] = [FACE.w - 214, 66];
	p.block(c.gold, x, y, 148, 112, 20);
	for (const across of [x, x + 100])
		p.line(
			c.navy,
			[
				[across, y + 56],
				[across + 48, y + 56]
			],
			5
		);
	for (const down of [x + 48, x + 100])
		p.line(
			c.navy,
			[
				[down, y],
				[down, y + 112]
			],
			5
		);
	for (let i = 0; i < 3; i++) p.arc(c.white, [FACE.w - 322, y + 56], 22 + i * 20, 9, -0.75, 0.75);
}

export function printFront(p: Paper, { title, front }: CardWords, night: boolean): void {
	const c = facePaints(night);
	ground(p, c, 196);
	p.write(title, { x: 66, y: 132, size: 84, colour: c.white, max: 700 });
	chip(p, c);
	p.write(front.head, { x: 72, y: 268, size: 62, colour: c.white });
	p.write(front.figure, {
		x: 60,
		y: 496,
		size: front.word ? 176 : 262,
		colour: c.white,
		heavy: true,
		max: front.tick ? 780 : FACE.w - 130
	});
	if (front.tick) tick(p, c, FACE.w - 190, 392, 92);
}

export function printBack(p: Paper, { back }: CardWords, night: boolean): void {
	const c = facePaints(night);
	const wide = FACE.w - 140;
	ground(p, c, 0);
	p.block(c.strip, 0, 56, FACE.w, 120, 0);
	if (!back) return;
	p.write(back.head, { x: 70, y: 292, size: 62, colour: c.white, max: wide });
	p.write(back.figure, { x: 60, y: 510, size: 226, colour: c.white, heavy: true, max: wide });
	p.fill(
		c.white,
		[
			[70, 562],
			[70 + wide, 562],
			[70 + wide, 566],
			[70, 566]
		],
		0.4
	);
	if (back.foot) p.write(back.foot, { x: 70, y: 654, size: 64, colour: back.tick ? c.mint : c.white, max: wide });
}

/** The size the day is laid out at. */
export const STONE = { w: 632, h: 236 } as const;
/** The one day it was read, cut into the stone and gilded, with a line under it. */
export function carve(p: Paper, day: string, night: boolean): void {
	const c = new PicPen({ tone: 'stone', night, small: false });
	const colour = c.c(night ? 'gold' : 'gold-lit');
	p.write(day, { x: STONE.w / 2, y: 148, size: 104, colour, heavy: true, to: 'center', max: 590 });
	p.block(colour, 62, 190, STONE.w - 124, 9, 4);
}
