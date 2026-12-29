/** The things on their islands drawn flat (MA-496): what is seen where there is no 3D, and for the moment before it is
 * here. Each is a list of strokes and fills on one plane; the paints are `isle.css`'s, made from the tokens, so a change
 * of theme needs nothing drawn again. 0, 0 is the middle of the turf, which is 208 wide; y goes down. */
import type { DebtWhat } from '../parts.ts';
import { hookOf } from './lens.ts';

/** A tone from its darkest to white, then what has a colour of its own. */
export type FlatPaint =
	| 'deep'
	| 'base'
	| 'lit'
	| 'pale'
	| 'white'
	| 'window'
	| 'ink'
	| 'sky'
	| 'cloud'
	| 'ring'
	| 'wood'
	| 'wet'
	| 'coral'
	| 'gold';

export interface FlatStroke {
	paint: FlatPaint;
	d: string;
	/** How thick the line is; a filled shape has none. */
	line?: number;
	dash?: string;
	/** Where it is laid: an svg transform. */
	at?: string;
}

/** The ring its chain hangs from is this far under the turf. */
const RING = 80;

/** The square a flat island is seen in: `[x, y, side]` in its own units. `tight` fills the square, for one that stands
 * still; else it stands where the 3D one stands, its ring in the same place. */
export function flatSquare(tight: boolean): readonly [number, number, number] {
	const side = tight ? 226 / 0.97 : 208 / 0.82;
	const down = tight ? 0.985 : hookOf('house').y;
	return [-side / 2, RING - down * side, side];
}

/** A path or a transform with numbers in it, each to two places. */
const d = (words: TemplateStringsArray, ...numbers: number[]): string =>
	words.reduce((said, word, i) => said + String(Number((numbers[i - 1] ?? 0).toFixed(2))) + word);

/** Puts strokes down one after the other, and knows how to draw what more than one thing has. */
function penOf(strokes: FlatStroke[]) {
	let at = '';
	const put = (stroke: FlatStroke): void => {
		strokes.push(at ? { ...stroke, at } : stroke);
	};
	const pen = {
		fill(paint: FlatPaint, path: string): void {
			put({ paint, d: path });
		},
		line(paint: FlatPaint, path: string, thick = 1, dash?: string): void {
			put({ paint, d: path, line: thick, ...(dash && { dash }) });
		},
		/** A box, its corners rounded by `r`. */
		box(paint: FlatPaint, x: number, y: number, w: number, h: number, r = 0): void {
			const c = Math.min(r, w / 2, h / 2);
			const [across, down] = [w - 2 * c, h - 2 * c];
			const turn = (dx: number, dy: number) => (c ? d`a${c} ${c} 0 0 1 ${dx * c} ${dy * c}` : '');
			pen.fill(
				paint,
				d`M${x + c} ${y}h${across}` +
					turn(1, 1) +
					d`v${down}` +
					turn(-1, 1) +
					d`h${-across}` +
					turn(-1, -1) +
					(c ? d`v${-down}` + turn(1, -1) : '') +
					'Z'
			);
		},
		oval(paint: FlatPaint, x: number, y: number, rx: number, ry = rx): void {
			pen.fill(paint, d`M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`);
		},
		within(transform: string, go: () => void): void {
			const before = at;
			at = `${at} ${transform}`.trim();
			go();
			at = before;
		},
		/** A wall that goes back to the right: inside, x runs along its depth and y up it. */
		side(x: number, y: number, go: () => void): void {
			pen.within(d`matrix(1 -0.42 0 1 ${x} ${y})`, go);
		},
		tree(x: number, y: number, size: number, dark: FlatPaint, light: FlatPaint): void {
			pen.within(d`translate(${x} ${y}) scale(${size})`, () => {
				pen.fill('deep', 'M-3 0 L-2 -20 L-9 -28 L-7 -30 L-1 -24 L0 -34 L3 -34 L2.5 -23 L9 -29 L10.5 -27 L3 -18 L4 0Z');
				pen.fill(
					dark,
					'M-24 -34 q-8 -12 4 -18 q0 -14 15 -14 q10 -9 20 0 q15 2 12 16 q9 10 -2 17 q-8 7 -19 2 q-9 7 -18 1 q-9 2 -12 -4Z'
				);
				pen.fill(light, 'M-19 -40 q-4 -9 5 -12 q1 -10 12 -9 q7 -5 13 0 q-9 2 -9 8 q-9 0 -9 8 q-7 -1 -12 5Z');
			});
		},
		bush(x: number, y: number, w: number, dark: FlatPaint, light: FlatPaint): void {
			pen.fill(
				dark,
				d`M${x - w} ${y}q-1 ${-0.7 * w} ${0.6 * w} ${-0.7 * w}q${0.3 * w} ${-0.5 * w} ${0.8 * w} ${-0.1 * w}q${0.7 * w} 0 ${0.6 * w} ${0.8 * w}Z`
			);
			pen.fill(
				light,
				d`M${x - 0.8 * w} ${y - 0.3 * w}q0 ${-0.4 * w} ${0.5 * w} ${-0.4 * w}q${-0.1 * w} ${0.3 * w} ${-0.5 * w} ${0.4 * w}Z`
			);
		},
		/** A window: its frame, its light, its sill, and its bars unless it is too small for them. */
		win(x: number, y: number, w: number, h: number, bars = true): void {
			pen.box('deep', x - 1.2, y - 1.2, w + 2.4, h + 2.4);
			pen.box('window', x, y, w, h);
			if (bars) pen.line('deep', d`M${x + w / 2} ${y}V${y + h}M${x} ${y + h * 0.45}H${x + w}`);
			pen.box('white', x - 2, y + h + 1, w + 4, 2);
		},
		rail(x: number, y: number, w: number, h: number, posts: number): void {
			for (let i = 0; i <= posts; i++) pen.line('deep', d`M${x + (w * i) / posts} ${y}v${h}`, 0.9);
			pen.line('deep', d`M${x - 1} ${y}h${w + 2}`, 1.8);
		},
		road(): void {
			pen.fill('base', 'M-102 -1 Q-60 -9 0 -9 T102 -1 Q80 12 0 14 Q-80 12 -102 -1Z');
			pen.line('white', 'M-86 7Q0 15 86 7', 1.8, '9 7');
		},
		wheel(x: number): void {
			pen.fill('deep', d`M${x - 17} -4q0 -17 17 -17t17 17Z`);
			pen.oval('ink', x, -5, 12.5);
			pen.oval('white', x, -5, 7.2);
			pen.oval('base', x, -5, 5);
			pen.line('white', d`M${x} -11v12M${x - 6} -5h12M${x - 4.2} -9.2l8.4 8.4M${x + 4.2} -9.2l-8.4 8.4`);
			pen.oval('white', x, -5, 1.8);
		}
	};
	return pen;
}
type Pen = ReturnType<typeof penOf>;

