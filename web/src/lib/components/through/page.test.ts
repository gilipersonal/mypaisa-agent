// The pure halves of the page's parts: the ground's edge, the ruler, the sky, the figure's reels and the labels.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { edgeOf } from './edge.ts';
import { ThroughIDs } from './ids.ts';
import { labelled, type LabelAsk } from './plates.ts';
import { cellsOf, isWords } from './reel.ts';
import { keyTo, layRuler, LINE, type RulerAsk } from './ruler.ts';
import { lightAt, seasonOf, skyHour, skyPaint, starsIn, sunAt, treesOf } from './sky.ts';
import { PageNode, throughPage } from './testing.ts';

afterEach(() => {
	vi.unstubAllGlobals();
});

const marks = [0, 1, 2, 3].map((at) => ({ at, short: 'Valued', sub: `Apr ${String(2021 + at)}`, done: at < 3 }));
const ruler = (over: Partial<RulerAsk> = {}) =>
	layRuler({ max: 3, today: 2.5, marks, width: 1100, pad: 96, roomy: true, ...over });

describe('the edge of the ground', () => {
	it('MA-501: it is highest in the middle and falls by its sag at both sides', () => {
		const edge = edgeOf(1000);
		expect(edge.at(500)).toBe(0);
		expect(edge.at(0)).toBeCloseTo(edge.sag);
		expect(edge.at(1000)).toBeCloseTo(edge.sag);
		expect(edgeOf(0).at(0)).toBe(0);
	});
});

describe('the ruler of dates', () => {
	it('MA-501: its ends stand at the pad, and a place and its px are each the other', () => {
		const lay = ruler();
		expect([lay.x(0), lay.x(3)]).toEqual([96, 1004]);
		expect(lay.place(lay.x(1.25))).toBeCloseTo(1.25);
		expect([lay.place(-50), lay.place(5000)]).toEqual([0, 3]);
		expect(lay.y(550)).toBe(LINE);
	});
	it('MA-501: dates not evenly apart lie where their days do', () => {
		const lay = ruler({ scale: [0, 10, 90, 100], today: 120 });
		expect(lay.x(1) - lay.x(0)).toBeLessThan((lay.x(2) - lay.x(1)) / 4);
		for (const place of [0, 0.5, 1.5, 3]) expect(lay.place(lay.x(place))).toBeCloseTo(place);
		expect(lay.place(1100)).toBe(3);
		expect(lay.x(3)).toBeLessThan(1004);
	});
	it('MA-505: what is to come is drawn apart from what has gone, and nothing once all has', () => {
		expect(ruler().ahead).not.toBe('');
		expect(ruler({ today: 3 }).ahead).toBe('');
		expect(ruler().done.match(/M/g)).toHaveLength(3);
		expect(ruler().next.match(/M/g)).toHaveLength(1);
	});
	it('MA-501: today has its flag on the side with room, and it never lies on the line', () => {
		expect(ruler({ today: 1 }).flag.end).toBe(false);
		const last = ruler({ today: 3 }).flag;
		expect(last.end).toBe(true);
		expect(last.y).toBeLessThan(LINE);
	});
	it('MA-501: no two words touch, the heavier is kept, and small ones only where there is room', () => {
		const many = Array.from({ length: 30 }, (_, at) => ({
			at,
			short: 'Apr 2026',
			done: true,
			weight: at === 0 || at === 29 ? 3 : 1
		}));
		const { words } = ruler({ max: 29, marks: many, today: 29, width: 390, pad: 72, roomy: false });
		expect(words.map((w) => w.at)).toContain(0);
		expect(words.map((w) => w.at)).toContain(29);
		for (const [i, word] of words.slice(1).entries()) expect(word.x - (words[i]?.x ?? 0)).toBeGreaterThan(60);
		expect(ruler({ roomy: false }).words.every((w) => w.sub === '')).toBe(true);
		expect(ruler().words[0]?.sub).toBe('Apr 2021');
		expect(ruler({ marks: [{ at: 1, done: true }] }).words).toEqual([]);
	});
	it('MA-501: money in is marked where there is room, and money out always', () => {
		const flows = [{ at: 1 }, { at: 2, out: true }];
		expect([ruler({ flows }).paid, ruler({ flows }).out].every(Boolean)).toBe(true);
		const few = ruler({ flows, roomy: false });
		expect([few.paid === '', few.out === '']).toEqual([true, false]);
	});
	it('MA-501 R1-a6: a payment stands on its own day, money in under the line and money out over it', () => {
		const lay = ruler({ flows: [{ at: 0.5 }, { at: 2 }, { at: 2.75, out: true }] });
		const marked = (d: string) =>
			[...d.matchAll(/M([\d.]+) ([\d.]+)v/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }));
		const [paid, out] = [marked(lay.paid), marked(lay.out)];
		expect(paid.map(({ x }) => x)).toEqual([lay.x(0.5), lay.x(2)].map((x) => Number(x.toFixed(1))));
		expect(out.map(({ x }) => x)).toEqual([Number(lay.x(2.75).toFixed(1))]);
		expect(paid.every(({ x, y }) => y > lay.y(x))).toBe(true);
		expect(out.every(({ x, y }) => y < lay.y(x))).toBe(true);
	});
	it('MA-505: let go near a mark it means the mark, else the nearest place', () => {
		const lay = ruler({ max: 300, today: 120, marks: [{ at: 118, done: true }], from: -10, to: 310 });
		expect(lay.snap(120.2)).toBe(118);
		expect(lay.snap(140.4)).toBe(140);
		expect(lay.x(0)).toBeGreaterThan(96);
	});
	it('MA-505: the keys go by one, by a year, and to the ends', () => {
		const to = (key: string, at = 20) => keyTo(key, at, 300, 12);
		expect(['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown'].map((k) => to(k))).toEqual([21, 21, 19, 19]);
		expect([to('PageUp'), to('PageDown'), to('PageDown', 3), to('Home'), to('End')]).toEqual([32, 8, 0, 0, 300]);
		expect(to('Tab')).toBeNull();
	});
	it('MA-501: a test finds them by their own ids', () => {
		expect(Object.values(ThroughIDs).every((id) => id.startsWith('mp.through.'))).toBe(true);
	});
});

