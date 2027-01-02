import { readFileSync } from 'node:fs';
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { assetQuery, budgetQuery, debtQuery } from '#lib/api/queries.ts';
import { maskAmounts } from '#lib/privacy/mask.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { nameOf } from '#lib/stub/record-parts.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import { TestIDs } from '#lib/test-ids.ts';
import { PAGE_ASKS, assetAsk, debtAsk, monthAsk, type AskPage } from './ask.ts';
import PageAskCase from './PageAskCase.svelte';

/** Removes Svelte's hydration comments, again until none is left. */
function plain(s: string): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(/<!--[^>]*-->/g, '');
	}
	return out;
}

/** The head's Ask pills a page draws, as a member reads them. */
function asks(html: string): string[] {
	const pills = [
		...plain(html).matchAll(new RegExp(`<button[^>]*data-testid="${TestIDs.pageAsk}"[^>]*>(.*?)</button>`, 'g'))
	];
	return pills.map((m) => stripAll(m[1] ?? '').trim());
}

/** The text a pill reads: its markup stripped until none is left, so no tag can survive one pass (CodeQL). */
function stripAll(text: string): string {
	let out = text;
	for (let prev = ''; prev !== out;) {
		prev = out;
		out = out.replace(/<[^>]*>/g, '');
	}
	return out;
}

const source = () => new StubWealthSource(new StubHousehold());
type Drawn = 'home' | 'assets' | 'debts' | 'budget' | 'projection';
const page = (p: Drawn, extra: Record<string, unknown> = {}) =>
	render(PageAskCase, { props: { page: p, source: source(), ...extra } }).body;

/** Any amount a member could read: a currency and a figure. */
const AMOUNT = /[£₹$€]\s?\d/;

describe('MA-80 AC1: every page but the Admin center has an Ask in its head, with its own question', () => {
	it('the board’s table: each page names itself and starts with its own question, the Admin center has none', () => {
		expect(PAGE_ASKS.home).toEqual({ about: 'Home', question: 'What moved our net worth today?' });
		expect(PAGE_ASKS.assets.question).toBe('Which of our assets grew most this year?');
		expect(PAGE_ASKS.debts.question).toBe('When is each of our debts paid off?');
		expect(PAGE_ASKS.projection.question).toBe('What does the middle path assume?');
		expect(PAGE_ASKS.plans.question).toBe('Which plan moves the projection most?');
		expect(PAGE_ASKS.audit.question).toBe('What changed today, and who changed it?');
		expect(PAGE_ASKS.activity.question).toBe('What happened in my activity this week?');
		expect(PAGE_ASKS.files.question).toBe('Which files have I sent?');
		const pages = Object.keys(PAGE_ASKS) as AskPage[];
		expect(pages).not.toContain('admin');
		const questions = pages.map((p) => PAGE_ASKS[p].question);
		expect(new Set(questions).size).toBe(questions.length);
		for (const p of pages) expect(PAGE_ASKS[p].question.endsWith('?')).toBe(true);
	});

	it('one record names the record: “How is Parag Parikh Flexi Cap doing?”, and the loan its own', () => {
		expect(assetAsk('Parag Parikh Flexi Cap')).toEqual({
			about: 'Parag Parikh Flexi Cap',
			question: 'How is Parag Parikh Flexi Cap doing?'
		});
		expect(debtAsk('Home loan · HDFC').question).toBe('How much is left on Home loan · HDFC, and when does it end?');
	});

	it('Budget names its month: how a closed one went, how the open one goes, the page while it is read', () => {
		expect(monthAsk('October 2026', false)).toEqual({
			about: 'October',
			page: 'Budget',
			question: 'How did October go against the plan?'
		});
		expect(monthAsk('November 2026', true).question).toBe('How is November going against the plan?');
		expect(monthAsk('  ', true)).toBe(PAGE_ASKS.budget);
	});

	it('each page draws its Ask first in the head while its figures are read, naming the page only', () => {
		for (const [p, about] of [
			['home', 'Home'],
			['assets', 'Assets'],
			['debts', 'Debts'],
			['budget', 'Budget'],
			['projection', 'Projection']
		] as const) {
			const html = page(p);
			expect(asks(html), p).toEqual([`Ask about ${about}`]);
			// first among the head's controls: before whose view
			expect(plain(html).indexOf(TestIDs.pageAsk)).toBeLessThan(plain(html).indexOf('Whose view'));
		}
	});

	it('with a record read, the Ask names the record; a record still being read leaves it naming the page', async () => {
		const s = source();
		const client = new QueryClient();
		await client.query(assetQuery(s, 'ppfas', 'GBP'));
		await client.query(debtQuery(s, 'hdfc', 'GBP'));
		const one = (p: 'assets' | 'debts', id: string) =>
			asks(render(PageAskCase, { props: { page: p, id, source: s, client } }).body);
		expect(one('assets', 'ppfas')).toEqual(['Ask about Parag Parikh Flexi Cap']);
		expect(one('debts', 'hdfc')).toEqual(['Ask about Home loan · HDFC']);
		expect(one('assets', 'pune')).toEqual(['Ask about Assets']);
	});

	it('Budget’s Ask names the month on the page, and the in-card Asks the board removes are gone', async () => {
		const s = source();
		const client = new QueryClient();
		const view = await client.query(budgetQuery(s, { view: 'household', currency: 'GBP' }));
		const html = render(PageAskCase, { props: { page: 'budget', source: s, client } }).body;
		const month = view.month.label.split(' ')[0] ?? '';
		expect(asks(html)).toEqual([`Ask about ${month}`]);
		expect(plain(html)).not.toContain('Ask in the chat');
		expect(plain(html).match(/Ask about/g)).toHaveLength(1);
	});
});

