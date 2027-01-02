// What a finger and a key ask of the ruler of dates, on its way as at rest (MA-501, MA-505): an asset's dates, a loan's
// months and a card's days.
import { describe, expect, it } from 'vitest';
import { Dial } from './dial.ts';
import { fingerOf, keysOf, keyTo, layRuler, type RulerAsk } from './ruler.ts';
import { fiveStops, type Part } from './testing.ts';

/** How long a key's way takes, and the ruler's own memory of it. */
const [KEY, KEPT] = [340, 500];
const ASSET = { max: 4, jump: 4 };
const LOAN = { max: 292, jump: 12 };

/** An island of so many places, which each key turns as a page does; a frame every 16 ms. */
function island({ max, jump }: { max: number; jump: number }, now = 0, calm = false) {
	const step = max > 12 ? (Math.PI * 2) / 24 : (Math.PI * 2) / 7;
	const dial = new Dial<Part>(
		fiveStops({ dial: { last: max, now, step, rest: max > 12 ? 'places' : 'stops' } }),
		{ calm: () => calm, awake: () => true, wake: () => undefined, say: () => undefined },
		{ night: false, hidden: false }
	);
	dial.sized({ w: 600, h: 500 });
	const keys = keysOf(KEPT);
	let clock = 1000;
	dial.tick(clock);
	const wait = (ms: number): void => {
		for (const end = clock + ms; clock < end;) dial.tick((clock = Math.min(end, clock + 16)));
	};
	const press = (key: string): void => {
		const to = keys.to(key, clock, { at: dial.x, max, jump });
		if (to !== null) void dial.go(to, KEY);
	};
	return { dial, keys, wait, press };
}

describe('the keys of the ruler', () => {
	it.each([33, 50, 90, 110, 400])('MA-505 R1-f207: six presses %i ms apart go on by six, and back by six', (apart) => {
		for (const ruler of [{ max: 9, jump: 4 }, LOAN]) {
			const { dial, press, wait } = island(ruler);
			for (let i = 0; i < 6; i++) {
				press('ArrowRight');
				wait(apart);
			}
			wait(1500);
			expect(dial.x).toBe(6);
			for (let i = 0; i < 6; i++) {
				press('ArrowLeft');
				wait(apart);
			}
			wait(1500);
			expect(dial.x).toBe(0);
		}
	});
	it('MA-505 R1-f207: a press turned the other way counts from where the last one goes, and never past an end', () => {
		const { dial, press, wait } = island(ASSET);
		for (const key of ['ArrowUp', 'ArrowUp', 'ArrowDown']) {
			press(key);
			wait(40);
		}
		expect(dial.to).toBe(1);
		for (let i = 0; i < 9; i++) press('ArrowRight');
		expect(dial.to).toBe(4);
		press('ArrowLeft');
		expect(dial.to).toBe(3);
		press('Home');
		press('PageUp');
		expect(dial.to).toBe(4);
	});
	it('MA-505 R1-f207: turned some other way since, a key counts from where the island is', () => {
		const { dial, keys, press, wait } = island(LOAN, 40);
		press('PageUp');
		expect(dial.to).toBe(52);
		// a finger took hold of it on the way
		keys.forget();
		dial.track(20);
		press('ArrowRight');
		expect(dial.to).toBe(21);
		// a label was pressed, a while after the last key
		wait(KEPT + 20);
		dial.track(100);
		press('ArrowLeft');
		expect(dial.to).toBe(99);
	});
	it('MA-505: with Reduce Motion each press is there at once, one place a press', () => {
		const { dial, press } = island(LOAN, 3, true);
		press('ArrowRight');
		press('ArrowRight');
		expect(dial.x).toBe(5);
	});
	it('MA-505: a key that is none of the ruler’s is left to the page, and forgets nothing', () => {
		const keys = keysOf(KEPT);
		expect(keys.to('ArrowRight', 0, { at: 0, ...LOAN })).toBe(1);
		expect(keys.to('Tab', 10, { at: 0.2, ...LOAN })).toBeNull();
		expect(keys.to('ArrowRight', 20, { at: 0.2, ...LOAN })).toBe(2);
		expect(keyTo('ArrowRight', 0.2, 9, 1)).toBe(1);
	});
});