describe('the sky', () => {
	it('MA-501: a month has its season, whatever the year', () => {
		expect([0, 1, 2, 5, 8, 11, 12, -1].map(seasonOf)).toEqual([
			'winter',
			'winter',
			'spring',
			'summer',
			'autumn',
			'winter',
			'winter',
			'winter'
		]);
	});
	it('MA-501: the first day is a dawn, today is noon and the last day an evening', () => {
		expect(lightAt(0)).toMatchObject({ dawn: 1, gold: 0 });
		expect(lightAt(0.4)).toEqual({ dawn: 0, gold: 0, low: 0 });
		expect(lightAt(1)).toMatchObject({ dawn: 0, gold: 1, low: 1 });
	});
	it('MA-501: the sky of a record with one date goes with the sun a finger moves', () => {
		expect([skyHour(-0.35), skyHour(0.12), skyHour(1)]).toEqual([0, 0.4, 1]);
	});
	it('MA-501: the sun rises on the left and keeps off the words beside the picture', () => {
		expect(sunAt(0.4, 1000, 600, true).y).toBeLessThan(sunAt(0, 1000, 600, true).y);
		expect(sunAt(1, 1000, 600, true).x).toBeLessThan(500);
		expect(sunAt(1, 400, 600, false).x).toBeGreaterThan(300);
	});
	it('MA-501: no star stands behind a word', () => {
		const words = [{ l: 400, t: 0, r: 1000, b: 600 }];
		expect(starsIn(1000, 600, []).length).toBeGreaterThan(starsIn(1000, 600, words).length);
		expect(starsIn(1000, 600, words).every((s) => s.x <= 390)).toBe(true);
	});
	it('MA-501: winter leaves only the firs', () => {
		expect(treesOf('winter', 1000).every((t) => t.fir)).toBe(true);
		expect(treesOf('summer', 1000).some((t) => !t.fir)).toBe(true);
	});
	it("MA-501: the sky takes the day's colours and the night's amber from the page, and leaves nothing on it", () => {
		expect(skyPaint()).toBe('');
		throughPage();
		const body = document.body as unknown as PageNode;
		expect(skyPaint()).toBe('');
		vi.stubGlobal('getComputedStyle', (node: PageNode) => ({
			getPropertyValue: (name: string) => ` ${node.className} ${name}`
		}));
		expect(skyPaint()).toContain('--thr-blue:t-light --mp-chart-2;');
		expect(skyPaint()).toContain('--thr-gold:t-dark --mp-pause');
		expect(body.childNodes).toEqual([]);
	});
});

