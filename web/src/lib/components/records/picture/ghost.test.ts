// MA-489 (1a, "a shadow travels"): the shadow that leaves what was pressed for what it belongs to, on a clock a test turns.
import { describe, expect, it } from 'vitest';
import type { LeavesEnv } from '#lib/components/home/month/leaves-motion.ts';
import { Ghost, GHOST_MS, inSight, partners } from './ghost.ts';

type Box = [left: number, top: number, width: number, height: number];

function stage(reduced = false) {
	const timers: { go: () => void; ms: number }[] = [];
	const plays: { frames: Keyframe[]; live: boolean }[] = [];
	const shades: { removed: boolean; style: Record<string, string> }[] = [];
	const never = () => undefined;
	const env: LeavesEnv = {
		reduced: () => reduced,
		curtained: () => false,
		onLift: () => never,
		seen: () => never,
		frame: () => 0,
		cancel: never,
		later: (go, ms) => {
			timers.push({ go, ms });
			return never;
		},
		spring: () => 'ease'
	};
	const ghost = new Ghost(env, () => {
		const shade = { removed: false, style: {} as Record<string, string> };
		shades.push(shade);
		return Object.assign(shade, {
			remove: () => (shade.removed = true),
			getBoundingClientRect: () => ({
				left: parseFloat(shade.style.left ?? '0'),
				top: parseFloat(shade.style.top ?? '0'),
				width: parseFloat(shade.style.width ?? '0'),
				height: parseFloat(shade.style.height ?? '0')
			}),
			animate: (frames: Keyframe[]) => {
				const play = { frames, live: true };
				plays.push(play);
				return { cancel: () => (play.live = false) };
			}
		}) as unknown as HTMLElement;
	});
	return { ghost, timers, plays, shades };
}

const box = ([left, top, width, height]: Box, inside = false) =>
	({
		getBoundingClientRect: () => ({ left, top, width, height }),
		closest: () => (inside ? {} : null)
	}) as unknown as Element;
const page = (found: Element[], asked: string[] = []) =>
	({
		querySelectorAll: (what: string) => {
			asked.push(what);
			return found;
		}
	}) as unknown as ParentNode;
const LAPTOP = { width: 1440, height: 900 };

describe('MA-489 1a: the shadow from what was pressed to what it belongs to', () => {
	it('it goes to the first lit part in sight, and is gone when it arrives', () => {
		const { ghost, timers, plays, shades } = stage();
		const parts = page([box([700, 2000, 80, 40]), box([700, 200, 80, 40])]);
		ghost.go(parts, box([300, 500, 200, 80]), LAPTOP);
		expect(shades).toHaveLength(1);
		expect(shades[0]?.style).toEqual({ left: '700px', top: '200px', width: '80px', height: '40px' });
		expect(plays.length).toBeGreaterThan(0);
		timers.find((t) => t.ms === GHOST_MS)?.go();
		expect(shades[0]?.removed).toBe(true);
	});

	it('with less motion, or with either end off the screen, there is none', () => {
		const still = stage(true);
		still.ghost.go(page([box([0, 100, 10, 10])]), box([0, 200, 10, 10]), LAPTOP);
		expect(still.shades).toHaveLength(0);
		const { ghost, shades } = stage();
		ghost.go(page([box([0, -50, 10, 10])]), box([0, 200, 10, 10]), LAPTOP);
		ghost.go(page([box([0, 100, 10, 10])]), box([0, 1200, 10, 10]), LAPTOP);
		// the tab bar covers the foot of a phone
		ghost.go(page([box([0, 100, 10, 10])]), box([0, 780, 10, 10]), { width: 390, height: 844 });
		expect(shades).toHaveLength(0);
	});

	it('a second press takes the first one’s shadow away', () => {
		const { ghost, shades } = stage();
		ghost.go(page([box([0, 100, 10, 10])]), box([0, 200, 10, 10]), LAPTOP);
		ghost.go(page([box([0, 300, 10, 10])]), box([0, 200, 10, 10]), LAPTOP);
		expect(shades.map((s) => s.removed)).toEqual([true, false]);
		ghost.stop();
		expect(shades.map((s) => s.removed)).toEqual([true, true]);
	});

	it('from the picture it looks for a figure, and from a figure for its part of the picture', () => {
		const asked: string[] = [];
		partners(page([], asked), box([0, 0, 1, 1], true));
		partners(page([], asked), box([0, 0, 1, 1]));
		expect(asked[0]).toContain('.pg-t');
		expect(asked[1]).toContain('.pg-draw');
		expect(inSight({ left: 0, top: 10, width: 0, height: 10 }, 900)).toBe(false);
	});
});
