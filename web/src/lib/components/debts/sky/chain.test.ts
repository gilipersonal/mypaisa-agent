// MA-496: a chain hangs from its island to its flag, link by link, and lets go from the top.
import { describe, expect, it } from 'vitest';
import { beadsOf, FREE_MS, hang, lengthOf, letGo, linksOf, tailOf } from './chain.ts';

const FOOT = { x: 60, y: 320 };
const HOOK = { x: 160, y: 250 };
const strand = hang(FOOT, HOOK, 0);

describe('MA-496: how a chain hangs', () => {
	it('MA-496: it is tied at both ends, however it leans', () => {
		for (const [foot, hook] of [
			[FOOT, HOOK],
			[HOOK, { x: 60, y: 100 }],
			[FOOT, { x: 60, y: 100 }],
			[
				{ x: 604, y: 471 },
				{ x: 420, y: 260 }
			]
		] as const) {
			const s = hang(foot, hook, 0);
			expect(s.x[0]).toBeCloseTo(foot.x, 3);
			expect(s.y[0]).toBeCloseTo(foot.y, 3);
			expect(s.x.at(-1)).toBeCloseTo(hook.x, 3);
			expect(s.y.at(-1)).toBeCloseTo(hook.y, 3);
			expect(lengthOf(s)).toBeGreaterThanOrEqual(Math.hypot(hook.x - foot.x, hook.y - foot.y));
			expect([...s.x, ...s.y].every(Number.isFinite)).toBe(true);
		}
	});

	it('MA-496: it hangs below the straight line between them, and sways as the row turns', () => {
		const middle = strand.x.findIndex((x) => x > 110);
		expect(strand.y[middle]).toBeGreaterThan(285);
		const swayed = hang(FOOT, HOOK, 0.4);
		expect(swayed.x[20]).toBeGreaterThan(strand.x[20] ?? 0);
		expect(swayed.x.at(-1)).toBeCloseTo(HOOK.x, 3);
	});

	it('MA-496: its links are an even pitch apart, every other one seen from its edge', () => {
		const links = linksOf(strand, 9);
		expect(links.length).toBeGreaterThan(12);
		const [a, b] = links;
		expect(Math.hypot((a?.x ?? 0) - (b?.x ?? 0), (a?.y ?? 0) - (b?.y ?? 0))).toBeCloseTo(9, 0);
		expect(links.map((l) => l.edge).slice(0, 4)).toEqual([false, true, false, true]);
	});

	it('MA-496: a neighbour’s is drawn from the island down, and a far one’s only as a tail that fades', () => {
		expect(tailOf(400, 1)).toBe(150);
		expect(tailOf(400, 3)).toBe(54);
		expect(tailOf(40, 1)).toBe(40);
		const tail = beadsOf(strand, 54);
		expect(tail).toHaveLength(11);
		expect(tail[0]?.seen).toBe(1);
		expect(tail.at(-1)?.seen).toBeLessThan(0.1);
		expect(tail[0]?.y).toBeLessThan(tail.at(-1)?.y ?? 0);
		// all of a short one is there: it is tied, so nothing fades
		expect(beadsOf(strand, 999).every((b) => b.seen === 1)).toBe(true);
	});
});

describe('MA-496: how it lets go', () => {
	const links = linksOf(strand, 9);
	const land = (): number => 330;

	it('MA-496: not at once, then the topmost first', () => {
		expect(letGo(links, 40, 9, land)).toEqual(links);
		const soon = letGo(links, 160, 9, land);
		const fell = soon.map((l, i) => l.y - (links[i]?.y ?? 0));
		expect(fell.at(-1)).toBeGreaterThan(5);
		expect(fell[0]).toBe(0);
	});

	it('MA-496: every link is gone before the island is at rest, and the same way each time', () => {
		const end = letGo(links, FREE_MS, 9, land);
		expect(end.every((l) => l.seen === 0)).toBe(true);
		expect(letGo(links, 400, 9, land)).toEqual(letGo(links, 400, 9, land));
	});

	it('MA-496: none falls through the paper: over a drop it ends at its edge', () => {
		const deep = letGo(links, 600, 9, () => 420);
		for (const l of deep) expect(l.y).toBeLessThanOrEqual(420);
	});
});
