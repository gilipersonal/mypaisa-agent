// MA-473: every detail has the page to itself, on two sides where there is room, and says the same in both layouts.
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AuditFilters } from '#lib/api/audit.ts';
import { debtQuery, debtsQuery } from '#lib/api/queries.ts';
import DetailSkeleton from '#lib/components/audit/DetailSkeleton.svelte';
import FileCardCase from '#lib/components/audit/FileCardCase.svelte';
import RowDetailCase from '#lib/components/audit/RowDetailCase.svelte';
import RunDetailCase from '#lib/components/audit/RunDetailCase.svelte';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import InvestmentsShape from '#lib/components/records/InvestmentsShape.svelte';
import RecordShape from '#lib/components/records/RecordShape.svelte';
import { StubAuditSource } from '#lib/stub/audit.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { V5, adminOf } from '#lib/stub/oracle.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import { TestIDs } from '#lib/test-ids.ts';

const ALL: AuditFilters = { who: null, record: null, range: { kind: 'all' } };
const SIDES = `data-testid="${TestIDs.detailSides}"`;
const back = { href: '/audit', label: 'All changes' };
const source = () =>
	new StubAuditSource({ me: adminOf().id, scenario: { moment: 'now', loading: false, failOnce: null } });
/** Every word a page says, sorted, so two layouts of the same page compare whatever their order. */
const words = (html: string) =>
	html
		.replace(/<!--[^>]*-->/g, '')
		.replace(/<[^>]+>/g, ' ')
		.split(/\s+/)
		.filter(Boolean)
		.sort();
/** What a wide card adds is its way back and its name; nothing the narrow one says is missing from it. */
function sameWords(wide: string, narrow: string): void {
	const left = new Map<string, number>();
	for (const w of words(wide)) left.set(w, (left.get(w) ?? 0) + 1);
	const missing = words(narrow).filter((w) => {
		const n = left.get(w) ?? 0;
		left.set(w, n - 1);
		return n <= 0;
	});
	expect(missing).toEqual([]);
}

describe('MA-473 AC5: a change, a run and a file have the page to themselves', () => {
	it('MA-473 AC5: every change says the same on two sides as in one column, with the way back over its name', async () => {
		const rows = (await source().changes('household', ALL)).days.flatMap((d) => d.items);
		expect(rows.length).toBeGreaterThan(10);
		for (const r of rows) {
			const detail = await source().row(r.id);
			const wide = render(RowDetailCase, { props: { detail, wide: true, back } }).body;
			const narrow = render(RowDetailCase, { props: { detail } }).body;
			expect([wide.includes(SIDES), narrow.includes(SIDES)]).toEqual([true, false]);
			expect(wide).toMatch(/href="\/audit"[^>]*>[\s\S]*All changes/);
			expect(narrow).not.toContain('All changes');
			sameWords(wide, narrow);
		}
	});

	it('MA-473 AC5: every run does', async () => {
		const runs = (await source().activity(false)).runs;
		expect(runs.length).toBeGreaterThan(3);
		for (const r of runs) {
			const run = await source().run(r.id);
			const wide = render(RunDetailCase, { props: { run, wide: true, back } }).body;
			const narrow = render(RunDetailCase, { props: { run } }).body;
			expect([wide.includes(SIDES), narrow.includes(SIDES)]).toEqual([true, false]);
			sameWords(wide, narrow);
		}
	});

	it('MA-473 AC5: every file does', async () => {
		const files = (await source().files('household', ALL)).days.flatMap((d) => d.items);
		expect(files.length).toBeGreaterThan(2);
		for (const f of files) {
			const file = await source().file(f.id);
			const wide = render(FileCardCase, { props: { file, wide: true, back } }).body;
			const narrow = render(FileCardCase, { props: { file } }).body;
			expect([wide.includes(SIDES), narrow.includes(SIDES)]).toEqual([true, false]);
			expect(wide).toContain(file.name);
		}
	});

	it('MA-473 AC1: what stands while a detail is read has the same two sides', () => {
		for (const wide of [true, false]) {
			expect(render(DetailSkeleton, { props: { wide } }).body.includes(SIDES)).toBe(wide);
			expect(render(InvestmentsShape, { props: { wide } }).body.includes(SIDES)).toBe(wide);
			const shape = render(RecordShape, { props: { back: { href: '/assets', label: 'All assets' }, wide } });
			expect(shape.body.includes(SIDES)).toBe(wide);
		}
	});
});

describe('MA-473 AC1, AC5: a loan has the page to itself', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});
	const id = V5.debts[0]?.id ?? '';
	async function drawn(innerWidth: number, open: boolean): Promise<string> {
		vi.stubGlobal('window', { innerWidth });
		const from = new StubWealthSource(new StubHousehold());
		const client = new QueryClient();
		await client.query(debtsQuery(from, 'household', 'GBP'));
		await client.query(debtQuery(from, id, 'GBP'));
		return render(PageAskCase, { props: { page: 'debts', source: from, client, ...(open ? { id } : {}) } }).body;
	}

	it('MA-473 AC5: no list beside it at any width, two sides from 1148 px of window, and All debts over it', async () => {
		for (const [px, sides] of [
			[1440, true],
			[1148, true],
			[1147, false],
			[800, false],
			[390, false]
		] as const) {
			const h = await drawn(px, true);
			expect(h).not.toContain('l5-ovw');
			expect(h.includes(SIDES), String(px)).toBe(sides);
			expect(h).toContain('All debts');
		}
	});

	it('MA-473 AC2: the list itself is as it was, with no loan marked in it', async () => {
		const h = await drawn(1440, false);
		expect(h).toContain('l5-ovw');
		expect(h).not.toContain(SIDES);
		expect(h).not.toMatch(/data-testid="mp\.list[^"]*"[^>]*aria-current/);
	});
});
