// MA-489, MA-501: an asset's page, its island with everything round it, over the documents in `backend/tests/golden/`, which the backend
// writes from made-up households. Whatever today's page let an admin correct is still there to correct, nothing a member
// may not read is drawn or heard, and a record the api sends no picture of is drawn as it was.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { assetQuery } from '#lib/api/queries.ts';
import { sheetSeam } from '#lib/api/wealth-api.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import { TestIDs } from '#lib/test-ids.ts';
import type { Picture } from '#lib/wealth/picture.ts';
import type { RecordEdit, RecordSheet } from '#lib/wealth/records.ts';
import OpenedCase from './OpenedCase.svelte';
import { footOf, partsOf, untold, type Over } from './page.ts';

const DIR = fileURLToPath(new URL('../../../../../../backend/tests/golden/', import.meta.url));
const read = (file: string) =>
	JSON.parse(readFileSync(`${DIR}${file}`, 'utf8')) as components['schemas']['RecordSheet'];
const named = (folder: string, which: RegExp) =>
	readdirSync(`${DIR}${folder}`)
		.filter((f) => which.test(f))
		.map((f) => `${folder}/${f}`);
const FILES = [
	...named('assets', /^asset\.akash\..*\.GBP\.json$/),
	...named('investments', /^sheet\..*\.GBP\.json$/),
	...named('pensions', /^(?!reader|rows).*\.json$/)
];
/** Each document as the api sends it with a picture: its own where it has one, else one with nothing drawn. */
const pictured = (file: string): RecordSheet & { picture: Picture } => {
	const sheet = sheetSeam(read(file));
	return { ...sheet, picture: sheet.picture ?? { today: '2026-12-02', rest: [{ text: 'This is the record.' }] } };
};

/** Removes every match until none is left, so nothing a removal joins back together survives (CodeQL). */
function stripAll(s: string, pattern: RegExp): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, '');
	}
	return out;
}
const clean = (html: string) => stripAll(html, /<!--[^>]*-->/g);
const words = (html: string) =>
	stripAll(clean(html), /<[^>]+>/g)
		.replace(/\s+/g, ' ')
		.trim();
const count = (s: string, part: string) => s.split(part).length - 1;
/** An amount in what is read or heard; a day's exchange rate is nobody's money and stays (mask.ts). */
const leaks = (html: string) => stripAll(html, /£1 = [₹$€][\d.,]+/g).match(/[£₹$€]\s?\d[\d,.]*/g) ?? [];

/** The Assets screen with one record open, as the shell draws it. */
function page(sheet: RecordSheet, hidden = false): string {
	const source = new StubWealthSource(new StubHousehold());
	const client = new QueryClient();
	client.setQueryData(assetQuery(source, sheet.id, 'GBP').queryKey, sheet);
	return clean(render(PageAskCase, { props: { page: 'assets', source, client, hidden, id: sheet.id } }).body);
}
/** The record's own card, without the page's head. */
const card = (html: string) => html.slice(html.indexOf('<article class="rec"'), html.indexOf('</article>'));
const opened = (sheet: RecordSheet, what: Over, more: { editing?: string; masked?: boolean } = {}) =>
	clean(render(OpenedCase, { props: { sheet, what, ...more } }).body);
const foot = (sheet: RecordSheet & { picture: Picture }, masked = false) => {
	const picture = masked ? untold(sheet.picture) : sheet.picture;
	return footOf(picture, partsOf(sheet, picture), masked);
};

/** Every correction in a document, wherever it hangs; a payment's own, in the list of every payment, is the list's. */
function editsIn(value: unknown, inHistory = false): { field: string; inHistory: boolean }[] {
	if (typeof value !== 'object' || value === null) return [];
	if (Array.isArray(value)) return value.flatMap((v) => editsIn(v, inHistory));
	if ('recordId' in value && 'field' in value) return [{ field: (value as RecordEdit).field, inHistory }];
	return Object.entries(value).flatMap(([k, v]) => editsIn(v, inHistory || k === 'history'));
}

