// MA-484 (2a, Follow the money): what moves when a kind is pressed, on a made-up list whose clock a test turns: what is
// played, that a closed kind's records go once their pieces are home, and that a press in the middle of another, or
// Reduce Motion, leaves nothing half way.
import { describe, expect, it } from 'vitest';
import type { LeavesEnv } from '#lib/components/home/month/leaves-motion.ts';
import { KindsShow, barOf, movesWith } from './kinds-show.svelte.ts';

interface Play {
	name: string;
	frames: Keyframe[];
	how: KeyframeAnimationOptions;
	live: boolean;
}

const HEAD = 70;
const BODY = 200;

/** Two kinds in a list, a card after it, all 100 px wide; a body adds 200 px and one that is leaving adds none. */
function list(opts: { above?: () => number; scrolled?: number } = {}) {
	const plays: Play[] = [];
	const at = { open: undefined as string | undefined };
	const main = {
		id: 'main',
		scrollTop: opts.scrolled ?? 0,
		getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 800 })
	};
	const show = new KindsShow(envOf());
	const timers = new Set<{ go: () => void; ms: number }>();
	let reduced = false;
	function envOf(): LeavesEnv {
		const never = () => undefined;
		return {
			reduced: () => reduced,
			curtained: () => false,
			onLift: () => never,
			seen: () => never,
			frame: () => 0,
			cancel: never,
			later: (go, ms) => {
				const timer = { go, ms };
				timers.add(timer);
				return () => timers.delete(timer);
			},
			spring: () => 'ease'
		};
	}
	const node = (name: string, box: () => [number, number, number, number], more: object = {}): HTMLElement => {
		const made = {
			getBoundingClientRect: () => {
				const [left, top, width, height] = box();
				return { left, top, width, height };
			},
			children: [],
			querySelectorAll: () => [],
			animate: (frames: Keyframe[], how: KeyframeAnimationOptions) => {
				const play = { name, frames, how, live: true };
				plays.push(play);
				return { cancel: () => (play.live = false) };
			}
		};
		// what a part says changes as the list does, so its getters stay getters
		return Object.defineProperties(made, Object.getOwnPropertyDescriptors(more)) as unknown as HTMLElement;
	};

	const top = () => 100 + (opts.above?.() ?? 0) - main.scrollTop + (opts.scrolled ?? 0);
	const topOf = (i: number) => top() + i * HEAD + (i > 0 && at.open === 'a' ? BODY : 0);
	const height = () => 2 * HEAD + (at.open ? BODY : 0);
	const kinds = ['a', 'b'].map((id, i) => {
		const piece = (n: number, from: number, part: number) =>
			node(`piece ${id}${String(n)}`, () => [68 + from * 300, topOf(i) + HEAD + n * 50, part * 300, 6], {
				dataset: { at: String(from), part: String(part) }
			});
		const pieces = [piece(0, 0, 0.75), piece(1, 0.75, 0.25)];
		const words = node(`row ${id}`, () => [0, topOf(i) + HEAD, 400, 60]);
		const body = node(`body ${id}`, () => [0, topOf(i) + HEAD, 400, BODY], {
			querySelectorAll: (what: string) => (what === '.kp' ? pieces : [words])
		});
		const bar = node(`bar ${id}`, () => [20, topOf(i) + 50, 100, 10]);
		const head = node(`head ${id}`, () => [0, topOf(i), 400, HEAD], {
			querySelectorAll: () => [bar],
			get nextElementSibling() {
				return at.open === id || show.leaving === id ? body : null;
			}
		});
		return { id, head, body };
	});
	const after = node('after', () => [0, top() + height() + 20, 400, 300], { nextElementSibling: null });
	const card = node('card', () => [0, top() - 40, 400, height() + 40], {
		get offsetHeight() {
			return height() + 40;
		},
		id: '',
		nextElementSibling: after,
		parentElement: main
	});
	const nav = node('nav', () => [0, top(), 400, height()], {
		id: '',
		get children() {
			return kinds.flatMap(({ id, head, body }) => (at.open === id || show.leaving === id ? [head, body] : [head]));
		},
		firstElementChild: kinds[0]?.head,
		nextElementSibling: null,
		parentElement: card,
		closest: () => main,
		querySelector: (what: string) => {
			const found = kinds.find(({ id }) => what.includes(`"${id}"`));
			return found && { closest: () => found.head };
		}
	});
	return {
		...{ show, at, nav, plays, main, timers },
		calm: () => (reduced = true),
		press: (id: string) => {
			const was = at.open;
			const opening = was === id ? undefined : id;
			show.press(nav, { opening, closing: was, turn: () => (at.open = opening) });
		},
		live: (what = '') => plays.filter((p) => p.live && p.name.startsWith(what)),
		ring: () => {
			const now = [...timers];
			timers.clear();
			for (const timer of now) timer.go();
			return now.map((timer) => timer.ms);
		}
	};
}
const text = (play: Play | undefined, i: number) => String(play?.frames.at(i)?.transform);

