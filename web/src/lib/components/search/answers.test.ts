// MA-502: every way the search can answer is drawn whole: the wall, many, one, a slip, and nothing at all.
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { TestIDs } from '#lib/test-ids.ts';
import AnswersCase from './AnswersCase.svelte';
import { source } from './made-up.ts';

interface Asked {
	words?: string;
	hidden?: boolean;
	phone?: boolean;
	asks?: boolean;
}

function drawn({ words = '', hidden = false, phone = false, asks = false }: Asked = {}): string {
	const onask = asks ? () => undefined : undefined;
	return render(AnswersCase, { props: { source: source({ hidden }), words, hidden, phone, onask } }).body;
}

const counted = (html: string, id: string) => html.split(`data-testid="${id}"`).length - 1;
/** What each list of options holds, tag for tag. */
function listboxes(html: string): string[] {
	return html
		.split('role="listbox"')
		.slice(1)
		.map((rest) => {
			let depth = 1;
			for (const tag of rest.matchAll(/<(\/?)div\b/g)) {
				depth += tag[1] ? -1 : 1;
				if (depth === 0) return rest.slice(0, tag.index);
			}
			return rest;
		});
}
const css = (file: string) => readFileSync(new URL(`../../styles/${file}`, import.meta.url), 'utf8');
const options = (html: string) => html.split('role="option"').length - 1;

/** What one rule of the search's own styles sets. */
const rule = (selector: string): string =>
	css('search.css').split(`\n${selector} {\n`)[1]?.split('\n}')[0] ?? expect.fail(selector);

it('MA-502: in a phone’s sheet whose a record is, and where, is read whole, and no line begins or ends with a dot', () => {
	const line = rule('.sht :is(.fnd-row, .fnd-mini) .fnd-l2');
	for (const set of ['flex-wrap: wrap', 'white-space: normal', 'overflow: visible', 'clip-path: inset(0 0 0 12px)'])
		expect(line).toContain(set);
	expect(rule('.sht :is(.fnd-row, .fnd-mini) .fnd-l2 > span')).toContain('padding-left: 12px');
});

describe.each([
	{ name: 'on a laptop', phone: false },
	{ name: 'in a phone’s sheet', phone: true }
])('MA-502: the answers $name', ({ phone }) => {
	it('MA-502: with nothing typed every type is there, and no record is called found', () => {
		const html = drawn({ phone });
		expect(counted(html, TestIDs.findType)).toBeGreaterThan(3);
		expect(html).not.toMatch(/\d+ found/);
		expect(counted(html, TestIDs.findNone)).toBe(0);
	});

	it('MA-502: a word with several answers counts them, and each is an option the arrows reach', () => {
		const html = drawn({ words: 'fund', phone });
		expect(html).toContain('2 found');
		expect(options(html)).toBeGreaterThanOrEqual(2);
	});

	it('MA-502: one answer alone is drawn large, with no list under it', () => {
		const html = drawn({ words: 'world', phone });
		expect(options(html)).toBe(1);
		expect(counted(html, TestIDs.findRecord)).toBe(1);
		expect(html).not.toMatch(/\d+ found/);
	});

	it('MA-502 R2-f702: one answer that a slip was taken for says for which word, and offers no “them”', () => {
		const html = drawn({ words: 'bulliom', phone });
		expect(options(html)).toBe(1);
		expect(html).toContain('1 found for “bullion”');
		expect(counted(html, TestIDs.findShow)).toBe(0);
	});

	it('MA-502: one answer alone goes across the panel: no rule of the records’ pages has a width for it', () => {
		const shape = /class="fnd-lead (\w+)/.exec(drawn({ words: 'world', phone }))?.[1] ?? expect.fail();
		expect(css('search.css')).toContain(`.fnd-lead.${shape}`);
		expect(css('records.css')).not.toMatch(new RegExp(`\\.${shape}\\b`));
	});

	it('MA-502: with no answer it says so, shows no record, and the chat is offered only where there is one', () => {
		const html = drawn({ words: 'zzz', phone });
		expect(counted(html, TestIDs.findNone)).toBe(1);
		expect(counted(html, TestIDs.findRecord)).toBe(0);
		expect(counted(html, TestIDs.findAsk)).toBe(0);
		expect(counted(drawn({ words: 'zzz', phone, asks: true }), TestIDs.findAsk)).toBe(1);
	});

	it('MA-502 R1-f711: the list holds its options and their groups alone; what says, leads on and clears is beside it', () => {
		for (const words of ['', 'fund', 'deposits', 'world', 'annuity', 'zzz']) {
			const html = drawn({ words, phone, asks: true });
			for (const list of listboxes(html)) {
				expect(list.replace(/role="(?:option|group|presentation|img)"/g, ''), words).not.toContain('role=');
				expect(list, words).not.toMatch(/<(?:button|a|p|input)[ >]/);
			}
			const held = listboxes(html).reduce((n, list) => n + options(list), 0);
			expect(held, words).toBe(options(html));
		}
	});

	it('MA-502 R1-f710: an option says aloud what it shows, when it ends and the best one’s facts, and masked the same', () => {
		const said = (words: string, hidden = false) =>
			[...drawn({ words, hidden, phone }).matchAll(/role="option"[^>]*aria-label="([^"]*)"|aria-label="([^"]*)"[^>]*role="option"/g)].map((m) => m[1] ?? m[2] ?? ''); // prettier-ignore
		const [best = '', ...rows] = said('lotus bank');
		expect(best).toContain('Matures');
		expect(best).toContain('Apr 2028');
		expect(best).toContain('Open its page');
		expect(rows.join()).toContain('Mar 2027');
		for (const label of said('lotus bank', true)) expect(label).not.toMatch(/[£₹$€]\s?\d/);
	});

	it('MA-502: amounts hidden put none in the page, whatever is asked', () => {
		for (const words of ['', 'fund', 'world', 'zzz'])
			expect(drawn({ words, hidden: true, phone }), words).not.toMatch(/[£₹$€]\s?\d/);
		expect(drawn({ words: 'world', phone })).toMatch(/[£₹$€]\s?\d/);
	});
});