describe('MA-489 1a: every correction of the page before is still on the page, or one press away', () => {
	it.each(FILES)('%s', (file) => {
		const { picture, ...before } = pictured(file);
		const sheet = { ...before, picture };
		const html = card(page(sheet));
		expect(html).toContain(TestIDs.picture);
		const over = foot(sheet).map((t) => opened(sheet, t.over));
		const everything = [html, ...over].join('');
		// payments and balances keep the list that holds their pencils
		const ledger = before.sections.find((s) => s.kind === 'ledger');
		if (ledger) expect(html).toMatch(/-e-event\.\d+\.amount"|mp\.ledger\.tab/);
		const missing = editsIn([before.valueEdit, before.sections.filter((s) => s !== ledger)])
			.filter((e) => !e.inHistory && !everything.includes(`-e-${e.field}"`))
			.map((e) => e.field);
		expect(missing).toEqual([]);
		// one pencil is where the focus goes back to, never two
		const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
		expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
	});
});

describe('MA-489 1a: what the page draws', () => {
	const DEPOSIT = 'assets/asset.akash.mis_1.GBP.json';
	const fd = pictured(DEPOSIT);

	it('reads as words, with nothing missing in them, for every record', () => {
		for (const file of FILES) {
			const sheet = pictured(file);
			const said = words([card(page(sheet)), ...foot(sheet).map((t) => opened(sheet, t.over))].join(' '));
			expect(said, file).not.toMatch(/undefined|NaN|\[object|Infinity/);
			expect(said, file).toContain(sheet.title.replaceAll('&', '&amp;'));
		}
	});

	it('with amounts hidden, draws and says no amount, for every record', () => {
		for (const file of FILES) {
			const sheet = pictured(file);
			const said = [card(page(sheet, true)), ...foot(sheet, true).map((t) => opened(sheet, t.over, { masked: true }))];
			expect(leaks(said.join(' ')), file).toEqual([]);
		}
	});

	it('names what it is, says it at rest, and has one place that is read out', () => {
		const html = card(page(fd));
		expect(html).toContain(`aria-labelledby="${/ aria-labelledby="([^"]+)"/.exec(html)?.[1] ?? ''}"`);
		expect(count(html, 'aria-live=')).toBe(1);
		expect(words(html)).toContain(words(fd.picture.rest.map((b) => b.text ?? '').join('')));
		expect(count(html, 'Update<')).toBe(1);
	});

	it('a record with no picture, a debt and a record nobody has are drawn as before', () => {
		const { picture: _none, ...before } = fd;
		const html = page(before);
		expect(html).not.toContain(TestIDs.picture);
		expect(html).toContain('class="backl"');
	});

	it('a member who is not an admin has no pencil and no Update, and reads who can', () => {
		const drop = (v: unknown): unknown =>
			Array.isArray(v)
				? v.map(drop)
				: typeof v === 'object' && v !== null
					? Object.fromEntries(
							Object.entries(v).flatMap(([k, x]) => (/^(edit|edits|valueEdit|whatIf)$/.test(k) ? [] : [[k, drop(x)]]))
						)
					: v;
		const sheet = { ...(drop(fd) as typeof fd), admin: false, lock: 'Only an admin corrects a figure; Akash is one.' };
		const html = card(page(sheet));
		expect(html).not.toMatch(/-e-|mp\.correct\.figure|Update</);
		expect(html).not.toContain(TestIDs.pictureTry);
		expect(html).toContain(TestIDs.correctLock);
	});
});

describe('MA-489 1a: the figures round it, its sum and its What if', () => {
	const gbp = (amount: string) => ({ amount, currency: 'GBP' as const });
	const base = pictured('assets/asset.akash.mis_1.GBP.json');
	const whole: RecordSheet & { picture: Picture } = {
		...base,
		picture: {
			today: '2026-12-02',
			rest: [{ fig: gbp('190600') }, { text: ' is owned.' }],
			says: [{ key: 'own', text: [{ text: 'Owned outright.' }], apart: true }],
			facts: [
				{ id: 'owned', label: 'Owned', fig: gbp('190600'), apart: true, lights: ['own'] },
				{ id: 'units', label: 'Shares', text: '220', counts: true },
				{ id: 'rate', label: 'Rate', text: '7.1%', rate: true },
				{ id: 'loan', label: 'Mortgage on it', fig: gbp('221400'), href: '/debts/home_loan', lights: ['loan'] },
				{ id: 'bad', label: 'Elsewhere', text: 'No', href: 'https://example.com/debts/x' }
			],
			sums: [
				{ key: 'in', label: 'put in', fig: gbp('100'), sign: '+' },
				{ key: 'land', label: 'at the end', fig: gbp('120') }
			]
		},
		trail: {
			...(base.trail ?? { title: 'How it got here' }),
			whatIf: { label: 'If the rate were', at: 0, real: true, stops: [{ say: { text: '7%' }, outs: [] }] }
		}
	};
	const html = card(page(whole));

	it('a figure that lights a part is a button; its way to its own page stands beside it', () => {
		expect(count(html, `data-testid="${TestIDs.pictureFact}"`)).toBe(2);
		expect(words(html)).toMatch(/Put in £100.* At the end £120/);
		expect(html).toContain('href="/debts/home_loan"');
		expect(html).not.toContain('example.com');
		expect(html).not.toMatch(/<button[^>]*>(?:(?!<\/button>).)*<(?:a|button)[ >]/s);
	});

	it('the What if stands on the page at the record’s own figure, and says it is only to look at', () => {
		expect(html).toContain('aria-valuetext="7%"');
		expect(count(html, `data-testid="${TestIDs.pictureTry}"`)).toBe(1);
		expect(count(html, `data-testid="${TestIDs.pictureTryRange}"`)).toBe(1);
		expect(words(html)).toContain('It is not a forecast, and nothing is saved.');
		expect(html).not.toContain('Back to the record');
	});

	it('with amounts hidden the What if goes, and so do the shares count and what is owned; the rate stays', () => {
		expect(words(html)).toContain('220');
		const quiet = card(page(whole, true));
		const said = words(quiet);
		expect(quiet).not.toContain(TestIDs.pictureTry);
		expect(said).toContain('7.1%');
		expect(said).not.toMatch(/220|Owned/);
		expect(leaks(quiet)).toEqual([]);
	});

	it('a detail not on record is corrected in its own row', () => {
		const missing = foot(whole).find((t) => t.id === 'missing');
		const field = partsOf(whole, whole.picture).details?.off.find((r) => r.edit)?.edit?.field ?? '';
		expect(missing).toBeDefined();
		if (!missing) return;
		const shut = opened(whole, missing.over);
		const open = opened(whole, missing.over, { editing: field });
		expect(shut).toContain(`id="s-e-${field}"`);
		expect(open).not.toContain(`id="s-e-${field}"`);
		expect(open).toContain('Save');
		expect(open).toContain('data-keeps="nominee"');
	});

	it('what would fill it in opens the chat, and nothing is added here', () => {
		const asks = [{ title: 'What went in', note: 'the first payment', ask: 'Add it' }];
		const sheet = { ...whole, picture: { ...whole.picture, asks } };
		const tile = foot(sheet).find((t) => t.id === 'asks');
		expect(tile?.title).toBe('What went in');
		expect(words(opened(sheet, { kind: 'asks' }))).toContain('Each opens the chat. Nothing is added on this page.');
	});
});

describe('MA-489 1a: what is inside an account, beside its graph', () => {
	const dealing = pictured('investments/sheet.dealing.GBP.json');
	const inside = dealing.sections.find((s) => s.kind === 'inside');
	if (!inside?.foot) throw new Error('its parts were read on another day');

	it('says the day its parts were read, that they do not add up to the balance, and how many units each holds', () => {
		const said = words(card(page(dealing)));
		expect(said).toContain('As read on Mon 30 Nov 2026. The parts come to £5,750, £250 less than the balance.');
		expect(said).toContain('Example Ltd 1,250.5 units');
		expect(said).toContain('Inside this account 3 parts');
		// and where they do add up, it says that
		expect(words(card(page(pictured('investments/sheet.gia.GBP.json'))))).toContain(
			'3 parts, adding up to the balance'
		);
	});

	it('a part known only by its units says those in place of its amount', () => {
		const rows = inside.rows.map(({ fig: _, share: __, shareText: ___, ...r }) => r);
		const sheet = { ...dealing, sections: dealing.sections.map((s) => (s === inside ? { ...inside, rows } : s)) };
		expect(card(page(sheet))).toMatch(/Example Ltd\s*<\/span>\s*<span[^>]*>\s*1,250\.5\s*units/);
	});

	it('with amounts hidden, no part has a length, a share or a count of units', () => {
		const parts = (html: string) => html.slice(html.indexOf('World Index Fund')).split('</section>')[0] ?? '';
		const shown = parts(card(page(dealing)));
		expect(count(shown, 'class="mp-track"')).toBe(3);
		expect(shown).toMatch(/68%.*1,250\.5/s);
		const quiet = parts(card(page(dealing, true)));
		expect(quiet).toContain('World Index Fund');
		expect(words(quiet)).toContain('units');
		expect(quiet).not.toMatch(/class="mp-track"|\d%|1,250/);
	});
});
