// MA-489 (1a): on an asset's page a thing is said once, a phone's last row is full, and nothing hidden is given away by
// a length or a sentence. The documents are the backend's own, from made-up households.
import { readFileSync } from 'node:fs';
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
import type { RecordEdit, RecordSheet, RowSource, SheetSection } from '#lib/wealth/records.ts';
import { summed, type Col } from './graph-columns.ts';
import { HOME } from './home-samples.ts';
import { editTitle, factSpans, footOf, footSpans, partsOf, untold, type FootTile } from './page.ts';

const golden = (file: string): RecordSheet =>
	sheetSeam(
		JSON.parse(
			readFileSync(
				fileURLToPath(new URL(`../../../../../../backend/tests/golden/${file}.json`, import.meta.url)),
				'utf8'
			)
		) as components['schemas']['RecordSheet']
	);
const pictureOf = (sheet: RecordSheet) => {
	if (!sheet.picture) throw new Error(`${sheet.id} has no picture`);
	return sheet.picture;
};
const footIn = (sheet: RecordSheet, hidden = false): FootTile[] => {
	const picture = hidden ? untold(pictureOf(sheet)) : pictureOf(sheet);
	return footOf(picture, partsOf(sheet, picture), hidden);
};
const phone = (styles: readonly string[]) => styles.map((s) => /--s:(\d+)/.exec(s)?.[1]);
const card = (sheet: RecordSheet, hidden = false): string => {
	const source = new StubWealthSource(new StubHousehold());
	const client = new QueryClient();
	client.setQueryData(assetQuery(source, sheet.id, 'GBP').queryKey, sheet);
	const { body } = render(PageAskCase, { props: { page: 'assets', source, client, hidden, id: sheet.id } });
	return body.slice(body.indexOf('<article class="rec"'), body.indexOf('</article>'));
};
const bare = (sections: SheetSection[]): RecordSheet => ({
	id: 'fd',
	kind: 'asset',
	over: 'Fixed deposit · India · Akash’s',
	title: 'Fixed deposit · Lotus Bank',
	sub: '',
	value: { amount: '1000', currency: 'INR' },
	chips: [],
	sections,
	admin: true,
	ask: 'Ask about it',
	update: 'Update it'
});
const AT_REST = { today: '2026-12-02', rest: [{ text: 'At rest.' }] };
const edit = (field: string, label: string): RecordEdit => ({
	recordId: 'fd',
	field,
	kind: 'text',
	label,
	current: '1',
	note: ''
});

describe('MA-489 1a: a thing is said once', () => {
	const source: RowSource = { kind: 'file', file: 'doc1', n: 1 };
	const details = (value: string): SheetSection => ({
		kind: 'details',
		title: 'Key details',
		aside: '',
		rows: [{ id: 'opened', label: 'Opened', value, edit: edit('opened', 'Opened'), source }]
	});
	const facts = [
		{ id: 'opened', label: 'Opened', text: 'Tue 10 Mar 2026' },
		{ id: 'whose', label: 'Whose', text: 'Akash’s' }
	];

	it('a figure round the picture takes the pencil and the file of the detail that says it again', () => {
		const parts = partsOf(bare([details('Tue 10 Mar 2026')]), { ...AT_REST, facts });
		expect(parts.details?.on).toEqual([]);
		expect(parts.facts[0]).toMatchObject({ edit: { field: 'opened' }, source });
	});

	it('a detail that says something else stays, with its own pencil', () => {
		const parts = partsOf(bare([details('Wed 11 Mar 2026')]), { ...AT_REST, facts });
		expect(parts.details?.on.map((r) => r.id)).toEqual(['opened']);
		expect(parts.facts[0]?.edit).toBeUndefined();
	});

	it('what a pension may pay later stands beside its graph, and not again among its details', () => {
		const html = card(golden('pensions/grew')).replace(/<[^>]+>/g, ' ');
		expect(html.split('May pay later').length - 1).toBe(1);
	});

	it('one figure that the picture already says makes no row of its own', () => {
		expect(partsOf(bare([]), { ...AT_REST, facts: [{ id: 'a', label: 'A', text: 'B', drawn: true }] }).facts).toEqual(
			[]
		);
	});

	it('what the bars of an account with no dates ask for is not a tile as well', () => {
		const sheet = golden('investments/sheet.isa_m.GBP');
		const lead = partsOf(sheet, pictureOf(sheet)).lead?.section;
		if (lead?.kind !== 'went_in') throw new Error('its picture is the two bars');
		const again = {
			...sheet,
			picture: { ...pictureOf(sheet), notes: [{ label: 'A', title: 'B', text: [{ text: lead.text }] }] }
		};
		expect(footIn(again).map((t) => t.id)).not.toContain('note:0');
	});
});