describe('marks that crowd', () => {
	const marks = (n: number) =>
		Array.from({ length: n }, (_, at) => ({ at, done: true, ...(at % 30 === 0 ? { short: 'Valued' } : {}) }));
	const drawn = (n: number, width: number) => {
		const lay = layRuler({ max: n - 1, today: n - 1, width, pad: 60, roomy: false, marks: marks(n) });
		const count = (d: string): number => d.split('M').length - 1;
		return { whole: count(lay.done), fine: count(lay.fine), words: lay.words.length };
	};
	it('MA-501: 61 dates on a phone are small marks, and those with a word and the two ends stand whole', () => {
		const phone = drawn(61, 390);
		expect(phone.whole + phone.fine).toBe(61);
		expect(phone.words).toBeGreaterThan(0);
		expect(phone.whole).toBeLessThanOrEqual(phone.words + 2);
	});
	it('MA-501: a small mark of a date to come stands over the line, where one that has been crosses it', () => {
		const some = marks(61).map((mark) => ({ ...mark, done: mark.at < 20 }));
		const lay = layRuler({ max: 60, today: 19, width: 390, pad: 74, roomy: false, marks: some });
		const ends = (d: string): number[] =>
			[...d.matchAll(/M([\d.]+) ([\d.]+)v(\d+)/g)].map(
				([, x, from, long]) => Number(from) + Number(long) - lay.y(Number(x))
			);
		expect(ends(lay.fine).length + ends(lay.later).length).toBeGreaterThan(50);
		expect(Math.min(...ends(lay.fine))).toBeGreaterThan(2);
		expect(Math.max(...ends(lay.later))).toBeLessThan(-2);
	});
	it('MA-501: dates with room between them all stand whole', () => {
		expect(drawn(12, 390)).toMatchObject({ whole: 12, fine: 0 });
		expect(drawn(61, 1100)).toMatchObject({ whole: 61, fine: 0 });
	});
});

describe('a finger on the ruler', () => {
	const lay = (over: Partial<RulerAsk> = {}) =>
		layRuler({
			max: 31,
			today: 31,
			width: 800,
			pad: 100,
			roomy: true,
			marks: [
				{ at: 0, short: '1 Nov', done: true },
				{ at: 31, short: '2 Dec', done: true }
			],
			...over
		});
	it('MA-505 R1-f205: a drag comes to rest where the finger was, however far behind what it turns has got', () => {
		const ruler = lay();
		const finger = fingerOf(5);
		expect(finger.down(1, 700)).toBe(true);
		// let go at once: what it turns has not moved, and the place is the finger's own
		const followed = [660, 400, 104].map((x) => finger.move(1, x, ruler.place(x)));
		expect(followed.map((place) => Math.round(place ?? -1))).toEqual([29, 16, 0]);
		const last = finger.up(1);
		expect(last).toBe(ruler.place(104));
		expect(ruler.snap(last ?? -1)).toBe(0);
	});
	it('MA-505: dates with a measure of their own are followed on it', () => {
		const ruler = lay({
			max: 2,
			scale: [0, 0.1, 1],
			from: 0,
			to: 1,
			today: 1,
			marks: [0, 1, 2].map((at) => ({ at, done: true }))
		});
		const finger = fingerOf(5);
		finger.down(7, 690);
		expect(finger.move(7, 166, ruler.place(166))).toBeCloseTo(1.011, 3);
		expect(ruler.snap(finger.up(7) ?? -1)).toBe(1);
	});
	it('MA-505: a press is no drag, and a second finger has no say', () => {
		const finger = fingerOf(5);
		finger.down(1, 300);
		expect(finger.move(1, 303, 9)).toBeNull();
		expect([finger.down(2, 500), finger.move(2, 600, 20), finger.up(2)]).toEqual([false, null, undefined]);
		expect(finger.up(1)).toBeNull();
		expect([finger.move(1, 400, 12), finger.up(1)]).toEqual([null, undefined]);
	});
});