describe('a kind pressed', () => {
	it('MA-484: its bar goes off in pieces, each from its own slice of the bar, one after another', () => {
		const l = list();
		l.press('a');
		const [first, second] = l.live('piece');
		// the bar is 100 wide from x 20, y 150; the pieces rest 300 to its 100, from x 68, y 170 and 220
		expect(text(first, 0)).toMatch(/^translate\(-48px, -20px\) scale\(0\.333/);
		expect(text(second, 0)).toMatch(/^translate\(-198px, -70px\) scale\(0\.333/);
		expect([text(first, -1), text(second, -1)]).toEqual(['none', 'none']);
		expect([first?.how.delay, second?.how.delay]).toEqual([0, 30]);
	});

	it('MA-484: what is below slides from where it was, the next kind and the card after the list', () => {
		const l = list();
		l.press('a');
		for (const name of ['head b', 'after']) expect(text(l.live(name)[0], 0)).toBe('translateY(-200px)');
		expect(l.live('head a')).toEqual([]);
		expect(l.live('card')).toEqual([]);
	});

	it('MA-484: pressed again, the pieces go home, its records stay till they are there, then go', () => {
		const l = list();
		l.press('a');
		l.press('a');
		expect([l.at.open, l.show.leaving]).toEqual([undefined, 'a']);
		expect(l.live('piece').map((p) => [text(p, 0), p.how.fill])).toEqual([
			['none', 'both'],
			['none', 'both']
		]);
		expect(text(l.live('piece')[0], -1)).toMatch(/^translate\(-48px, -20px\)/);
		expect(text(l.live('head b')[0], 0)).toBe('translateY(200px)');
		expect(l.live('card').map((p) => [text(p, 0), p.how.pseudoElement])).toEqual([
			['scaleY(2.111111111111111)', '::before']
		]);
		expect(l.ring()).toEqual([340]);
		expect(l.show.leaving).toBeUndefined();
	});

	it('MA-484: another kind sends the first one’s home while its own leave, and slides with its line', () => {
		const l = list();
		l.press('a');
		l.press('b');
		expect([l.at.open, l.show.leaving]).toEqual(['b', 'a']);
		expect(l.live('piece').map((p) => p.name)).toEqual(['piece b0', 'piece b1', 'piece a0', 'piece a1']);
		expect(l.live('body b').map((p) => p.frames[0])).toEqual([
			{ clipPath: 'inset(-96px 0 100% 0)' },
			{ transform: 'translateY(200px)' }
		]);
	});

	it('MA-484: pressed again in the middle, only the last press is moving, and it ends at what is true', () => {
		const l = list();
		for (const id of ['a', 'a', 'a', 'b', 'a']) l.press(id);
		expect([l.at.open, l.show.leaving, l.timers.size]).toEqual(['a', 'b', 1]);
		expect(l.live('piece').map((p) => p.name)).toEqual(['piece a0', 'piece a1', 'piece b0', 'piece b1']);
		l.ring();
		expect([l.at.open, l.show.leaving, l.timers.size]).toEqual(['a', undefined, 0]);
		l.show.rest();
		expect(l.live()).toEqual([]);
	});

	it('MA-484: under Reduce Motion, or before it is drawn, it opens and closes and nothing moves', () => {
		const l = list();
		l.calm();
		l.press('a');
		expect(l.at.open).toBe('a');
		l.press('b');
		expect([l.at.open, l.show.leaving, l.plays.length, l.timers.size]).toEqual(['b', undefined, 0, 0]);
		const far = list({ scrolled: 500 });
		far.calm();
		far.press('a');
		far.main.scrollTop += 250;
		far.press('b');
		expect(far.main.scrollTop, 'the kind pressed is still on the page').toBe(610);
		let turned = 0;
		l.show.press(undefined, { opening: 'a', turn: () => (turned += 1) });
		expect(turned).toBe(1);
	});
});

describe('the list stays where it is read', () => {
	it('MA-484: a card above that grows with the kind opened does not push the list', () => {
		const l: ReturnType<typeof list> = list({ above: () => (l.at.open ? 90 : 0) });
		l.press('a');
		expect(l.main.scrollTop).toBe(90);
	});

	it('MA-484: a kind that would end over the top, as the one above it closed, is brought back', () => {
		const l = list({ scrolled: 500 });
		l.press('a');
		l.main.scrollTop += 250;
		l.press('b');
		// b's line would be 80 px over the top: it stands 60 under it
		expect(l.main.scrollTop).toBe(500 + 250 - 80 - 60);
	});
});

/** A list whose lines are 50 px each, one under another, and a card after it. */
function lines(first: readonly string[], reduced = false) {
	const plays: { name: string; frames: Keyframe[]; how: KeyframeAnimationOptions; live: boolean }[] = [];
	const at = { lines: first };
	const never = () => undefined;
	const node = (name: string, top: () => number, more: object = {}): HTMLElement =>
		({
			dataset: { line: name },
			children: [],
			nextElementSibling: null,
			getBoundingClientRect: () => ({ left: 0, top: top(), width: 400, height: 50 }),
			animate: (frames: Keyframe[], how: KeyframeAnimationOptions) => {
				const play = { name, frames, how, live: true };
				plays.push(play);
				return { cancel: () => (play.live = false) };
			},
			...more
		}) as unknown as HTMLElement;
	const made = new Map<string, HTMLElement>();
	const lineOf = (name: string) => {
		const had = made.get(name) ?? node(name, () => at.lines.indexOf(name) * 50);
		made.set(name, had);
		return had;
	};
	const after = node('after', () => at.lines.length * 50 + 20);
	const card = node('card', () => 0, { nextElementSibling: after, parentElement: { id: 'main' } });
	Object.defineProperty(card, 'offsetHeight', { get: () => at.lines.length * 50 });
	const nav = node('nav', () => 0, { parentElement: card, querySelectorAll: () => at.lines.map(lineOf) });
	const show = new KindsShow({
		reduced: () => reduced,
		curtained: () => false,
		onLift: () => never,
		seen: () => never,
		frame: () => 0,
		cancel: never,
		later: () => never,
		spring: () => 'ease'
	});
	return {
		at,
		plays,
		show,
		nav,
		keep: (to: readonly string[]) => {
			show.keep(nav, () => (at.lines = to));
		},
		live: () => plays.filter((p) => p.live).map((p) => [p.name, p.frames[0]])
	};
}

describe('the list kept to a word', () => {
	it('MA-491 AC8: what stays travels from where it was, and the card closes up with it', () => {
		const l = lines(['a', 'b', 'b1', 'c']);
		l.keep(['b', 'c']);
		expect(l.live()).toEqual([
			['b', { transform: 'translateY(50px)' }],
			['c', { transform: 'translateY(100px)' }],
			['card', { transform: 'scaleY(2)' }],
			['after', { transform: 'translateY(100px)' }]
		]);
	});

	it('MA-491 AC8: what comes back opens in its own place, one after another', () => {
		const l = lines(['a', 'c']);
		l.keep(['a', 'b1', 'b2', 'c']);
		expect(l.live()).toEqual([
			['b1', { clipPath: 'inset(0 0 100% 0)' }],
			['b2', { clipPath: 'inset(0 0 100% 0)' }],
			['c', { transform: 'translateY(-100px)' }],
			['after', { transform: 'translateY(-100px)' }]
		]);
		expect(l.plays.slice(0, 2).map((p) => p.how.delay)).toEqual([0, 30]);
	});

	it('MA-491 AC8: pressed again in the middle, only the last press is moving', () => {
		const l = lines(['a', 'b', 'c']);
		l.keep(['c']);
		l.keep(['a', 'b', 'c']);
		expect(l.live().map(([name]) => name)).toEqual(['a', 'b', 'c', 'after']);
		l.show.rest();
		expect(l.live()).toEqual([]);
	});

	it('MA-491 AC8: under Reduce Motion, or before it is drawn, it is simply so', () => {
		const l = lines(['a', 'b'], true);
		l.keep(['b']);
		expect([l.at.lines, l.plays]).toEqual([['b'], []]);
		l.show.keep(undefined, () => (l.at.lines = ['a']));
		expect([l.at.lines, l.plays]).toEqual([['a'], []]);
	});
});

describe('what is measured', () => {
	it('MA-484: a bar in parts is one bar from its first part to its last, and a kind with none has none', () => {
		const part = (left: number, width: number) => ({
			getBoundingClientRect: () => ({ left, top: 5, width, height: 10 })
		});
		const head = (parts: unknown[]) => ({ querySelectorAll: () => parts }) as unknown as Element;
		expect(barOf(head([part(20, 50), part(72, 8), part(82, 18)]))).toEqual({ left: 20, top: 5, width: 80, height: 10 });
		expect(barOf(head([]))).toBeUndefined();
	});

	it('MA-484: a part with no box of its own gives its children', () => {
		const box = (height: number, children: unknown[] = []) =>
			({ getBoundingClientRect: () => ({ height }), children, nextElementSibling: null }) as unknown as HTMLElement;
		const [one, two] = [box(10), box(20)];
		const nav = { children: [one, box(0, [two])], id: '', nextElementSibling: null, parentElement: { id: 'main' } };
		expect(movesWith(nav as unknown as HTMLElement)).toEqual([one, two]);
	});
});