describe('MA-489 1a: with amounts hidden', () => {
	it('the two bars of an account with no dates have no length', () => {
		const sheet = golden('investments/sheet.isa_m.GBP');
		const widths = (html: string) =>
			[...html.matchAll(/<i class="(?:in|val)[^"]*" style="width: ?([\d.]+)%/g)].map((m) => Number(m[1]));
		expect(widths(card(sheet))).toHaveLength(2);
		expect(widths(card(sheet)).every((w) => w > 0)).toBe(true);
		expect(widths(card(sheet, true))).toEqual([0, 0]);
	});

	it('a hidden number is not said to be shown to everyone', () => {
		const number = (hidden: boolean) => footIn(golden('pensions/grew'), hidden).find((t) => t.id === 'number');
		expect(number(false)?.title).toBe('Shown in full');
		expect(number(false)?.sub[0]?.text).toMatch(/^To everyone /);
		expect(number(true)?.title).toBe('Hidden with the amounts');
		expect(number(true)?.sub[0]?.text).not.toMatch(/^To everyone /);
	});

	it('a sum leaves out nothing taken out, but keeps its place when it is hidden', () => {
		const cols = ['in', 'out', 'now'].map((key) => ({
			key,
			fig: { amount: key === 'out' ? '0' : '5', currency: 'INR' }
		})) as unknown as Col[];
		expect(summed(cols, false).map((c) => c.key)).toEqual(['in', 'now']);
		expect(summed(cols, true).map((c) => c.key)).toEqual(['in', 'out', 'now']);
	});
});

describe('MA-489 1a: tiles and pencils', () => {
	const tile = (id: string, more: Partial<FootTile> = {}): FootTile => ({
		id,
		label: id,
		title: 'No files yet',
		sub: [],
		brief: true,
		over: { kind: 'files' },
		...more
	});

	it('three short tiles share a phone’s last row, and a longer one keeps the last to itself', () => {
		expect(phone(footSpans([tile('a'), tile('b'), tile('c')]))).toEqual(['3', '3', '3']);
		expect(phone(footSpans([tile('a'), tile('b', { brief: false }), tile('c')]))).toEqual(['2', '2', '1']);
	});

	it('a figure with a pencil and a file still shares its row on a phone: the file goes under it', () => {
		const source: RowSource = { kind: 'file', file: 'doc1', n: 1 };
		const facts = [
			{ id: 'gain', label: 'Gain', text: '1' },
			{ id: 'bought', label: 'Price paid', text: '2', edit: edit('bought', 'Bought for'), source }
		];
		expect(phone(factSpans(facts))).toEqual(['2', '2']);
	});

	it('names what is corrected in words that follow "Correct"', () => {
		expect(editTitle(edit('principal', 'Put in'))).toBe('Correct what was put in');
		expect(editTitle(edit('maturity_date', 'Matures or ends'))).toBe('Correct the day it matures or ends');
		expect(editTitle(edit('held_with', 'Held with'))).toBe('Correct who it is held with');
	});

	it('an MIS’s value is corrected as what was put in, from its own pencil and no other', () => {
		const sheet = { ...golden('assets/asset.akash.mis_1.GBP'), picture: AT_REST };
		expect(sheet.valueEdit?.field).toBe('principal');
		const html = card(sheet);
		expect(html.match(/ id="[^"]*-e-principal"/g)).toHaveLength(1);
		expect(html).not.toContain('-e-value"');
	});

	it('no part of a house wears the badge’s class', () => {
		const lines = [...card(HOME).matchAll(/class="([^"]*\bhom-[^"]*)"/g)].map((m) => (m[1] ?? '').split(' '));
		expect(lines.flat()).toContain('hom-line');
		expect(lines.flat()).not.toContain('lit');
		// the class is only there once lit, so the source is what says which one it is
		const source = readFileSync(fileURLToPath(new URL('./Home.svelte', import.meta.url)), 'utf8');
		expect(source).not.toMatch(/class:lit\b/);
	});
});
