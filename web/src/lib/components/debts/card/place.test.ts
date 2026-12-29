// MA-496: where the card's picture stands in the room it has, and the shapes that are cut for it.
import { describe, expect, it, vi } from 'vitest';
import type { CardDraw } from '#lib/wealth/debt-drawn.ts';
import { dayStyle } from './day.ts';
import { swellsOf } from './days.ts';
import { CASES, type CaseName } from './made-up.ts';
import { Parts } from './parts.ts';
import { dayUnder, marked, placeOf, sinceSigns, waveBox, type Place, type Room } from './place.ts';
import { beds, glints, lap, octagon, rings, stars } from './water.ts';
import { BOX, crest, FOAM, HUMPS, sheet, SHEETS, WATER } from './wave.ts';

const swells = (name: CaseName) => swellsOf(CASES[name].drawn.draw as CardDraw, '2026-12-02', false);
const ROOMS: Record<string, Room> = {
	'320': { width: 320, height: 420, side: 0, foot: 230, top: 14 },
	'390': { width: 390, height: 560, side: 0, foot: 34, top: 14 },
	'768': { width: 720, height: 420, side: 0, foot: 0, top: 66 },
	'1024': { width: 760, height: 420, side: 0, foot: 0, top: 66 },
	'1440': { width: 1116, height: 624, side: 370, foot: 0, top: 66 }
};
const each = Object.entries(ROOMS).flatMap(([at, room]) =>
	Object.keys(CASES).map((n) => [at, n as CaseName, room] as const)
);

describe('MA-496: the card and its wave are in the room there is', () => {
	it.each(each)('MA-496: at %s, %s: whole, on the water, nothing off its edge', (_, name, room) => {
		const at = placeOf(room, swells(name));
		for (const n of [
			at.water,
			at.x0,
			at.step,
			at.tall,
			at.span,
			at.turn,
			...Object.values(at.card),
			...Object.values(at.sun)
		])
			expect(Number.isFinite(n)).toBe(true);
		expect(at.card.x).toBeGreaterThan(0);
		expect(at.card.x + at.card.width).toBeLessThanOrEqual(at.free);
		expect(at.tall).toBeGreaterThan(30);
		expect(at.card.y + at.card.height).toBeLessThanOrEqual(room.height - room.foot);
		expect(at.water - at.tall).toBeGreaterThan(0);
	});

	it('MA-496: beside the wave where there is width, under it on a phone, small on the smallest', () => {
		const kind = (room: Room | undefined) => {
			const at = placeOf(room ?? { width: 0, height: 0, side: 0, foot: 0, top: 0 }, swells('owed'));
			return at.big ? 'big' : at.low ? 'low' : 'under';
		};
		expect(Object.values(ROOMS).map(kind)).toEqual(['low', 'under', 'big', 'big', 'big']);
	});

	it('MA-496: a wave’s box is as high as what is left, and stands on the same water', () => {
		const at = placeOf({ width: 1116, height: 624, side: 370, foot: 0, top: 66 }, swells('part'));
		const [w] = swells('part');
		if (!w) throw new Error('no wave');
		const [whole, left] = [waveBox(at, w, 1), waveBox(at, w)];
		expect(left.height / whole.height).toBeCloseTo(w.high, 5);
		const line = (b: typeof whole) => b.top + (b.height * (WATER - BOX.y)) / BOX.height;
		expect(line(whole)).toBeCloseTo(at.water + (10 / WATER) * at.tall, 5);
	});

	it.each(['390', '768', '1024', '1440'])(
		'MA-496: at %s, paid and spent since: the flag and the plate of today stand clear, wherever the two days are',
		(name) => {
			const room = ROOMS[name];
			const [w] = swells('spentSince');
			if (!w || !room) throw new Error('no wave');
			for (const falls of [0, 1, 5, 10, 17, 18])
				for (const rest of [18, 40]) {
					const one = { ...w, falls, rest, long: Math.max(5, falls), last: Math.max(19, rest) };
					const at = placeOf(room, [one]);
					const signs = sinceSigns(at, one, { flag: 128, now: 104 }, 91);
					const flag = { from: signs.flag.left, to: signs.flag.left + 128, top: at.water - (at.big ? 134 : 118) };
					const now = { from: signs.now.x - 52, to: signs.now.x + 52, top: signs.now.top };
					const apart = now.from >= flag.to + 8 || now.top + 48 <= flag.top || now.top >= flag.top + 48;
					expect(apart, `${String(falls)} ${String(rest)}`).toBe(true);
					for (const s of [flag, now]) {
						expect(s.from).toBeGreaterThanOrEqual(at.big ? at.card.x + at.card.width : 8);
						expect(s.to).toBeLessThanOrEqual(at.free - 8);
						expect(s.top).toBeGreaterThanOrEqual(8);
					}
					expect(signs.flag.pole).toBeGreaterThan(flag.from);
					expect(signs.flag.pole).toBeLessThan(flag.to);
				}
		}
	);

	it('MA-496: a press finds the day under it, with the view along too', () => {
		const all = swells('owed');
		const at = placeOf({ width: 390, height: 560, side: 0, foot: 34, top: 14 }, all);
		const [w, next] = all;
		if (!w || !next) throw new Error('two waves');
		expect(dayUnder(at, w, 0, at.x0 + 8 * at.step)).toBe(8);
		expect(dayUnder(at, next, 1, at.x0 + (next.from - at.span + 3) * at.step)).toBe(3);
	});

	it('MA-496: its first and due days are always marked, and marks never run together', () => {
		const [w] = swells('late');
		const at = placeOf({ width: 390, height: 560, side: 0, foot: 34, top: 14 }, swells('late'));
		if (!w) throw new Error('no wave');
		const marks = marked(at, w);
		expect(marks.filter((m) => m.big).map((m) => m.day)).toEqual([0, 19]);
		expect(marks.length).toBeLessThan(w.last + 1);
		// the place past the last day is no day, so it has no mark
		const [paid] = swells('clear');
		if (!paid) throw new Error('no wave');
		expect(marked(at, paid).at(-1)?.day).toBe(19);
		const [dated] = swells('paidDay');
		if (!dated) throw new Error('no wave');
		expect(
			marked(at, dated)
				.filter((m) => m.big)
				.map((m) => m.day)
		).toEqual([0, 17, 19]);
	});
});