describe('the large figure', () => {
	it('MA-501: a digit keeps its reel when the figure gains one on its left', () => {
		const [short, long] = [cellsOf('£9,500'), cellsOf('£10,500')];
		const five = short.find((c) => c.digit === 5);
		expect(long.find((c) => c.id === five?.id)?.digit).toBe(5);
		expect(new Set(long.map((c) => c.id)).size).toBe(long.length);
		expect(cellsOf('a b')[1]).toMatchObject({ char: '\u00a0', digit: null });
	});
	it('MA-501: words alone are words', () => {
		expect([isWords('The keys'), isWords('£4,100'), isWords('£••••')]).toEqual([true, false, true]);
	});
});

describe('the labels', () => {
	const ROOM = { l: 0, t: 0, r: 400, b: 300 };
	const ask = (over: Partial<LabelAsk> = {}): LabelAsk => ({
		id: 'a',
		at: { x: 200, y: 150 },
		w: 80,
		h: 44,
		side: 'left',
		...over
	});
	it('MA-501: a label stands on the side it asks for, its point at the part', () => {
		expect(labelled([ask()], ROOM, [])[0]).toMatchObject({ x: 108, y: 128, stand: 'left', point: 22 });
		expect(labelled([ask({ side: 'right' })], ROOM, [])[0]).toMatchObject({ x: 212, stand: 'right' });
	});
	it('MA-501: where there is no room there, the other side, over it or under it', () => {
		const stand = (at: { x: number; y: number }, keep = [] as (typeof ROOM)[], w = 80) =>
			labelled([ask({ at, w })], ROOM, keep)[0]?.stand;
		expect(stand({ x: 40, y: 150 })).toBe('right');
		expect(stand({ x: 200, y: 150 }, [], 300)).toBe('over');
		expect(stand({ x: 200, y: 20 }, [], 300)).toBe('under');
		expect(stand({ x: 200, y: 150 }, [{ l: 100, t: 100, r: 190, b: 200 }])).toBe('right');
	});
	it('MA-505: one that would rather not lie across the picture stands over its part first', () => {
		const at = { x: 40, y: 150 };
		expect(labelled([ask({ at, above: true })], ROOM, [])[0]?.stand).toBe('over');
		const wall = [{ l: 212, t: 150, r: 300, b: 200 }];
		const leaning = labelled([ask({ above: true, side: 'right' })], ROOM, wall)[0];
		expect([leaning?.stand, leaning?.x]).toEqual(['over', 186]);
		// where it cannot lean it stands straight over it, still sooner than across the picture
		const tall = [
			{ l: 212, t: 150, r: 300, b: 200 },
			{ l: 244, t: 0, r: 300, b: 140 }
		];
		expect(labelled([ask({ above: true, side: 'right', w: 60 })], ROOM, tall)[0]).toMatchObject({
			stand: 'over',
			x: 170
		});
		expect(labelled([ask({ above: true })], ROOM, [])[0]?.stand).toBe('left');
	});
	it('MA-501: two labels never lie on one another, and one with no good place is left out', () => {
		const two = labelled([ask(), ask({ id: 'b', at: { x: 205, y: 160 } })], ROOM, []);
		expect(two.map((l) => l.stand)).toEqual(['left', 'right']);
		expect(labelled([ask()], ROOM, [ROOM])).toEqual([]);
		expect(labelled([ask({ at: null }), ask({ w: 0 })], ROOM, [])).toEqual([]);
	});
	it('MA-501: it keeps the side it has, but goes back to the one it asks for once there is room', () => {
		const wall = [{ l: 100, t: 150, r: 190, b: 200 }];
		expect(labelled([ask({ was: 'over' })], ROOM, wall)[0]?.stand).toBe('over');
		expect(labelled([ask({ was: 'over', at: { x: 200, y: 20 } })], ROOM, [])[0]?.stand).toBe('left');
	});
});
