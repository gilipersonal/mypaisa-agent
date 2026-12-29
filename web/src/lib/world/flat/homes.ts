/** The homes of the drawn world (MA-497): option 2a's own drawings. Each stands on 0,0 and is as large as `SIZE` in
 * `layout.ts` says; whoever places it scales it, so that the area it covers is its amount. */
import { type Ink, type Pen, way } from './pen.ts';

function tree(pen: Pen, x: number, y: number, s: number, dark: Ink, lit: Ink): void {
	pen.group({ transform: way`translate(${x} ${y}) scale(${s})` }, (p) => {
		p.path('i0', 'M-3 0 L-2 -20 L-9 -28 L-7 -30 L-1 -24 L0 -34 L3 -34 L2.5 -23 L9 -29 L10.5 -27 L3 -18 L4 0Z');
		p.path(
			dark,
			'M-24 -34 q-8 -12 4 -18 q0 -14 15 -14 q10 -9 20 0 q15 2 12 16 q9 10 -2 17 q-8 7 -19 2 q-9 7 -18 1 q-9 2 -12 -4Z'
		);
		p.path(lit, 'M-19 -40 q-4 -9 5 -12 q1 -10 12 -9 q7 -5 13 0 q-9 2 -9 8 q-9 0 -9 8 q-7 -1 -12 5Z');
	});
}

export function bush(pen: Pen, x: number, y: number, w: number, dark: Ink, lit: Ink): void {
	pen.group({ transform: way`translate(${x} ${y}) scale(${w})` }, (p) => {
		p.path(dark, 'M-1 0q-.1 -.7 .6 -.7q.3 -.5 .8 -.1q.7 0 .6 .8Z');
		p.path(lit, 'M-.8 -.3q0 -.4 .5 -.4q-.1 .3 -.5 .4Z');
	});
}

function win(pen: Pen, x: number, y: number, w: number, h: number, bars = true): void {
	pen.rect('i0', x - 1.2, y - 1.2, w + 2.4, h + 2.4);
	pen.rect('w', x, y, w, h);
	if (bars) pen.path('l0', way`M${x + w / 2} ${y}v${h}M${x} ${y + h * 0.45}h${w}`, 1);
	pen.rect('i4', x - 2, y + h + 1, w + 4, 2);
}

function rail(pen: Pen, x: number, y: number, w: number, h: number, posts: number): void {
	let d = '';
	for (let i = 0; i <= posts; i++) d += way`M${x + (w * i) / posts} ${y}v${h}`;
	pen.path('l0', d, 0.9);
	pen.path('l0', way`M${x - 1} ${y}h${w + 2}`, 1.8);
}