const THINGS: Record<DebtWhat, (pen: Pen) => void> = {
	house(pen) {
		// the far garden
		pen.tree(-86, -8, 0.95, 'base', 'lit');
		pen.tree(88, -10, 0.72, 'deep', 'base');
		// the main wing, its side wall and its roof
		pen.fill('lit', 'M58 1 L74 -6 L74 -56 L66 -80 L58 -50Z');
		pen.box('white', -10, -50, 68, 52);
		pen.fill('pale', 'M-10 -50H58V-44H-10Z');
		pen.side(58, 1, () => {
			pen.win(4, -38, 8, 13, false);
			pen.win(4, -17, 8, 11, false);
		});
		pen.fill('base', 'M-14 -47 L62 -47 L69 -83 L-4 -83Z');
		pen.line('deep', 'M-11 -55H63.6M-9 -64H65.5M-7 -73H67.5', 1.1);
		pen.fill('deep', 'M62 -47 L69 -83 L78 -57 L75 -54 L68.5 -75 L64 -44Z');
		pen.fill('deep', 'M-14 -47 H62 v3.5 H-14Z');
		// the chimney
		pen.fill('deep', 'M50 -98 l7 -3 v24 l-7 3Z');
		pen.box('lit', 38, -98, 12, 26);
		pen.box('base', 36, -102, 16, 5);
		pen.box('deep', 39, -108, 4, 6);
		pen.box('deep', 45, -108, 4, 6);
		pen.line('base', 'M38 -90h12M38 -84h12', 0.9);
		pen.win(8, -40, 15, 17);
		pen.win(33, -40, 15, 17);
		pen.win(33, -17, 17, 13);
		// the front gable
		pen.fill('lit', 'M-9 7 L0 3 L0 -56 L-9 -50Z');
		pen.fill('white', 'M-61 7 V-50 L-35 -89 L-9 -50 V7Z');
		pen.fill('pale', 'M-61 -47 L-35 -86 L-9 -47 V-50 L-35 -89 L-61 -50Z');
		pen.fill('base', 'M-35 -97 L-20 -102 L10 -56 L-4 -46Z');
		pen.line('deep', 'M-27 -85 L-13 -90M-19 -73 L-4 -79M-12 -60 L3 -67', 1.1);
		pen.fill('deep', 'M-35 -97 L-67 -48 L-62 -45 L-35 -87 L-8 -45 L-3 -48Z');
		pen.win(-45, -44, 20, 17);
		pen.line('deep', 'M-38.3 -44v17M-31.6 -44v17', 1);
		pen.oval('base', -35, -66, 5);
		pen.oval('window', -35, -66, 3.3);
		// the bay
		pen.fill('lit', 'M-56 -20 H-16 L-20 -26 H-52Z');
		pen.fill('deep', 'M-57 -20H-15v2.5H-57Z');
		pen.box('pale', -54, -17.5, 36, 22);
		for (const x of [-52, -41, -30]) {
			pen.box('window', x, -15, 9.5, 13);
			pen.line('deep', d`M${x} -15h9.5v13h-9.5Z`);
		}
		pen.box('white', -56, -1, 40, 3);
		// the door and its porch
		pen.fill('deep', 'M6 -26 L28 -26 L25 -31 H9Z');
		pen.box('base', 10, -24, 14, 26);
		pen.box('lit', 12.5, -21, 9, 8);
		pen.box('lit', 12.5, -10, 9, 9);
		pen.oval('white', 21, -9, 1.2);
		pen.box('pale', 7, 2, 20, 3);
		pen.box('white', 5, 5, 24, 3.5);
		pen.line('base', 'M7.5 -24V2M26.5 -24V2', 1.6);
		// the path, the hedge, the fence, the post box
		pen.fill('white', 'M7 8.5 H28 Q34 14 50 17 L26 20 Q14 14 7 8.5Z');
		pen.line('lit', 'M12 11.5h18M20 15h20', 1);
		pen.bush(-68, 9, 9, 'base', 'lit');
		pen.bush(-50, 14, 8, 'deep', 'base');
		pen.bush(-30, 16, 8, 'base', 'lit');
		pen.bush(-10, 17, 7, 'deep', 'base');
		pen.line('deep', 'M46 9 H92', 1.5);
		pen.line('deep', 'M46 3 H92', 1.5);
		for (let i = 0; i < 9; i++) pen.fill('white', d`M${46 + i * 5.5} 12v-13l1.7 -2.5l1.7 2.5v13Z`);
		pen.line('deep', 'M37 17V2', 2);
		pen.fill('base', 'M31 3 v-5 q0 -4 4 -4h7v9Z');
		pen.box('white', 33, -2, 5, 1.5);
		// washing on a line, at the side of the house
		pen.line('deep', 'M66 -4V-26M96 -6V-25M66 -25Q81 -20 96 -24', 1.1);
		pen.fill('white', 'M71 -23.5l7 1.5v11l-7 -1.5Z');
		pen.fill('lit', 'M81 -21.5h8v7h-8Z');
	},
	flats(pen) {
		pen.tree(-82, 0, 0.82, 'deep', 'base');
		pen.box('pale', -48, -112, 74, 118);
		pen.side(26, 6, () => {
			pen.box('base', 0, -118, 30, 118);
			for (let f = 0; f < 5; f++) {
				pen.box('window', 5, -112 + f * 21, 7, 11);
				pen.box('window', 17, -112 + f * 21, 7, 11);
				pen.line('deep', d`M0 ${-97 + f * 21}h30`, 1);
			}
		});
		pen.fill('lit', 'M-48 -112 L-18 -124.6 H56 L26 -112Z');
		pen.box('white', -50, -115, 78, 5);
		pen.fill('deep', 'M28 -115 L58 -127.6 V-122.6 L28 -110Z');
		// the tank, the dish
		pen.box('base', -8, -138, 20, 17, 2);
		pen.oval('lit', 2, -138, 10, 3);
		pen.line('deep', 'M-5 -121v5M9 -121v4', 2);
		pen.line('deep', 'M34 -120v-12', 1.6);
		pen.fill('white', 'M29 -138 q10 -2 12 8 q-9 1 -12 -8Z');
		for (let f = 0; f < 5; f++) {
			const y = -108 + f * 21;
			pen.box('deep', -44, y, 30, 15);
			pen.box('window', -42, y + 1.5, 12, 13.5);
			pen.box('lit', -29, y + 1.5, 13, 13.5);
			pen.box('white', -46, y + 14, 34, 3.5);
			pen.rail(-45, y + 7, 32, 8, 8);
			pen.win(-6, y + 2, 11, 10, false);
			pen.win(11, y + 2, 11, 10, false);
		}
		pen.box('white', -48, -3, 74, 9);
		pen.fill('deep', 'M-8 6v-14h15v14Z');
		pen.box('window', -6, -6, 5, 12);
		pen.box('window', 1, -6, 4.5, 12);
		pen.fill('base', 'M-14 -8 H12 L16 -13 H-10Z');
		pen.fill('white', 'M-9 6 H8 L18 16 H-16Z');
		pen.box('white', -78, 5, 58, 7);
		pen.line('base', 'M-78 5h58M-70 5v7M-60 5v7M-50 5v7M-40 5v7M-30 5v7', 1);
		pen.bush(66, 10, 11, 'deep', 'base');
		pen.bush(84, 5, 8, 'base', 'lit');
		pen.bush(44, 14, 8, 'base', 'lit');
		pen.line('deep', 'M60 12V-28q0 -5 6 -5h4', 1.8);
		pen.fill('window', 'M67 -34h9l-2 4h-5Z');
	},
	frame(pen) {
		// the lake the flat will look at
		pen.oval('base', 70, 3, 32, 9);
		pen.oval('white', 70, 3, 29, 7.2);
		pen.line('lit', 'M52 1h16M66 5h22M78 0h10', 1.3);
		pen.line('deep', 'M97 4l3 -13M93 6l1 -15M101 4l4 -9', 1.2);
		// the crane behind
		pen.line('deep', 'M44 -4 V-128M52 -6V-128', 1.6);
		pen.line('deep', 'M44 -8l8 -10l-8 -10l8 -10l-8 -10l8 -10l-8 -10l8 -10l-8 -10l8 -10l-8 -10l8 -10l-8 -10', 0.9);
		pen.fill('base', 'M41 -134h14v9h-14Z');
		pen.fill('white', 'M50 -132h5v5h-5Z');
		pen.line('deep', 'M-74 -132H86M-74 -127H42', 1.5);
		pen.line('deep', 'M-74 -132l8 5l8 -5l8 5l8 -5l8 5l8 -5l8 5l8 -5l8 5l8 -5l8 5l8 -5l8 5l8 -5', 0.8);
		pen.line('deep', 'M48 -134L48 -144L-50 -132M48 -144L82 -132', 1);
		pen.box('deep', 72, -132, 13, 11);
		pen.line('deep', 'M-62 -127V-104', 1);
		pen.line('deep', 'M-62 -104l-9 7M-62 -104l9 7', 1);
		pen.box('base', -74, -97, 24, 6);
		// the frame: two floors walled, three still open
		pen.box('pale', -40, -36, 68, 42);
		pen.side(28, 6, () => {
			pen.box('base', 0, -42, 26, 42);
			pen.box('deep', 6, -36, 12, 11);
			pen.box('deep', 6, -15, 12, 11);
		});
		for (const y of [-15, -36, -57, -78, -99]) {
			pen.fill('lit', d`M-43 ${y}L-17 ${y - 11}H57L31 ${y}Z`);
			pen.box('white', -43, y, 74, 4);
			pen.fill('deep', d`M31 ${y}L57 ${y - 11}v4L31 ${y + 4}Z`);
			if (y < -50) for (const x of [-40, -18, 4, 25]) pen.box('base', x, y + 4, 4.5, 17);
		}
		pen.line('deep', 'M-38 -99v-9M-34 -99v-7M-16 -99v-9M-12 -99v-7M6 -99v-9M10 -99v-7M27 -99v-9', 1.2);
		for (const x of [-34, -13, 8]) {
			pen.box('deep', x, -31, 13, 13);
			pen.box('deep', x, -9, 13, 11);
		}
		// the scaffolding
		for (const x of [-52, -30, -8, 14, 36]) pen.line('deep', d`M${x} 12V-90`, 1.5);
		for (const y of [-12, -34, -56, -78]) pen.line('deep', d`M-55 ${y}H40`, 1.5);
		for (const y of [-34, -78]) pen.line('deep', d`M-52 ${y + 22}L-30 ${y}M14 ${y + 22}L36 ${y}`, 0.9);
		for (const y of [-12, -56]) pen.line('deep', d`M-30 ${y + 22}L-8 ${y}M-52 ${y}l22 22`, 0.9);
		for (const y of [-12, -34, -56]) {
			pen.box('lit', -54, y - 2.5, 92, 2.5);
		}
		// a hoarding and a pile of bricks
		pen.box('white', -92, -8, 34, 15);
		pen.line('base', 'M-92 -8h34v15h-34Z', 1.4);
		pen.line('lit', 'M-87 -3h24M-87 2h16', 1.5);
		pen.line('deep', 'M-88 7v6M-62 7v6', 1.6);
		for (const r of [0, 1, 2]) {
			for (let i = 0; i < 4 - r; i++) pen.box('base', 8 + r * 4 + i * 8, 11 - r * 4, 7, 3.2);
		}
	},
	tower(pen) {
		// an old block with a banyan beside it
		pen.box('pale', -72, -74, 92, 80);
		pen.side(20, 6, () => {
			pen.box('base', 0, -80, 26, 80);
			for (const f of [0, 1, 2]) {
				pen.fill('window', d`M8 ${-58 + f * 26}v-10q5 -8 10 0v10Z`);
			}
		});
		pen.fill('lit', 'M-72 -74 L-46 -85 H46 L20 -74Z');
		pen.box('white', -76, -79, 100, 6);
		pen.fill('deep', 'M24 -79 L50 -90 V-84 L24 -73Z');
		pen.fill('white', 'M-46 -79 q0 -14 20 -16 q20 2 20 16Z');
		pen.line('base', 'M-46 -79q0 -14 20 -16q20 2 20 16', 1.6);
		pen.oval('base', -26, -86, 4.5);
		for (const x of [-74, -60, 8, 20]) {
			pen.fill('white', d`M${x} -79v-6h4v6Z`);
		}
		for (const f of [0, 1, 2]) {
			const y = -70 + f * 26;
			for (let i = 0; i < 4; i++) {
				const x = -69 + i * 22;
				pen.fill('deep', d`M${x} ${y + 20}v-11q9.5 -13 19 0v11Z`);
				pen.fill('window', d`M${x + 5} ${y + 20}v-9q4.5 -6 9 0v9Z`);
				if (f < 2) pen.rail(x, y + 13, 19, 7, 6);
			}
			pen.box('white', -74, y + 20, 96, 3.5);
		}
		pen.box('lit', -40, 4, 26, 4);
		pen.box('white', -44, 8, 34, 4);
		// the banyan: its roots come down from its branches
		pen.fill('deep', 'M58 8 q4 -20 0 -34 l-12 -14 l4 -2 l12 10 l2 -20 h5 l0 18 l14 -12 l3 3 l-13 16 q-2 18 4 35Z');
		pen.line('deep', 'M44 6V-34M50 9V-30M84 5V-34M92 3V-32M98 1V-36M78 9V-30', 1.5);
		pen.fill(
			'base',
			'M34 -34 q-8 -12 4 -20 q-1 -16 15 -18 q6 -13 21 -8 q16 -4 19 9 q15 3 12 18 q10 10 0 19 q-9 8 -18 2 q-9 7 -19 1 q-10 6 -18 0 q-10 4 -16 -3Z'
		);
		pen.fill('lit', 'M38 -42 q-4 -9 6 -14 q0 -13 13 -14 q6 -9 17 -5 q-6 4 -6 10 q-11 0 -12 10 q-12 0 -18 13Z');
		pen.bush(-86, 8, 9, 'deep', 'base');
	},
	car(pen) {
		pen.road();
		pen.line('deep', 'M-82 0V-66q0 -8 9 -8h8', 2.4);
		pen.fill('window', 'M-68 -76h14l-3 6h-8Z');
		pen.tree(84, -6, 0.86, 'base', 'lit');
		pen.oval('deep', 2, 4, 66, 5);
		pen.fill('deep', 'M-62 -4 h124 v5 h-124Z');
		pen.fill(
			'base',
			'M-64 -4 L-66 -25 Q-66 -34 -58 -37 L-52 -39 Q-44 -64 -26 -66 L12 -66 Q26 -65 41 -42 L58 -37 Q68 -33 68 -22 V-8 Q68 -4 63 -4Z'
		);
		pen.fill('lit', 'M-52 -39 Q-44 -64 -26 -66 L12 -66 Q17 -65.6 22 -62 L-22 -61 Q-38 -59 -45 -39Z');
		pen.fill('deep', 'M-44 -40 Q-38 -59 -24 -60 L-6 -60 V-40Z');
		pen.fill('deep', 'M-1 -60 H12 Q22 -59 33 -41 L31 -40 H-1Z');
		pen.fill('window', 'M-41 -42 Q-36 -57 -24 -58 L-13 -58 L-21 -42Z');
		pen.fill('window', 'M2 -58 H11 Q14 -58 17 -55 L11 -42 H2Z');
		pen.line('deep', 'M-6 -39V-7M33 -40 Q30 -20 32 -10M-46 -30H64', 1.2);
		pen.box('white', -20, -35, 9, 2.4, 1);
		pen.box('white', 14, -35, 9, 2.4, 1);
		pen.fill('white', 'M58 -33 q9 2 9 9 h-9Z');
		pen.fill('white', 'M-65 -30 h6 v8 h-7Z');
		pen.fill('white', 'M50 -14h17v3h-17Z');
		pen.fill('lit', 'M30 -43 l7 -5 l3 1 v5Z');
		pen.wheel(-38);
		pen.wheel(42);
	},
	van(pen) {
		pen.road();
		pen.tree(-84, -6, 0.8, 'deep', 'base');
		pen.line('deep', 'M88 2V-44', 2.4);
		pen.fill('white', 'M76 -60h24v15h-24Z');
		pen.line('deep', 'M76 -60h24v15h-24Z', 1.6);
		pen.line('base', 'M81 -52.5h12M89 -56l4 3.5l-4 3.5', 1.8);
		pen.oval('deep', 0, 4, 74, 5);
		pen.fill('deep', 'M-68 -4 h136 v5 h-136Z');
		pen.fill(
			'white',
			'M-70 -4 V-40 Q-70 -62 -58 -64 L10 -64 Q18 -64 24 -57 L38 -41 L62 -37 Q72 -34 72 -22 V-8 Q72 -4 67 -4Z'
		);
		pen.fill('base', 'M-70 -4 V-27 H72 V-8 Q72 -4 67 -4Z');
		pen.fill('deep', 'M-65 -41 V-46 Q-64 -58 -56 -59 H-40 V-41Z');
		pen.fill('deep', 'M-36 -59 H-14 V-41 H-36Z');
		pen.fill('deep', 'M-10 -59 H9 Q15 -59 20 -53 L30 -41 H-10Z');
		pen.fill('window', 'M-62 -43 V-46 Q-61 -56 -55 -57 H-49 L-55 -43Z');
		pen.fill('window', 'M-34 -57 H-24 L-30 -43 H-34Z');
		pen.fill('window', 'M-8 -57 H4 L-2 -43 H-8Z');
		pen.line('deep', 'M-62 -69H4M-58 -69v5M0 -69v5', 2);
		pen.box('base', -48, -83, 40, 14, 3);
		pen.line('deep', 'M-48 -76h40M-38 -83v14M-18 -83v14', 1.2);
		pen.line('deep', 'M-38 -40V-7M-12 -40V-7M33 -40Q29 -22 31 -9', 1.2);
		pen.box('deep', -33, -35, 9, 2.4, 1);
		pen.box('deep', -7, -35, 9, 2.4, 1);
		pen.fill('window', 'M63 -34q8 2 8.5 9h-8.5Z');
		pen.box('deep', -70, -38, 5, 10);
		pen.box('white', 56, -14, 16, 3);
		pen.wheel(-42);
		pen.wheel(46);
	},
	phone(pen) {
		pen.tree(80, -8, 0.72, 'deep', 'base');
		// the handset stands like a house, and its screen is a hole into another sky
		pen.fill('deep', 'M32 -124 q8 0 12 -4 q8 2 8 10 V-10 q0 8 -8 10 L26 9Z');
		pen.box('base', -38, -124, 74, 132, 11);
		pen.box('deep', -34, -120, 66, 124, 8);
		pen.box('sky', -31.5, -117.5, 61, 119, 6);
		pen.fill('cloud', 'M-24 -76 q-2 -8 7 -9 q2 -9 12 -7 q8 -6 13 3 q9 0 8 8 q4 1 3 5Z');
		pen.fill('cloud', 'M-6 -46 q0 -7 7 -7 q3 -7 11 -4 q7 0 7 6 q5 0 5 5Z');
		pen.fill('lit', 'M-31.5 -18 Q-14 -32 4 -20 T29.5 -24 V-4 q0 5.5 -6 5.5 H-25.5 q-6 0 -6 -6Z');
		pen.fill('base', 'M-31.5 -8 Q-10 -18 8 -8 T29.5 -10 V-4 q0 5.5 -6 5.5 H-25.5 q-6 0 -6 -6Z');
		pen.box('white', 4, -30, 9, 11);
		pen.fill('deep', 'M2 -30l6.5 -6l6.5 6Z');
		pen.box('deep', -11, -114, 21, 5.5, 2.7);
		pen.box('white', -12, -5, 23, 2.2, 1.1);
		// a ladder up to it, a gate out of it
		pen.line('deep', 'M-76 13 L-42 -66M-66 14 L-34 -62', 2.2);
		for (let i = 1; i < 9; i++)
			pen.line('deep', d`M${-76 + i * 3.78} ${13 - i * 8.78}L${-66 + i * 3.56} ${14 - i * 8.44}`, 1.6);
		pen.bush(62, 10, 10, 'base', 'lit');
		pen.bush(-86, 6, 8, 'deep', 'base');
		pen.fill('white', 'M-22 8 H20 L30 17 H-32Z');
	},
	letter(pen) {
		pen.bush(-86, 4, 9, 'deep', 'base');
		// a signed letter as big as a house, out of its envelope
		pen.fill('deep', 'M54 -52 L68 -58 V-2 L54 8Z');
		pen.fill('base', 'M-66 -52 L-6 -92 L54 -52Z');
		pen.fill('deep', 'M-62 -52H50V0H-62Z');
		pen.fill('lit', 'M42 -126 l8 -4 v80 l-8 6Z');
		pen.fill('white', 'M-54 -126 H42 V-30 H-54Z');
		pen.fill('pale', 'M42 -126 V-112 L28 -126Z');
		pen.fill('lit', 'M28 -126 L42 -112 H28Z');
		pen.line('base', 'M-46 -117h30M-46 -110h22', 2.4);
		pen.line('lit', 'M-46 -99H32M-46 -92H34M-46 -85H28M-46 -78H33M-46 -71H12', 1.8);
		pen.line('deep', 'M-10 -58 q6 -14 10 -6 q2 6 -5 9 q8 -10 13 -6 q-1 6 4 3 q4 -8 8 -4 q0 6 5 3 q7 -6 13 -2', 2);
		pen.line('base', 'M-12 -52H36', 1);
		pen.fill('pale', 'M-66 -52 L-6 -14 L54 -52 V8 H-66Z');
		pen.fill('lit', 'M-66 8 L-16 -26 L-6 -20 L4 -26 L54 8Z');
		pen.line('base', 'M-66 -52 L-6 -14 L54 -52M-66 8L-17 -26M54 8L5 -26', 1.6);
		pen.fill('base', 'M-6 -24 q8 -1 8 5 q5 4 0 9 q-3 7 -9 4 q-8 1 -8 -6 q-4 -6 1 -9 q3 -5 8 -3Z');
		pen.line('white', 'M-9 -11 l3 -8 l3 8M-10 -14h8', 1.3);
		// the pen that signed it, planted like a mast
		pen.within('rotate(9 82 6)', () => {
			pen.fill('deep', 'M78 -14 L82 8 L86 -14Z');
			pen.box('white', 77, -20, 10, 7);
			pen.box('base', 76, -74, 12, 54, 2);
			pen.box('deep', 76, -80, 12, 7);
			pen.fill('lit', 'M77 -72h3v50h-3Z');
			pen.box('base', 77, -102, 10, 22, 4);
			pen.line('deep', 'M89 -98V-70', 2);
		});
	},
	door(pen) {
		// a door with no house: it opens on sky
		pen.fill('deep', 'M-46 -119 H38 L50 -124 V-2 L34 6 H-42Z');
		pen.box('lit', -44, -112, 76, 118);
		pen.box('white', -50, -121, 88, 10);
		pen.box('base', -47, -112, 82, 3.5);
		pen.fill('white', 'M-22 -121 L-6 -134 L10 -121Z');
		pen.line('base', 'M-22 -121 L-6 -134 L10 -121Z', 1.5);
		pen.box('deep', -34, -102, 56, 108);
		pen.box('sky', -31, -99, 50, 104);
		pen.fill('cloud', 'M-26 -62 q-1 -8 7 -8 q3 -9 12 -6 q8 -4 11 4 q8 0 8 7 q3 0 3 3Z');
		pen.fill('cloud', 'M-31 -24 q3 -9 11 -6 q5 -8 14 -3 q9 -3 11 5 q8 -1 14 4 V5 H-31Z');
		pen.line('deep', 'M-44 -30h7M-44 -80h7M26 -30h6M26 -80h6', 1);
		// the leaf, open towards us
		pen.fill('deep', 'M19 -99 L60 -112 V22 L56 22 L19 5Z');
		pen.fill('base', 'M19 -99 L56 -110 V22 L19 5Z');
		pen.fill('lit', 'M25 -90 L49 -97 V-54 L25 -52Z');
		pen.fill('lit', 'M25 -43 L49 -43 V8 L25 -1Z');
		pen.fill('base', 'M29 -84 L45 -89 V-60 L29 -58Z');
		pen.fill('base', 'M29 -37 L45 -37 V1 L29 -5Z');
		pen.oval('white', 51, -45, 2.6, 3.4);
		// two steps, a mat, two pots
		pen.fill('white', 'M-36 5 H22 L26 11 H-40Z');
		pen.fill('pale', 'M-40 11 H26 V14 H-40Z');
		pen.fill('white', 'M-44 14 H30 L34 19 H-48Z');
		for (const x of [-72, 84]) {
			pen.within(d`translate(${x} ${x > 0 ? 6 : 8})`, () => {
				pen.fill('base', 'M-9 -14h18l-3 14h-12Z');
				pen.box('deep', -10.5, -16, 21, 4);
				pen.line('deep', 'M0 -16V-34', 2);
				pen.oval('deep', 0, -40, 12);
				pen.oval('base', -2, -42, 9);
				pen.oval('deep', 0, -58, 8);
				pen.oval('base', -1.5, -59.5, 5.5);
			});
		}
	},
	raft(pen) {
		for (const i of [0, 1, 2, 3]) {
			pen.box(i % 2 ? 'wet' : 'wood', -98 + i * 3, 24 + i * 7, 192, 9, 4.5);
		}
		pen.box('wet', -66, 20, 9, 34, 2);
		pen.box('wet', 56, 20, 9, 34, 2);
		pen.within('rotate(-4 0 20)', () => {
			pen.box('base', -72, -76, 148, 96, 9);
			pen.fill('lit', 'M-72 -26 Q-40 -44 -6 -28 T76 -40 V11 q0 9 -9 9 H-63 q-9 0 -9 -9Z');
			pen.fill('coral', 'M-72 0 Q-36 -14 4 0 T76 -6 V11 q0 9 -9 9 H-63 q-9 0 -9 -9Z');
			pen.box('gold', -58, -60, 24, 18, 4);
			pen.line('white', 'M-24 -57q6 6 0 12M-18 -60q9 9 0 18M-12 -63q12 12 0 24', 2.4);
		});
		pen.box('wet', -92, -34, 9, 76, 4);
		pen.box('coral', -94, -38, 13, 7, 3);
		pen.line('white', 'M-92 -12h9M-92 -8h9M-88 -10Q-80 10 -62 22', 2.6);
	},
	parcel(pen) {
		pen.tree(82, -6, 0.8, 'deep', 'base');
		pen.fill('lit', 'M46 -78 L70 -88 V-6 L46 6Z');
		pen.box('pale', -62, -78, 108, 86, 2);
		pen.fill('white', 'M-62 -78 L-38 -88 H70 L46 -78Z');
		pen.box('base', -18, -78, 18, 86);
		pen.fill('base', 'M-18 -78 L6 -88 H24 L0 -78Z');
		pen.box('white', 10, -28, 28, 22, 2);
		pen.line('base', 'M15 -20h18M15 -14h12', 2);
		pen.box('base', -44, -122, 66, 38, 2);
		pen.fill('deep', 'M22 -122 L38 -129 V-92 L22 -84Z');
		pen.fill('lit', 'M-44 -122 L-28 -129 H38 L22 -122Z');
		pen.box('white', -16, -122, 9, 38);
		pen.line('white', 'M-12 -124q-18 -16 -20 -4q2 8 20 4q18 -16 20 -4q-2 8 -20 4', 3);
		pen.bush(-84, 6, 9, 'deep', 'base');
	}
};

