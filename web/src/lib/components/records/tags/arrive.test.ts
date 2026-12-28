// MA-491 (2a): where the reader is taken once a list has taken a word, in the list by kind and in the smallest household's.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { arrive } from './arrive.ts';

/** A list whose top is at `top` of a window 800 high, and what was focused in it or scrolled. */
function list(top: number, calm = false) {
	const done: string[] = [];
	vi.stubGlobal('window', { innerHeight: 800, matchMedia: () => ({ matches: calm }) });
	const card = {
		getBoundingClientRect: () => ({ top }),
		scrollIntoView: ({ behavior }: ScrollIntoViewOptions) => done.push(`scroll ${String(behavior)}`),
		querySelector: (key: string) => ({ focus: () => done.push(key) })
	};
	return { card: card as unknown as HTMLElement, done };
}
afterEach(() => {
	vi.unstubAllGlobals();
});

describe('a word pressed on a record or the dark card', () => {
	it('MA-491 AC5: from a record’s tag the focus goes to its word in the key, or to the first when all are shown again', () => {
		const { card, done } = list(100);
		arrive(card, 'record', 'locked_in');
		arrive(card, 'record', undefined);
		expect(done).toEqual(['[data-word="locked_in"]', '[data-word]:not(:disabled)']);
	});

	it('MA-491 AC4: a list out of sight comes into view, at once under Reduce Motion; one in sight stays', () => {
		const away = list(-300);
		arrive(away.card, 'card', 'locked');
		expect(away.done).toEqual(['scroll smooth', '#kinds-h']);
		const calm = list(700, true);
		arrive(calm.card, 'record', 'liquid');
		expect(calm.done).toEqual(['scroll auto', '[data-word="liquid"]']);
		const near = list(100);
		arrive(near.card, 'card', 'locked');
		arrive(near.card, undefined, 'locked');
		arrive(undefined, 'record', 'locked');
		expect(near.done).toEqual([]);
	});

	it('MA-491 AC5: both lists take a word, draw it, and only then send the reader on', () => {
		for (const pane of ['KindsPane.svelte', 'ListPane.svelte']) {
			const src = readFileSync(new URL(`../${pane}`, import.meta.url), 'utf8');
			const taken = src.slice(src.indexOf('tags?.taken('), src.indexOf('arrive('));
			expect(taken, pane).toMatch(/flushSync\(turn\)|show\.keep\(pane/);
			expect(src, pane).toMatch(/arrive\(\w+, from, choice\)/);
		}
	});
});
