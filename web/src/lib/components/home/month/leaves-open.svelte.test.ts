// MA-483: which payout is open and what moves as it opens, on a made-up card whose parts a test places: one at a time,
// always ending at what is true, with nothing left running, and nothing played under Reduce Motion.
import { describe, expect, it } from 'vitest';
import type { LeavesEnv } from './leaves-motion.ts';
import { LeavesOpen, reach } from './leaves-open.svelte.ts';

interface Play {
	name: string;
	frames: Keyframe[];
	live: boolean;
}
type Box = [top: number, height: number];

function stage({ reduced = false, turns = true, inPage = true } = {}) {
	const plays: Play[] = [];
	const timers = new Set<() => void>();
	const env: LeavesEnv = {
		...{ reduced: () => reduced, curtained: () => false, frame: () => 0, cancel: () => undefined },
		...{ onLift: () => () => undefined, seen: () => () => undefined, spring: () => 'spring' },
		later: (go) => {
			timers.add(go);
			return () => timers.delete(go);
		}
	};
	const open = new LeavesOpen(env);
	let scroll = 0;
	const focused: string[] = [];
	/** A part: where it stands closed, and once something is open. */
	const node = (name: string, shut: Box, opened: Box = shut, more: Partial<Record<string, unknown>> = {}) =>
		({
			...{ name, parentElement: null, offsetTop: 40, offsetHeight: shut[1] },
			matches: (what: string) => name === 'dock' && what.includes('dock'),
			closest: () => null,
			querySelector: () => null,
			querySelectorAll: () => [],
			focus: () => focused.push(name),
			getBoundingClientRect: () => {
				const [top, height] = open.at(0) ? opened : shut;
				return { top: top - scroll, height, bottom: top - scroll + height };
			},
			animate: (frames: Keyframe[]) => {
				const play = { name, frames, live: true };
				plays.push(play);
				return { cancel: () => (play.live = false) };
			},
			...more
		}) as unknown as HTMLElement;

	const [face, other] = [node('face', [100, 60]), node('other', [100, 60])];
	const line = node('line', [180, 10], undefined, {
		querySelector: (what: string) => node(what === '.hm-went' ? 'went' : 'today', [180, 10])
	});
	const story = node('story', [150, 200]);
	const day = node('day', [100, 60], [100, 260], {
		querySelector: (what: string) => (what === '.hm-other' ? (turns ? other : null) : face)
	});
	const folding = node('folding', [150, 200], undefined, { closest: () => day });
	const below = node('below', [160, 60], [360, 60]);
	const beside = node('beside', [500, 90], [700, 90]);
	const [dock, foot] = [node('dock', [0, 50]), node('foot', [600, 20], [800, 20])];
	const heights: string[] = [];
	const grid = { children: [] as unknown[], style: { setProperty: (_: string, px: string) => heights.push(px) } };
	const cards: Record<string, unknown> = {};
	cards.parentElement = { children: [dock, cards, foot] };
	const page = {
		get scrollTop() {
			return scroll;
		},
		set scrollTop(to: number) {
			scroll = to;
		},
		getBoundingClientRect: () => ({ top: 0, bottom: 300 }),
		querySelector: () => null,
		ownerDocument: { querySelector: () => ({ getBoundingClientRect: () => ({ height: 50, top: 250 }) }) }
	};
	const card = node('card', [50, 180], [50, 380], {
		parentElement: grid,
		closest: (what: string) => (what === '#main' ? (inPage ? page : null) : cards),
		querySelector: (what: string) => {
			if (what.includes('.hm-day')) return open.at(0) ? day : null;
			if (what === '.hm-story.hm-folding') return open.leaving ? folding : null;
			return open.at(0) ? story : null;
		},
		querySelectorAll: (what: string) =>
			what.includes('.hm-time') ? [line] : what.includes('.hm-lit') ? [node('lit', [60, 8])] : [day, below]
	});
	grid.children = [beside, card];
	const press = node('press', [100, 44]);
	const live = () => plays.filter((p) => p.live).map((p) => p.name);
	const ring = () => {
		for (const go of [...timers]) go();
	};
	return { open, card, press, plays, live, ring, timers, focused, heights, scrolled: () => scroll };
}
const [ONE, TWO] = [
	{ on: '2027-03-18', id: '1' },
	{ on: '2027-03-19', id: '2' }
];

