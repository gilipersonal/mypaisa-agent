// MA-491 (2a): each tag's own movement: it ends where its drawing rests, moves transforms alone, once, and not at all under
// Reduce Motion.
import { describe, expect, it } from 'vitest';
import type { LeavesEnv } from '#lib/components/home/month/leaves-motion.ts';
import { LIQUIDITIES, NATURES } from '#lib/wealth/tags.ts';
import { inTurn, moveTags, movesOf, settles } from './move.ts';

const ALL = [...NATURES, ...LIQUIDITIES];

/** Drawings whose every part is there, and what is played on them. */
function drawn(arts: readonly string[], missing?: string) {
	const plays: { part: string; frames: Keyframe[]; how: KeyframeAnimationOptions; live: boolean }[] = [];
	const at = {
		querySelectorAll: () =>
			arts.map((art) => {
				const parts = new Map<string, unknown>();
				return {
					dataset: { art },
					querySelector: (what: string) => {
						if (what === missing) return null;
						const part = parts.get(what) ?? {
							getAnimations: () =>
								plays.filter((p) => p.live && p.part === what).map((p) => ({ cancel: () => (p.live = false) })),
							animate: (frames: Keyframe[], how: KeyframeAnimationOptions) => {
								plays.push({ part: what, frames, how, live: true });
							}
						};
						parts.set(what, part);
						return part;
					}
				};
			})
	} as unknown as Element;
	return { at, plays };
}
const env = (reduced = false) => ({ reduced: () => reduced, spring: () => 'spring' });

describe('a tag’s drawing moves', () => {
	it('MA-491 AC8: every word has its own, soft and hard, that ends at rest and moves transforms alone', () => {
		const seen = new Set<string>();
		for (const id of ALL)
			for (const hard of [false, true]) {
				const moves = movesOf(id, hard);
				expect(moves.length).toBeGreaterThan(0);
				for (const { frames, ms, after = 0 } of moves) {
					expect(frames.at(-1)?.transform).toMatch(/^(none|rotate\(0deg\)|translateY\(0\) scale\(1\))$/);
					expect(frames.flatMap((f) => Object.keys(f)).filter((k) => !/^(transform|offset|easing)$/.test(k))).toEqual(
						[]
					);
					expect(ms + after).toBeLessThanOrEqual(900);
				}
				seen.add(JSON.stringify(moves));
			}
		expect(seen.size).toBe(14);
	});

	it('MA-491 AC8: one after another, once each; pressed again it starts again', () => {
		const { at, plays } = drawn(['locked_in', 'liquid']);
		moveTags(at, { after: 100, step: 40 }, env());
		expect(plays.map((p) => [p.part, p.how.delay])).toEqual([
			['.tgv-clasp', 100],
			['.tgv-ice', 200],
			['.tgv-water', 140]
		]);
		for (const p of plays) expect([p.how.iterations, p.how.fill]).toEqual([undefined, 'backwards']);
		const one = drawn(['movable'], '.tgv-dash1');
		moveTags(one.at, {}, env());
		moveTags(one.at, { hard: true }, env());
		expect(one.plays.map((p) => [p.part, p.live])).toEqual([
			['.tgv-box', false],
			['.tgv-dash2', false],
			['.tgv-box', true],
			['.tgv-dash2', true]
		]);
		expect(one.plays[0]?.how.easing).toBe('spring');
	});

	it('MA-491 AC8: under Reduce Motion it is simply there', () => {
		const { at, plays } = drawn(ALL);
		moveTags(at, { hard: true }, env(true));
		expect(plays).toEqual([]);
	});

	it('MA-491 AC8: it settles when it is first seen, and under the curtain as that lifts', () => {
		const runs = (curtained: boolean) => {
			const { at, plays } = drawn(['illiquid']);
			let see: () => void = () => undefined;
			let lift: () => void = () => undefined;
			const stops: string[] = [];
			const made: LeavesEnv = {
				...env(),
				curtained: () => curtained,
				seen: (_node, go) => {
					see = go;
					return () => stops.push('seen');
				},
				onLift: (go) => {
					lift = go;
					return () => stops.push('lift');
				},
				frame: () => 0,
				cancel: () => undefined,
				later: () => () => undefined
			};
			const leave = settles(
				() => 60,
				0,
				() => made
			)(at);
			const before = plays.length;
			see();
			const seen = plays.length;
			lift();
			leave?.();
			return [before, seen, plays.length, stops.at(-1)];
		};
		expect(runs(false)).toEqual([0, 1, 1, 'seen']);
		expect(runs(true)).toEqual([0, 0, 1, 'lift']);
	});

	it('MA-491 AC8: rows seen together take turns, twelve at most, and the next lot starts afresh', async () => {
		const first = Array.from({ length: 14 }, inTurn);
		expect([first[0], first[1], first[11], first[13]]).toEqual([60, 105, 555, 555]);
		await new Promise((done) => setTimeout(done, 5));
		expect(inTurn()).toBe(60);
	});
});
