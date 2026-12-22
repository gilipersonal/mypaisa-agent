// MA-466: every figure of a deposit that a slip gave opens that slip, at the line it is read on, in the mark MA-463
// picked (1a). The deposits are household-v5's, made up, and so are the files.
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { assetQuery, assetsQuery } from '#lib/api/queries.ts';
import type { OpenLink } from '#lib/api/documents.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import { TestIDs } from '#lib/test-ids.ts';
import { NO_FILTERS, type FileRow, type RecordSheet, type RowSource } from '#lib/wealth/records.ts';
import { viewerFileOf, type KeptFiles } from './kept-files.ts';

const FIELD: Partial<Record<string, string>> = {
	principal: 'principal',
	payout: 'monthly_payout',
	rate: 'rate',
	opened: 'opened',
	matures: 'maturity_date'
};
const SLIP: FileRow = {
	id: 'doc_s',
	name: 'slip.jpg',
	note: 'Photo',
	label: 'Picture',
	gave: [{ text: 'Gave the rate.' }],
	marks: [
		{ id: 'rate', label: 'Rate', text: '7.3%', top: 0.4, height: 0.05 },
		{ id: 'opened', label: 'Opening date', text: 'Wed 2 Apr 2025' }
	]
};
const from = (mark: string, open: boolean): RowSource =>
	open ? { kind: 'file', file: 'doc_s', n: 1, mark } : { kind: 'file' };

/** A deposit's sheet as the api sends it once its slip is tied to its figures. */
function tied(sheet: RecordSheet, open = true): RecordSheet {
	const marked = <T extends { id: string; source?: RowSource }>(x: T): T => {
		const field = FIELD[x.id];
		return field ? { ...x, source: from(field, open) } : x;
	};
	return {
		...sheet,
		valueSource: from('principal', open),
		sections: sheet.sections.map((s) => {
			if (s.kind === 'stats' || s.kind === 'payout' || s.kind === 'payouts')
				return { ...s, stats: s.stats.map(marked) };
			if (s.kind === 'details') return { ...s, rows: s.rows.map(marked) };
			return s.kind === 'files' ? { ...s, rows: open ? [SLIP] : [] } : s;
		})
	};
}

async function drawn(id: string, change: (s: RecordSheet) => RecordSheet): Promise<string> {
	const source = new StubWealthSource(new StubHousehold());
	const read = source.asset.bind(source);
	source.asset = async (...args) => change(await read(...args));
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	await client.query(assetsQuery(source, 'household', 'GBP', NO_FILTERS));
	await client.query(assetQuery(source, id, 'GBP'));
	return render(PageAskCase, { props: { page: 'assets', source, client, id } }).body;
}
/** The name each mark is read aloud by, in the order they are drawn. */
const marks = (html: string) =>
	[...html.matchAll(/<button[^>]*>/g)]
		.map(([tag]) => tag)
		.filter((tag) => tag.includes(`data-testid="${TestIDs.sourceOpen}"`))
		.map((tag) => /aria-label="([^"]*)"/.exec(tag)?.[1]);

describe('MA-466: a deposit’s figures open the slip they were read from', () => {
	it('MA-466 AC1: a monthly deposit’s amount, payout, rate and dates each have the mark', async () => {
		expect(marks(await drawn('mis_1', tied))).toEqual([
			'The amount: open picture',
			'Paid out: open picture',
			'Rate: open picture',
			'Opened: open picture',
			'Opened: open picture',
			'Matures or ends: open picture'
		]);
	});

	it('MA-466 AC1: so do a term deposit’s, and a figure no file gave has none', async () => {
		const names = marks(await drawn('fixed_deposit_3', tied));
		expect(names).toContain('The amount: open picture');
		expect(names).toContain('Matures: open picture');
		expect(names.some((n) => n?.startsWith('At maturity'))).toBe(false);
	});

	it('MA-466 AC2: a mark opens the slip with its own line lit', () => {
		const link = (): Promise<OpenLink> => Promise.reject(new Error('not asked'));
		const kept: KeptFiles = {
			record: 'A deposit',
			rows: [SLIP],
			parts: { ask: link, save: () => undefined, now: () => new Date(0) },
			open: () => undefined
		};
		const at = (field: string) => {
			const s = from(field, true);
			return viewerFileOf(kept, s, s.mark)?.lit;
		};
		expect(at('rate')).toEqual({ top: 0.4, height: 0.05 });
		expect(at('opened')).toBeUndefined();
	});

	it('MA-466 AC3: with no slip tied no figure has a mark; one the reader may not open is named and opens nothing', async () => {
		const plain = await drawn('mis_1', (s) => s);
		expect(marks(plain)).toEqual([]);
		expect(plain).not.toContain('From a file');
		const shut = await drawn('mis_1', (s) => tied(s, false));
		expect(marks(shut)).toEqual([]);
		expect(shut.match(/From a file/g)).toHaveLength(6);
	});
});