/** The rock under the turf: lit from the left, darker to the right, never twice the same. */
function rock(pen: Pen, seed: number): void {
	let s = seed * 9301 + 49297;
	const about = (most: number): number => {
		s = (s * 9301 + 49297) % 233280;
		return (s / 233280 - 0.5) * 2 * most;
	};
	/* The flank as drawn, each corner but the first and the last a little off its place. */
	const flank = (corners: readonly (readonly [number, number])[]): string[] =>
		corners.map(([x, y], i) => (i && i < corners.length - 1 ? d`${x + about(4)} ${y + about(3)}` : d`${x} ${y}`));
	const [l0 = '', l1 = '', l2 = '', l3 = '', l4 = '', l5 = '', l6 = '', ...left] = flank([
		[-101, 3],
		[-93, 17],
		[-78, 21],
		[-70, 35],
		[-53, 40],
		[-45, 53],
		[-28, 57],
		[-18, 68],
		[0, 70]
	]);
	const right = flank([
		[101, 3],
		[95, 15],
		[80, 23],
		[67, 32],
		[56, 43],
		[40, 49],
		[30, 60],
		[14, 66],
		[0, 70]
	]);
	const [, , r2 = '', r3 = '', , r5 = '', r6 = ''] = right;
	const back = right.toReversed().join('L');
	const spine = [18, 26, 12, 16, 2].map((x, i) => d`${x + about(7)} ${12 * (i + 1)}`).join('L');
	pen.fill('base', `M${[l0, l1, l2, l3, l4, l5, l6, ...left].join('L')}L${back}Z`);
	pen.fill('deep', `M30 4L${spine}L${back}Z`);
	pen.fill('lit', `M${l0}L${l1}L${l2}L-60 12Z`);
	pen.fill('lit', `M-52 14L${l3}L${l4}L-34 26Z`);
	pen.fill('lit', `M-28 34L${l5}L${l6}L-14 46Z`);
	pen.fill('base', `M58 12L${r2}L${r3}L44 26Z`);
	pen.fill('base', `M34 34L${r5}L${r6}L22 46Z`);
	pen.line('deep', 'M-44 16l10 9l-4 11l12 9M-8 14l6 12l-7 9l5 13M-76 12l9 7', 1.2);
	pen.line('deep', 'M-88 14q-5 12 1 22M-58 32q-4 10 2 19M72 26q5 10 -1 19M90 14q4 8 0 15M20 58q4 8 1 14', 1.3);
	pen.fill('base', d`M${-70 + about(6)} 56l9 -3l4 7l-8 4Z`);
	pen.fill('deep', d`M${56 + about(6)} 62l7 -4l6 5l-5 6l-7 -2Z`);
	pen.fill('base', d`M${-36 + about(6)} 72l5 -2l2 4l-5 2Z`);
	pen.line('deep', 'M0 68v4', 5);
	pen.line('ring', 'M-4 75a4 4 0 1 0 8 0a4 4 0 1 0 -8 0', 2.4);
}