/** The home itself: a gable, a bay, a porch, a garden behind a fence. */
export function house(p: Pen): void {
	// the far garden
	tree(p, -86, -8, 0.95, 'i1', 'i2');
	tree(p, 88, -10, 0.72, 'i0', 'i1');
	// the main wing, its side wall and its roof
	p.path('i2', 'M58 1 L74 -6 L74 -56 L66 -80 L58 -50Z');
	p.rect('i4', -10, -50, 68, 52);
	p.path('i3', 'M-10 -50H58V-44H-10Z');
	p.side(58, 1, (wall) => {
		win(wall, 4, -38, 8, 13, false);
		win(wall, 4, -17, 8, 11, false);
	});
	p.path('i1', 'M-14 -47 L62 -47 L69 -83 L-4 -83Z');
	p.path('l0', 'M-11 -55H63.6M-9 -64H65.5M-7 -73H67.5', 1.1);
	p.path('i0', 'M62 -47 L69 -83 L78 -57 L75 -54 L68.5 -75 L64 -44Z');
	p.path('i0', 'M-14 -47 H62 v3.5 H-14Z');
	// the chimney
	p.path('i0', 'M50 -98 l7 -3 v24 l-7 3Z');
	p.rect('i2', 38, -98, 12, 26);
	p.rect('i1', 36, -102, 16, 5);
	p.rect('i0', 39, -108, 4, 6);
	p.rect('i0', 45, -108, 4, 6);
	p.path('l1', 'M38 -90h12M38 -84h12', 0.9);
	win(p, 8, -40, 15, 17);
	win(p, 33, -40, 15, 17);
	win(p, 33, -17, 17, 13);
	// the front gable
	p.path('i2', 'M-9 7 L0 3 L0 -56 L-9 -50Z');
	p.path('i4', 'M-61 7 V-50 L-35 -89 L-9 -50 V7Z');
	p.path('i3', 'M-61 -47 L-35 -86 L-9 -47 V-50 L-35 -89 L-61 -50Z');
	p.path('i1', 'M-35 -97 L-20 -102 L10 -56 L-4 -46Z');
	p.path('l0', 'M-27 -85 L-13 -90M-19 -73 L-4 -79M-12 -60 L3 -67', 1.1);
	p.path('i0', 'M-35 -97 L-67 -48 L-62 -45 L-35 -87 L-8 -45 L-3 -48Z');
	win(p, -45, -44, 20, 17);
	p.path('l0', 'M-38.3 -44v17M-31.6 -44v17', 1);
	p.oval('i1', -35, -66, 5);
	p.oval('w', -35, -66, 3.3);
	// the bay
	p.path('i2', 'M-56 -20 H-16 L-20 -26 H-52Z');
	p.path('i0', 'M-57 -20H-15v2.5H-57Z');
	p.rect('i3', -54, -17.5, 36, 22);
	for (const x of [-52, -41, -30]) {
		p.rect('w', x, -15, 9.5, 13);
		p.rect('l0', x, -15, 9.5, 13);
	}
	p.rect('i4', -56, -1, 40, 3);
	// the door and its porch
	p.path('i0', 'M6 -26 L28 -26 L25 -31 H9Z');
	p.rect('i1', 10, -24, 14, 26);
	p.rect('i2', 12.5, -21, 9, 8);
	p.rect('i2', 12.5, -10, 9, 9);
	p.oval('i4', 21, -9, 1.2);
	p.rect('i3', 7, 2, 20, 3);
	p.rect('i4', 5, 5, 24, 3.5);
	p.path('l1', 'M7.5 -24V2M26.5 -24V2', 1.6);
	// the path, the hedge, the fence, the post box
	p.path('i4', 'M7 8.5 H28 Q34 14 50 17 L26 20 Q14 14 7 8.5Z');
	p.path('l2', 'M12 11.5h18M20 15h20', 1);
	bush(p, -68, 9, 9, 'i1', 'i2');
	bush(p, -50, 14, 8, 'i0', 'i1');
	bush(p, -30, 16, 8, 'i1', 'i2');
	bush(p, -10, 17, 7, 'i0', 'i1');
	p.path('l0', 'M46 9 H92M46 3 H92', 1.5);
	let pales = '';
	for (let i = 0; i < 9; i++) pales += way`M${46 + i * 5.5} 12v-13l1.7 -2.5l1.7 2.5v13Z`;
	p.path('i4', pales);
	p.path('l0', 'M37 17V2', 2);
	p.path('i1', 'M31 3 v-5 q0 -4 4 -4h7v9Z');
	p.rect('i4', 33, -2, 5, 1.5);
	// washing on a line, at the side of the house
	p.path('l0', 'M66 -4V-26M96 -6V-25M66 -25Q81 -20 96 -24', 1.1);
	p.path('i4', 'M71 -23.5l7 1.5v11l-7 -1.5Z');
	p.path('i2', 'M81 -21.5h8v7h-8Z');
}

/** Five floors of flats with balconies, a tank on the roof and a lamp by the door. */
export function flats(p: Pen): void {
	tree(p, -82, 0, 0.82, 'i0', 'i1');
	p.rect('i3', -48, -112, 74, 118);
	p.side(26, 6, (wall) => {
		wall.rect('i1', 0, -118, 30, 118);
		for (let f = 0; f < 5; f++) {
			wall.rect('w', 5, -112 + f * 21, 7, 11);
			wall.rect('w', 17, -112 + f * 21, 7, 11);
			wall.path('l0', way`M0 ${-97 + f * 21}h30`, 1);
		}
	});
	p.path('i2', 'M-48 -112 L-18 -124.6 H56 L26 -112Z');
	p.rect('i4', -50, -115, 78, 5);
	p.path('i0', 'M28 -115 L58 -127.6 V-122.6 L28 -110Z');
	// the tank, the dish
	p.rect('i1', -8, -138, 20, 17, 2);
	p.oval('i2', 2, -138, 10, 3);
	p.path('l0', 'M-5 -121v5M9 -121v4', 2);
	p.path('l0', 'M34 -120v-12', 1.6);
	p.path('i4', 'M29 -138 q10 -2 12 8 q-9 1 -12 -8Z');
	for (let f = 0; f < 5; f++) {
		const y = -108 + f * 21;
		p.rect('i0', -44, y, 30, 15);
		p.rect('w', -42, y + 1.5, 12, 13.5);
		p.rect('i2', -29, y + 1.5, 13, 13.5);
		p.rect('i4', -46, y + 14, 34, 3.5);
		rail(p, -45, y + 7, 32, 8, 8);
		win(p, -6, y + 2, 11, 10, false);
		win(p, 11, y + 2, 11, 10, false);
	}
	p.rect('i4', -48, -3, 74, 9);
	p.path('i0', 'M-8 6v-14h15v14Z');
	p.rect('w', -6, -6, 5, 12);
	p.rect('w', 1, -6, 4.5, 12);
	p.path('i1', 'M-14 -8 H12 L16 -13 H-10Z');
	p.path('i4', 'M-9 6 H8 L18 16 H-16Z');
	p.rect('i4', -78, 5, 58, 7);
	p.path('l1', 'M-78 5h58M-70 5v7M-60 5v7M-50 5v7M-40 5v7M-30 5v7', 1);
	bush(p, 66, 10, 11, 'i0', 'i1');
	bush(p, 84, 5, 8, 'i1', 'i2');
	bush(p, 44, 14, 8, 'i1', 'i2');
	p.path('l0', 'M60 12V-28q0 -5 6 -5h4', 1.8);
	p.path('w', 'M67 -34h9l-2 4h-5Z');
}

