import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
	chainBoxes,
	flagBox,
	isleBox,
	meets,
	place,
	scaleWord,
	spotsOf,
	walkerBox,
	yearsOf,
	type Named,
	type Spots
} from './labels.ts';
import { heightsOf } from './months.ts';
import { Walk, type RangePage } from './walk.svelte.ts';

const ROOM = { width: 400, height: 300 };
const one = (more: Partial<Named> = {}): Named => ({
	id: 'a',
	x: 200,
	y: 150,
	reach: 20,
	w: 100,
	h: 30,
	sides: ['up', 'right', 'left', 'down'],
	...more
});

describe('MA-496: the words over the picture', () => {
	it('MA-496: a plate stands on the first side that is clear', () => {
		expect(place([one()], ROOM, []).get('a')).toMatchObject({ side: 'up', x: 150, y: 91 });
		const above = { l: 0, t: 60, r: 400, b: 125 };
		expect(place([one()], ROOM, [above]).get('a')?.side).toBe('right');
	});

	it('MA-496: none lies on another, on what is taken, or on what it names', () => {
		const many = Array.from({ length: 9 }, (_, i) => one({ id: String(i), x: 30 + i * 42, y: 120 + (i % 3) * 30 }));
		const taken = [{ l: 0, t: 0, r: 160, b: 60 }];
		const out = place(many, ROOM, taken);
		const boxes = [...out.values()].map((p) => ({ l: p.x, t: p.y, r: p.x + 100, b: p.y + 30 }));
		expect(boxes.length).toBeGreaterThan(1);
		for (const [i, a] of boxes.entries()) {
			for (const b of [...boxes.slice(i + 1), ...taken]) expect(meets(a, b)).toBe(false);
			expect(a.l).toBeGreaterThanOrEqual(8);
			expect(a.r).toBeLessThanOrEqual(392);
		}
	});

	it('MA-496: one with no room, no size or no place is left out for now', () => {
		expect(place([one()], ROOM, [{ l: 0, t: 0, r: 400, b: 300 }]).size).toBe(0);
		expect(place([one({ w: 0 }), one({ id: 'b', x: NaN })], ROOM, []).size).toBe(0);
	});

	it('MA-496: at the picture’s edge it is moved in, and its tip still points', () => {
		const at = place([one({ x: 12 })], ROOM, []).get('a');
		expect(at).toMatchObject({ x: 8, tip: 16 });
	});

	it('MA-496: two years give the walk its scale, the fold’s and a round one after it', () => {
		const year = (y: number) => y * 12;
		expect(yearsOf(year(2026) + 10, year(2045) + 9, year(2030) + 7)).toEqual([2030, 2040]);
		expect(yearsOf(year(2026) + 10, year(2036), undefined)).toEqual([2030, 2035]);
		expect(yearsOf(year(2026) + 10, year(2026) + 11, undefined)).toBeUndefined();
	});

	it('MA-496: a mountain on its own says how much larger it is drawn', () => {
		expect(scaleWord(8.04, false)).toBe('Drawn 8 times larger than in the range');
		expect(scaleWord(1.36, true)).toBe('Drawn 1.4 times larger');
		expect(scaleWord(23.4, true)).toBe('Drawn 23 times larger');
		expect(scaleWord(1.1, false)).toBe('Drawn as large as in the range');
	});
});

const WORLDS = ['cases', 'many', 'one', 'payoffs'].map((name) => {
	const file = new URL(`../../../../../../backend/tests/golden/debt-drawn/world.${name}.json`, import.meta.url);
	return [name, new Walk(() => JSON.parse(readFileSync(file, 'utf8')) as RangePage)] as const;
});
/** The rooms the picture has, by the page's width: its box, what its card covers, and the ground. */
const ROOMS = [
	{ of: 1440, width: 1116, height: 608, side: 350, ground: 502, top: 277 },
	{ of: 1024, width: 700, height: 660, side: 316, ground: 554, top: 300 },
	{ of: 820, width: 772, height: 660, side: 316, ground: 554, top: 300 },
	{ of: 390, width: 390, height: 380, side: 0, ground: 346, top: 163 },
	{ of: 360, width: 360, height: 340, side: 0, ground: 306, top: 146 },
	{ of: 320, width: 320, height: 300, side: 0, ground: 266, top: 129 }
];

describe('MA-496: no plate lies on a flag, the walker, an island or another', () => {
	const each = WORLDS.flatMap(([name, walk]) => ROOMS.map((room) => [name, room.of, walk, room] as const));
	it.each(each)('MA-496: the world of %s at %i, wherever the walker is', (_, of, walk, room) => {
		const phone = of < 700;
		const [first, end] = [walk.t[0] ?? 0, walk.last?.t ?? 0];
		const right = room.width - room.side - (phone ? 46 : 130);
		const x = (m: number) => 34 + ((right - 34) * (m - first)) / Math.max(1, end - first);
		const tall = heightsOf(walk.sheets, walk.t);
		const most = Math.max(...tall);
		const y = (m: number) => room.ground - ((tall[Math.round(m) - first] ?? 0) / most) * (room.ground - room.top);
		const flags = walk.stops.map((s) => ({ x: x(s.t), y: y(s.t) }));
		const button = { l: room.width - 60, r: room.width - 16, t: room.ground - 22, b: room.ground + 22 };
		for (let m = first; m < end - 8; m += 3) {
			const o: Spots = {
				at: { x: x(m), y: y(m) },
				man: phone ? 50 : 58,
				last: flags.at(-1),
				far: room.width - room.side + 40,
				now: { w: 74, h: 30 },
				sun: { w: 86, h: 47 },
				flags,
				phone,
				room,
				taken: [button],
				hung: [
					isleBox({ x: x(m) + 90, y: 110 }, 120),
					...chainBoxes(flags[0] ?? { x: 0, y: 0 }, { x: x(m) + 90, y: 160 })
				]
			};
			const spots = spotsOf(o);
			const boxes = [...spots].map(([id, p]) => {
				const { w, h } = id === 'now' ? o.now : o.sun;
				return { id, l: p.x, t: p.y, r: p.x + w, b: p.y + h };
			});
			for (const box of boxes) {
				for (const f of flags) expect(meets(box, flagBox(f, phone)), `${box.id} on a flag`).toBe(false);
				expect(meets(box, walkerBox(o.at, o.man)), `${box.id} on the walker`).toBe(false);
				expect(meets(box, button)).toBe(false);
				if (box.id === 'sun') for (const h of o.hung) expect(meets(box, h)).toBe(false);
			}
			const [a, b] = boxes;
			if (a && b) expect(meets(a, b)).toBe(false);
		}
	});

	it('MA-496: several that end just before the last leave its day a place over its flag, not over theirs', () => {
		const flags = [
			{ x: 540, y: 400 },
			{ x: 700, y: 500 }
		];
		const o: Spots = {
			at: { x: 40, y: 300 },
			man: 58,
			last: flags[1],
			far: 800,
			now: { w: 60, h: 30 },
			sun: { w: 86, h: 47 },
			flags: [...flags, { x: 660, y: 498 }],
			phone: false,
			room: { width: 1100, height: 600, ground: 502 },
			taken: [],
			hung: []
		};
		expect(spotsOf(o).get('sun')?.side).toBe('up');
		expect(spotsOf({ ...o, flags }).get('sun')?.side).toBe('left');
		// with no clear place it is left out
		expect(spotsOf({ ...o, hung: [{ l: 500, r: 1100, t: 0, b: 460 }] }).has('sun')).toBe(false);
	});
});