describe('MA-483 AC1: only one is open', () => {
	it('MA-483 AC1: pressed it opens, pressed again it closes, and another closes the first in the same move', () => {
		const s = stage();
		s.open.toggle(s.card, ONE, 0, s.press, 'One.');
		expect([s.open.at(0), s.open.leaving, s.open.said]).toEqual([{ ...ONE, at: 0 }, undefined, 'One.']);
		s.open.toggle(s.card, TWO, 0, s.press, 'Two.');
		expect([s.open.at(0), s.open.leaving, s.open.said]).toEqual([{ ...TWO, at: 0 }, { ...ONE, top: 40 }, 'Two.']);
		s.open.toggle(s.card, TWO, 0, s.press, 'Two.');
		expect([s.open.at(0), s.open.leaving?.id, s.open.said]).toEqual([undefined, '2', 'Closed.']);
		s.ring();
		expect([s.open.leaving, s.live()]).toEqual([undefined, []]);
		expect(s.focused).toEqual(['press', 'press', 'press']);
	});

	it('MA-483 AC1: closed by a key it goes back to what was pressed; with nothing open there is nothing to do', () => {
		const s = stage();
		s.open.close(s.card);
		expect([s.focused, s.plays]).toEqual([[], []]);
		s.open.toggle(s.card, ONE, 0, s.press, '');
		s.open.close(s.card);
		expect([s.open.at(0), s.focused.length]).toEqual([undefined, 2]);
	});

	it('MA-483 AC5: another month is drawn closed at once, with nothing of it still moving, and stays closed after', () => {
		const s = stage();
		s.open.toggle(s.card, ONE, 0, s.press, 'One.');
		expect(s.open.at(3)).toBeUndefined();
		s.open.drop(0);
		expect(s.open.at(0)).toBeDefined();
		s.open.drop(3);
		expect([s.open.at(0), s.open.said, s.live(), s.timers.size]).toEqual([undefined, '', [], 0]);
	});
});

describe('MA-483 AC1: how it opens', () => {
	it('MA-483 AC1: its leaf turns, what is below slides from where it was, and its story and its time unfold', () => {
		const s = stage();
		s.open.toggle(s.card, ONE, 0, s.press, '');
		expect(s.live()).toEqual(expect.arrayContaining(['face', 'other', 'story', 'went', 'today', 'lit', 'foot']));
		expect(s.live()).not.toContain('dock');
		const of = (name: string) => s.plays.find((p) => p.name === name)?.frames;
		expect(of('face')?.[1]?.transform).toBe('rotateY(-180deg)');
		// the page came down until the top of the day was near its roof, and every slide starts from where it was seen
		expect(s.scrolled()).toBe(84);
		expect(of('foot')?.[0]?.transform).toBe('translateY(-116px)');
		expect(of('card')?.[0]?.clipPath).toContain('200px');
		for (const { frames } of s.plays)
			for (const frame of frames) expect(['transform', 'clipPath']).toEqual(expect.arrayContaining(Object.keys(frame)));
		expect(s.heights).toEqual(['180px']);
		s.open.close(s.card);
		expect(of('folding')?.[1]?.clipPath).toBe('inset(0 -12px 100% -12px)');
		expect(s.plays.filter((p) => p.name === 'face').at(-1)?.frames[0]?.transform).toBe('rotateY(-180deg)');
	});

	it('MA-483 AC1: another of the same day leaves the leaf as it is, and so does a way on to its month', () => {
		const s = stage();
		s.open.toggle(s.card, ONE, 0, s.press, '');
		const turns = () => s.plays.filter((p) => p.name === 'face').length;
		s.open.toggle(s.card, { on: ONE.on, id: undefined }, 0, s.press, '');
		s.open.close(s.card, false);
		expect(turns()).toBe(1);
	});

	it('MA-483 AC1: a paid leaf has no other side to turn to', () => {
		const s = stage({ turns: false, inPage: false });
		s.open.toggle(s.card, ONE, 0, s.press, '');
		expect(s.live()).not.toContain('face');
		expect(s.scrolled()).toBe(0);
	});

	it('MA-483 AC4: under Reduce Motion it is open at once, nothing plays, and the page still shows it', () => {
		const s = stage({ reduced: true });
		s.open.toggle(s.card, ONE, 0, s.press, '');
		s.open.toggle(s.card, TWO, 0, s.press, '');
		expect([s.open.at(0)?.id, s.open.leaving, s.plays, s.timers.size]).toEqual(['2', undefined, [], 0]);
		expect(s.scrolled()).toBe(84);
	});

	it('MA-483 AC1: fast presses leave one open and one motion each', () => {
		const s = stage();
		for (const what of [ONE, TWO, ONE, ONE, TWO, TWO, ONE]) s.open.toggle(s.card, what, 0, s.press, '');
		expect(s.open.at(0)?.id).toBe('1');
		expect(s.live().filter((name) => name === 'story')).toHaveLength(1);
		expect(s.timers.size).toBe(1);
		s.ring();
		expect([s.live(), s.open.leaving, s.timers.size]).toEqual([[], undefined, 0]);
	});

	it('MA-483 AC1: the page moves only for what is hidden, and never takes the top of it away', () => {
		expect(reach({ top: 100, bottom: 300 }, 16, 700)).toBe(0);
		expect(reach({ top: 500, bottom: 800 }, 16, 700)).toBe(100);
		expect(reach({ top: 60, bottom: 900 }, 16, 700)).toBe(44);
		expect(reach({ top: 10, bottom: 900 }, 16, 700)).toBe(0);
	});
});
