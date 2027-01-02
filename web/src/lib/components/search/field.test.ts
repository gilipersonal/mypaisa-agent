// MA-502: the field on a wide page and in a phone's sheet, and what its styles promise on the smallest phones.
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { FindIDs } from './ids.ts';
import { Finder } from './finder.svelte.ts';
import FinderCase from './FinderCase.svelte';
import { source } from './made-up.ts';

const css = readFileSync(new URL('../../styles/search.css', import.meta.url), 'utf8').replace(/\s+/g, ' ');
/** What a media query's block holds. */
function inside(query: string): string {
	return css
		.split(`@media (${query}) {`)
		.slice(1)
		.map((rest) => {
			let depth = 1;
			for (let i = 0; i < rest.length; i++) {
				if (rest[i] === '{') depth++;
				else if (rest[i] === '}' && --depth === 0) return rest.slice(0, i);
			}
			return rest;
		})
		.join(' ');
}

describe('MA-502: the field', () => {
	it('MA-502 QA-s6: a phone that is turned is another page, and the question is asked there still, open and in its words', () => {
		const from = source();
		const finder = new Finder(
			() => from,
			() => false
		);
		finder.type('lotus');
		finder.open = true;
		const at = (phone: boolean) => render(FinderCase, { props: { finder, source: from, phone } }).body;
		expect(at(true)).toMatch(/fnd-open has[\s\S]*lotus/);
		const wide = at(false);
		expect(wide).toContain('value="lotus"');
		expect(wide).toContain('role="listbox"');
		expect(at(true)).toMatch(/fnd-open has[\s\S]*lotus/);
		expect([finder.open, finder.text]).toEqual([true, 'lotus']);
		expect(wide).toContain(`data-testid="${FindIDs.clear}"`);
	});

	it('MA-502 QA-s9: on the smallest phone only the round one on the sheet has no clear button: the field itself has', () => {
		const small = inside('max-width: 359px');
		const hides = [...small.matchAll(/([^{}]*\.fnd-wipe[^{}]*)\{([^{}]*)\}/g)];
		expect(hides.map((m) => m[1]?.replace(/\/\*.*\*\//, '').trim())).toEqual(['.fnd.low > .fnd-wipe']);
	});

	it('MA-502 QA-s5: on the smallest phone a name and its amount share a line only where both fit, and the part wraps', () => {
		const small = inside('max-width: 359px');
		expect(small).toMatch(/:has\(> \.fnd\.low\) > :is\(\.asl-hd, \.dr-hd\) \{ display: flex; flex-wrap: wrap;/);
		expect(small).toMatch(/> :is\(\.asl-no, \.asl-lits\) \{[^}]*white-space: normal;/);
	});

	it('MA-502 R1-f713: an answer the arrows are at is ringed in a phone’s sheet as on a wide page', () => {
		for (const what of [':is(.fnd-row, .fnd-mini, .fnd-cell)', '.fnd-way', '.fnd-t'])
			expect(css.split(`:is(.wide, .keyed) ${what}.is-on { `)[1]?.split('}')[0], what).toContain('box-shadow');
	});

	it('MA-502 QA2-s1: a small picture is as large with one type as with all of them', () => {
		const rules = [...css.matchAll(/([^{}]*\.fnd-cell\b[^{}]*> \.fnd-pic) \{([^{}]*)\}/g)];
		const last = (of: RegExp, wide: boolean) =>
			rules
				.filter(([, name = '']) => wide || !name.includes('.wide'))
				.flatMap(([, , body = '']) => of.exec(body)?.[1] ?? [])
				.at(-1);
		expect(rules.some(([, , body = '']) => /padding:[^;]*%/.test(body))).toBe(false);
		for (const wide of [true, false]) {
			const [width, pad] = [last(/(?:^|[^-])width: (\d+)px/, wide), last(/padding: (\d+)px/, wide)].map(Number);
			expect((width ?? 0) - 2 * (pad ?? 0), wide ? 'wide' : 'phone').toBeGreaterThanOrEqual(42);
		}
	});

	it('MA-502 QA2-s2: on a phone on its side what narrows and the field share a line, so that the answers keep their room', () => {
		const low = inside('max-height: 430px) and (min-width: 560px');
		expect(low).toMatch(/\.fnd-foot \{ flex-direction: row;/);
		expect(low).toMatch(/\.sht\.fnd-sheet \{ top: 0 !important; height: 100% !important;/);
		// a low panel holds its card to its own height
		expect(css).toContain('min-height: min(420px, var(--pane));');
	});
});