describe('MA-496: the paper', () => {
	const at: Place = placeOf({ width: 1116, height: 624, side: 370, foot: 0, top: 66 }, swells('clear'));

	it('MA-496: every path is drawn with numbers', () => {
		const paths = [...SHEETS, sheet(1), FOAM, ...HUMPS, lap(200), octagon(5, 5, 4), ...beds(at).map((b) => b.d)];
		for (const d of paths) {
			expect(d).toMatch(/^M/);
			expect(d).not.toMatch(/NaN|undefined|Infinity/);
		}
	});

	it('MA-496: the boat rides the crest: level at the top, down at the lip', () => {
		expect(Math.abs(crest(300).y)).toBeLessThan(10);
		expect(crest(960).y).toBeGreaterThan(100);
		expect(crest(960).slope).toBeGreaterThan(crest(300).slope);
		expect(crest(5000).y).toBeCloseTo(226, 0);
	});

	it('MA-496: the sky is the same each time, and the water fills the picture', () => {
		expect(stars(at)).toEqual(stars(at));
		const all = rings(at);
		expect(all[0]?.warm).toBe(0);
		expect(all.at(-1)?.warm).toBe(100);
		for (const b of beds(at)) expect(b.width).toBeGreaterThanOrEqual(at.width + b.wave);
		expect(glints(at)).toHaveLength(3);
		expect(glints({ ...at, big: false })[0]?.y).toBe(9);
	});
});

describe('MA-496: the parts and the colours the page is drawn with', () => {
	it('MA-496: a part is moved while it is drawn, and let go of with it', () => {
		const parts = new Parts();
		const node = { style: {} } as unknown as HTMLElement;
		const next = { style: {} } as unknown as HTMLElement;
		const leave = parts.part('boat')(node);
		parts.style('boat', { opacity: '1' });
		expect(node.style.opacity).toBe('1');
		parts.part('boat')(next);
		if (typeof leave === 'function') leave();
		parts.style('boat', { opacity: '0.5' });
		expect([node.style.opacity, next.style.opacity], 'the old one going does not take the new one with it').toEqual([
			'1',
			'0.5'
		]);
		expect(() => {
			parts.style('raft', { opacity: '0' });
		}).not.toThrow();
	});

	it('MA-496: the light theme’s blue is read off the page, and nothing is made up without one', () => {
		expect(dayStyle(undefined)).toBe('');
		const probe = { className: '', hidden: false, remove: vi.fn() };
		const page = { createElement: () => probe, body: { append: vi.fn() } } as unknown as Document;
		vi.stubGlobal('getComputedStyle', () => ({
			getPropertyValue: (t: string) => (t === '--mp-chart-2' ? ' blue ' : '')
		}));
		expect(dayStyle(page)).toBe('--cd-blue:blue');
		expect([probe.className, probe.remove.mock.calls.length]).toEqual(['t-light', 1]);
		vi.unstubAllGlobals();
	});
});