/** A home still being built: a crane behind it, two floors walled, three still open, and scaffolding. */
export function scaffold(p: Pen): void {
	// the lake it will look at
	p.oval('i1', 70, 3, 32, 9);
	p.oval('i4', 70, 3, 29, 7.2);
	p.path('l2', 'M52 1h16M66 5h22M78 0h10', 1.3);
	p.path('l0', 'M97 4l3 -13M93 6l1 -15M101 4l4 -9', 1.2);
	// the crane behind
	p.path('l0', 'M44 -4 V-128M52 -6V-128', 1.6);
	p.path('l0', way`M44 -8${'l8 -10l-8 -10'.repeat(6)}`, 0.9);
	p.path('i1', 'M41 -134h14v9h-14Z');
	p.path('i4', 'M50 -132h5v5h-5Z');
	p.path('l0', 'M-74 -132H86M-74 -127H42', 1.5);
	p.path('l0', way`M-74 -132${'l8 5l8 -5'.repeat(7)}`, 0.8);
	p.path('l0', 'M48 -134L48 -144L-50 -132M48 -144L82 -132', 1);
	p.rect('i0', 72, -132, 13, 11);
	p.path('l0', 'M-62 -127V-104l-9 7M-62 -104l9 7', 1);
	p.rect('i1', -74, -97, 24, 6);
	// the frame
	p.rect('i3', -40, -36, 68, 42);
	p.side(28, 6, (wall) => {
		wall.rect('i1', 0, -42, 26, 42);
		wall.rect('i0', 6, -36, 12, 11);
		wall.rect('i0', 6, -15, 12, 11);
	});
	[-15, -36, -57, -78, -99].forEach((y, i) => {
		p.path('i2', way`M-43 ${y}L-17 ${y - 11}H57L31 ${y}Z`);
		p.rect('i4', -43, y, 74, 4);
		p.path('i0', way`M31 ${y}L57 ${y - 11}v4L31 ${y + 4}Z`);
		if (i > 1) for (const x of [-40, -18, 4, 25]) p.rect('i1', x, y + 4, 4.5, 17);
	});
	p.path('l0', 'M-38 -99v-9M-34 -99v-7M-16 -99v-9M-12 -99v-7M6 -99v-9M10 -99v-7M27 -99v-9', 1.2);
	for (const x of [-34, -13, 8]) {
		p.rect('i0', x, -31, 13, 13);
		p.rect('i0', x, -9, 13, 11);
	}
	// the scaffolding
	p.path('l0', 'M-52 12V-90M-30 12V-90M-8 12V-90M14 12V-90M36 12V-90M-55 -12H40M-55 -34H40M-55 -56H40M-55 -78H40', 1.5);
	const braces = [-12, -34, -56, -78].map((y, i) =>
		i % 2 ? way`M-52 ${y + 22}L-30 ${y}M14 ${y + 22}L36 ${y}` : way`M-30 ${y + 22}L-8 ${y}M-52 ${y}l22 22`
	);
	p.path('l0', braces.join(''), 0.9);
	for (const y of [-12, -34, -56]) p.rect('i2', -54, y - 2.5, 92, 2.5);
	// a hoarding and a pile of bricks
	p.rect('i4', -92, -8, 34, 15);
	p.path('l1', 'M-92 -8h34v15h-34Z', 1.4);
	p.path('l2', 'M-87 -3h24M-87 2h16', 1.5);
	p.path('l0', 'M-88 7v6M-62 7v6', 1.6);
	let bricks = '';
	for (let row = 0; row < 3; row++)
		for (let i = 0; i < 4 - row; i++) bricks += way`M${8 + row * 4 + i * 8} ${11 - row * 4}h7v3.2h-7Z`;
	p.path('i1', bricks);
}

