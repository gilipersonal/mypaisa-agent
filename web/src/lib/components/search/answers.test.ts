// MA-502: every way the search can answer is drawn whole: the wall, many, one, a slip, and nothing at all.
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
const options = (html: string) => html.split('role="option"').length - 1;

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

	it('MA-502: with no answer it says so, shows no record, and the chat is offered only where there is one', () => {
		const html = drawn({ words: 'zzz', phone });
		expect(counted(html, TestIDs.findNone)).toBe(1);
		expect(counted(html, TestIDs.findRecord)).toBe(0);
		expect(counted(html, TestIDs.findAsk)).toBe(0);
		expect(counted(drawn({ words: 'zzz', phone, asks: true }), TestIDs.findAsk)).toBe(1);
	});

	it('MA-502: amounts hidden put none in the page, whatever is asked', () => {
		for (const words of ['', 'fund', 'world', 'zzz'])
			expect(drawn({ words, hidden: true, phone }), words).not.toMatch(/[£₹$€]\s?\d/);
		expect(drawn({ words: 'world', phone })).toMatch(/[£₹$€]\s?\d/);
	});
});