function turf(pen: Pen): void {
	pen.fill('pale', 'M-105 1 C-104 -13 -58 -20 0 -20 C58 -20 104 -13 105 1 C104 11 66 21 0 21 C-66 21 -104 11 -105 1Z');
	const rim = [101, 92, 84, 73, 62, 52, 40, 29, 17, 6, -6, -18, -28, -41, -51, -63, -73, -84, -93, -101];
	/* Turf that hangs over the rock in tongues, a long one after each short one. */
	const fringe = rim.map((x, i) => d`L${x} ${21 * Math.sqrt(Math.max(0, 1 - (x * x) / 11200)) + (i % 2 ? 11 : 4)}`);
	pen.fill('lit', `M-105 1 C-104 11 -66 21 0 21 C66 21 104 11 105 1${fringe.join('')}Z`);
	pen.line('base', 'M-80 -4l2 -5l2 5M-24 13l2 -5l2 5M58 -8l2 -5l2 5M36 14l2 -5l2 5M92 3l2 -5l2 5', 1.2);
}

const drawn = new Map<DebtWhat, readonly FlatStroke[]>();

/** A thing on its island, or on its raft, from the back to the front. */
export function flatOf(what: DebtWhat): readonly FlatStroke[] {
	const known = drawn.get(what);
	if (known) return known;
	const strokes: FlatStroke[] = [];
	const pen = penOf(strokes);
	if (what !== 'raft') {
		rock(pen, Object.keys(THINGS).indexOf(what) * 7 + 3);
		turf(pen);
	}
	THINGS[what](pen);
	drawn.set(what, strokes);
	return strokes;
}