/** An old block with arches and a dome, and a banyan beside it whose roots come down from its branches. */
export function arches(p: Pen): void {
	p.rect('i3', -72, -74, 92, 80);
	p.side(20, 6, (wall) => {
		wall.rect('i1', 0, -80, 26, 80);
		for (let f = 0; f < 3; f++) wall.path('w', way`M8 ${-58 + f * 26}v-10q5 -8 10 0v10Z`);
	});
	p.path('i2', 'M-72 -74 L-46 -85 H46 L20 -74Z');
	p.rect('i4', -76, -79, 100, 6);
	p.path('i0', 'M24 -79 L50 -90 V-84 L24 -73Z');
	p.path('i4', 'M-46 -79 q0 -14 20 -16 q20 2 20 16Z');
	p.path('l1', 'M-46 -79q0 -14 20 -16q20 2 20 16', 1.6);
	p.oval('i1', -26, -86, 4.5);
	p.path('i4', 'M-74 -79v-6h4v6ZM-60 -79v-6h4v6ZM8 -79v-6h4v6ZM20 -79v-6h4v6Z');
	for (let f = 0; f < 3; f++) {
		const y = -70 + f * 26;
		for (let i = 0; i < 4; i++) {
			const x = -69 + i * 22;
			p.path('i0', way`M${x} ${y + 20}v-11q9.5 -13 19 0v11Z`);
			p.path('w', way`M${x + 5} ${y + 20}v-9q4.5 -6 9 0v9Z`);
			if (f < 2) rail(p, x, y + 13, 19, 7, 6);
		}
		p.rect('i4', -74, y + 20, 96, 3.5);
	}
	p.rect('i2', -40, 4, 26, 4);
	p.rect('i4', -44, 8, 34, 4);
	p.path('i0', 'M58 8 q4 -20 0 -34 l-12 -14 l4 -2 l12 10 l2 -20 h5 l0 18 l14 -12 l3 3 l-13 16 q-2 18 4 35Z');
	p.path('l0', 'M44 6V-34M50 9V-30M84 5V-34M92 3V-32M98 1V-36M78 9V-30', 1.5);
	p.path(
		'i1',
		'M34 -34 q-8 -12 4 -20 q-1 -16 15 -18 q6 -13 21 -8 q16 -4 19 9 q15 3 12 18 q10 10 0 19 q-9 8 -18 2 q-9 7 -19 1 q-10 6 -18 0 q-10 4 -16 -3Z'
	);
	p.path('i2', 'M38 -42 q-4 -9 6 -14 q0 -13 13 -14 q6 -9 17 -5 q-6 4 -6 10 q-11 0 -12 10 q-12 0 -18 13Z');
	bush(p, -86, 8, 9, 'i0', 'i1');
}

/** One floor under a wide roof, with a veranda. */
export function bungalow(p: Pen): void {
	p.path('i0', 'M42 2 L58 -5 V-34 L42 -30Z');
	p.rect('i4', -46, -32, 88, 35);
	p.path('i1', 'M-56 -30 L-34 -58 H40 L62 -36 L58 -33 L46 -30Z');
	p.path('i0', 'M40 -58 L62 -36 L58 -31 L38 -52Z');
	p.path('l0', 'M-49 -39H52M-41 -48H48', 1.1);
	p.rect('i0', -56, -31, 104, 3.5);
	win(p, -38, -22, 14, 13);
	win(p, -18, -22, 14, 13);
	p.rect('i0', 4, -24, 13, 27);
	p.rect('i2', 6.5, -21, 8, 10);
	win(p, 24, -22, 13, 13);
	p.path('l1', 'M-52 -28V4M-2 -28V3M44 -28V4', 2.2);
	p.rect('i2', -58, 3, 108, 4);
	tree(p, -70, 2, 0.62, 'i1', 'i2');
	bush(p, 66, 6, 9, 'i0', 'i1');
}