describe('MA-475 AC2: a pill that gives way still says its whole name', () => {
	it('the longest record name is whole in its Ask, for a screen reader, whatever the width shows of it', async () => {
		const s = source();
		const client = new QueryClient();
		const longest = [...new StubHousehold().assets].sort((a, b) => nameOf(b).length - nameOf(a).length)[0];
		if (!longest) throw new Error('the household has no asset');
		await client.query(assetQuery(s, longest.id, 'GBP'));
		const html = plain(render(PageAskCase, { props: { page: 'assets', id: longest.id, source: s, client } }).body);
		expect(nameOf(longest).length).toBeGreaterThan(30);
		expect(asks(html)).toEqual([`Ask about ${nameOf(longest)}`]);
	});

	it('the appearance and the eye are named by a label, so each reads the same as an icon alone', () => {
		const pills = [...plain(page('assets')).matchAll(/<button[^>]*class="vpill (?:look|tog)"[^>]*>/g)].map((m) => m[0]);
		expect(pills).toHaveLength(2);
		expect(pills[0]).toMatch(/aria-label="Appearance: [^"]+"/);
		expect(pills[1]).toContain('aria-label="Hide amounts"');
	});
});

describe('MA-80 AC4: a starting question never holds an amount, so Hide amounts leaves it as it is', () => {
	const h = new StubHousehold();
	const every = [
		...Object.values(PAGE_ASKS),
		...h.assets.map((a) => assetAsk(nameOf(a))),
		...h.debts.map((d) => debtAsk(nameOf(d))),
		monthAsk('October 2026', false),
		monthAsk('November 2026', true)
	];

	it('names the page or the record, never a figure, for every page and every record in the household', () => {
		expect(every.length).toBeGreaterThan(20);
		for (const a of every) {
			expect(a.question, a.question).not.toMatch(AMOUNT);
			expect(maskAmounts(a.question, true)).toBe(a.question);
			expect(maskAmounts(a.about, true)).toBe(a.about);
		}
	});

	it('the head draws the same Ask with Hide amounts on as off', () => {
		for (const p of ['home', 'budget', 'assets'] as const) {
			expect(asks(page(p, { hidden: true }))).toEqual(asks(page(p)));
		}
	});

	it('QA2-h5: on a page of 600 to 639 px the appearance is its icon alone, so “Ask about Home” is whole', () => {
		const css = readFileSync(new URL('./header.css', import.meta.url), 'utf8');
		const from = css.indexOf('@container page (max-width: 639px)');
		expect(from).toBeGreaterThan(css.indexOf('@container page (max-width: 759px)'));
		const rules = css.slice(from, css.indexOf('\n}', from));
		expect(rules).toMatch(/\.vpill\.look > \.chv \{\s*display: none;/);
		expect(rules).toMatch(/\.vpill\.look \{\s*width: 44px;\s*padding: 0;/);
		expect(rules).toMatch(/\.vsep \{\s*margin: 0;/);
	});
});
