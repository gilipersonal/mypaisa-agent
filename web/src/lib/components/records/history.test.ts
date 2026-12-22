// MA-463 and MA-464 (the pick 1a): a record's whole history over the page, and the file behind each figure.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { OpenLink } from '#lib/api/documents.ts';
import { TestIDs } from '#lib/test-ids.ts';
import type { FileRow, History, HistoryRow, RecordEdit, RecordSheet, XirrWorking } from '#lib/wealth/records.ts';
import HistoryCase from './HistoryCase.svelte';
import { fileWords, viewerFileOf, type KeptFiles } from './kept-files.ts';
import { FileViewerState } from './viewer.svelte.ts';

const gbp = (amount: string, pre?: string) => ({ amount, currency: 'GBP' as const, ...(pre ? { pre } : {}) });
const LINK: OpenLink = {
	expiresAt: '2026-12-20T10:05:00Z',
	url: 'https://mypaisa-dev-documents.s3.amazonaws.com/h/doc1?X-Amz-Signature=s',
	name: 'payments-a.png',
	mime: 'image/png',
	size: 1200,
	sentAt: '2026-12-20T10:00:00Z',
	sentBy: 'Akash',
	caption: null
};
const PICTURE: FileRow = {
	id: 'doc_a',
	name: 'payments-a.png',
	note: 'Photo · sent Sun 20 Dec 2026',
	label: 'Picture 1 of 2',
	gave: [{ text: 'Gave 2 payments, ', strong: true }, { fig: gbp('1000') }, { text: ' together' }],
	marks: [
		{ id: 'event.4', label: 'Mon 5 Oct 2026', fig: gbp('500', '+'), top: 0.25, height: 0.06 },
		{ id: 'event.3', label: 'Mon 3 Aug 2026', fig: gbp('500', '+') }
	]
};
const SLIP: FileRow = { id: 'doc_b', name: 'slip.pdf', note: 'PDF', label: 'File 2 of 2' };

const edit = (seq: number, what: 'amount' | 'day', current: string): RecordEdit => ({
	recordId: 'isa',
	field: `event.${String(seq)}.${what}`,
	kind: what === 'day' ? 'date' : 'amount',
	label: what === 'day' ? 'Date' : 'Amount',
	current,
	note: 'Save writes a correction with its audit row.',
	...(what === 'amount' ? { currency: 'GBP' as const, lead: '£' } : {})
});
const row = (seq: number, day: string, year: string, source?: HistoryRow['source']): HistoryRow => ({
	id: `event.${String(seq)}`,
	day,
	on: `${day} ${year}`,
	what: 'Paid in',
	fig: gbp('500', '+'),
	...(source ? { source } : {}),
	edits: { amount: edit(seq, 'amount', '500'), day: edit(seq, 'day', `${year}-01-01`) }
});
const HISTORY: History = {
	open: 'Show all 5 payments',
	title: 'Every payment',
	sub: [{ text: '5 payments: ' }, { fig: gbp('2500') }, { text: ' in' }],
	years: [
		{
			label: '2026',
			said: [{ fig: gbp('2000') }, { text: ' in' }],
			rows: [
				row(5, 'Tue 1 Dec', '2026', { kind: 'typed' }),
				row(4, 'Mon 5 Oct', '2026', { kind: 'file', file: 'doc_a', n: 1 }),
				row(3, 'Mon 3 Aug', '2026', { kind: 'file', file: 'doc_a', n: 1, changed: true }),
				row(2, 'Thu 1 Jan', '2026', { kind: 'file' })
			]
		},
		{
			label: '2025',
			said: [{ fig: gbp('500') }, { text: ' in' }],
			rows: [row(1, 'Fri 1 Aug', '2025', { kind: 'estimate' })]
		}
	],
	foot: [{ text: '3 from 1 file · 1 typed in · 1 estimate, with no file' }]
};
const parts = { ask: () => Promise.resolve(LINK), save: () => undefined, now: () => new Date(0) };
const FILES: KeptFiles = { record: 'ISA', rows: [PICTURE, SLIP], parts, open: () => undefined };

/** Removes every match until none is left, so nothing a removal joins back together survives (CodeQL). */
function stripAll(s: string, pattern: RegExp): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, '');
	}
	return out;
}
const clean = (h: string) => stripAll(h, /<!--[^>]*-->/g);
const html = (props: Parameters<typeof draw>[0]) => clean(draw(props));
function draw(props: {
	history?: History;
	working?: XirrWorking;
	files?: KeptFiles;
	pane?: FileViewerState;
	covers?: boolean;
	editing?: string;
	admin?: boolean;
	on?: boolean;
}): string {
	return render(HistoryCase, { props }).body;
}
const words = (h: string) =>
	h
		.replaceAll(/<[^>]+>/g, ' ')
		.replaceAll(/\s+/g, ' ')
		.trim();
const count = (s: string, part: string) => s.split(part).length - 1;
const opened = async (figure: string) => {
	const file = viewerFileOf(FILES, { kind: 'file', file: 'doc_a', n: 1 }, figure);
	if (!file) throw new Error('the picture is on the sheet');
	const pane = new FileViewerState(parts);
	pane.open(file);
	await new Promise((r) => setTimeout(r, 0));
	return pane;
};

describe('MA-464: the whole history, in place', () => {
	it('MA-464 AC1: every row is there, newest first, under its calendar year, with a jump to each', () => {
		const h = html({ history: HISTORY, files: FILES });
		expect(count(h, '<li')).toBe(5);
		expect(words(h)).toContain('Every payment 5 payments: £2,500 in');
		expect(words(h)).toContain('2026 £2,000 in Tue 1 Dec Paid in +£500 Typed in');
		expect(count(h, `data-testid="${TestIDs.historyYear}"`)).toBe(2);
		expect(h).toMatch(/aria-pressed="true"[^>]*>2026/);
		expect(h).not.toContain('/activity');
	});

	it('MA-464 AC1: one year needs no jump', () => {
		const h = html({ history: { ...HISTORY, years: HISTORY.years.slice(0, 1) }, files: FILES });
		expect(h).not.toContain(TestIDs.historyYear);
	});

	it('MA-464 AC3: an admin has two pencils on each row, named without the amount, and edits in its place', () => {
		const h = html({ history: HISTORY, files: FILES, admin: true });
		expect(count(h, `data-testid="${TestIDs.correctFigure}"`)).toBe(10);
		expect(h).toContain('aria-label="Correct the amount of the payment of Mon 5 Oct 2026"');
		const editing = html({ history: HISTORY, files: FILES, admin: true, editing: 'event.4.amount' });
		expect(count(editing, `data-testid="${TestIDs.correctFigure}"`)).toBe(8);
		expect(html({ history: HISTORY, files: FILES })).not.toContain(TestIDs.correctFigure);
	});

	it('MA-464 AC2: with amounts hidden no amount is left in the text, a name or a title', () => {
		const h = html({ history: HISTORY, files: FILES, admin: true, on: true });
		expect(h).not.toMatch(/£\s?\d/);
		expect(words(h)).toContain('Tue 1 Dec');
	});
});

describe('MA-463: the file behind each figure', () => {
	it('MA-463 AC2: a picture, typed in, an estimate, or a file the reader may not open: each row says which', () => {
		const h = html({ history: HISTORY, files: FILES });
		expect(count(h, `data-testid="${TestIDs.sourceOpen}"`)).toBe(2);
		expect(h).toContain('aria-label="Mon 5 Oct 2026: open picture 1 of 2"');
		expect(h).toContain('aria-label="Mon 3 Aug 2026: open picture 1 of 2, corrected since"');
		for (const said of ['Typed in', 'Estimate', 'From a file']) expect(words(h)).toContain(said);
		expect(words(h)).toContain('3 from 1 file · 1 typed in · 1 estimate, with no file');
	});

	it('MA-463 AC3: the picture opens beside the list, and every row it gave is tinted', async () => {
		const h = html({ history: HISTORY, files: FILES, pane: await opened('event.4') });
		expect(words(h)).toContain('Picture 1 of 2 Photo · sent Sun 20 Dec 2026');
		expect(words(h)).toContain('Gave 2 payments, £1,000 together');
		expect(h).toContain(`src="${LINK.url}"`);
		expect(count(h, ' of"') + count(h, ' of ')).toBeGreaterThanOrEqual(2);
		expect(h).toContain('aria-label="Open picture 1 of 2 full size"');
		expect(h).not.toMatch(/ inert/);
	});

	it('MA-463 AC3: where there is no room it covers the list, which nothing can reach until Back', async () => {
		const h = html({ history: HISTORY, files: FILES, pane: await opened('event.4'), covers: true });
		expect(h).toMatch(/class="hl" inert/);
		expect(h).toContain('aria-label="Back to every payment"');
	});

	it('MA-463 AC4: with amounts hidden the picture is not on the page at all until it is asked for', async () => {
		const h = html({ history: HISTORY, files: FILES, pane: await opened('event.4'), on: true });
		expect(h).not.toContain('<img');
		expect(words(h)).toContain('Amounts are hidden');
		expect(h).not.toMatch(/£\s?\d/);
	});

	it('MA-463 AC3: only the figure asked for is lit, where its place on the picture is known', () => {
		const source = { kind: 'file', file: 'doc_a', n: 1 } as const;
		expect(viewerFileOf(FILES, source, 'event.4')?.lit).toEqual({ top: 0.25, height: 0.06 });
		expect(viewerFileOf(FILES, source, 'event.3')?.lit).toBeUndefined();
		expect(viewerFileOf(FILES, { kind: 'file', file: 'gone' })).toBeUndefined();
		expect(viewerFileOf(undefined, source)).toBeUndefined();
		expect(fileWords({ id: 'x', name: 'slip.pdf', note: '', record: '' })).toBe('slip.pdf');
	});

	it('MA-463 AC3: another figure of the same file moves the lit line and asks for nothing more', async () => {
		let asked = 0;
		const pane = new FileViewerState({
			...parts,
			ask: () => {
				asked += 1;
				return Promise.resolve(LINK);
			}
		});
		const at = (figure: string) => viewerFileOf(FILES, { kind: 'file', file: 'doc_a' }, figure);
		const [first, second] = [at('event.4'), at('event.3')];
		if (!first || !second) throw new Error('both are on the sheet');
		pane.open(first);
		await new Promise((r) => setTimeout(r, 0));
		pane.open(second);
		expect([asked, pane.phase, pane.file?.lit]).toEqual([1, 'open', undefined]);
	});

	it('MA-463 AC5: a deposit’s payouts lead to the slip its terms were read from, or say the terms alone', () => {
		const worked = {
			title: 'Worked out from the deposit’s slip',
			text: [{ fig: gbp('3000'), strong: true }, { text: ' at 7% a year' }],
			source: { kind: 'file' as const, file: 'doc_b', n: 2 }
		};
		const slip = html({ history: { ...HISTORY, worked }, files: FILES });
		expect(slip).toMatch(/<button[^>]*class="hfrom"/);
		const { source: _source, ...terms } = worked;
		expect(html({ history: { ...HISTORY, worked: terms }, files: FILES })).toMatch(/<div class="hfrom"/);
	});

	it('MA-463 AC2: a payment under an XIRR carries the same mark, and is plain where no sheet gives the files', () => {
		const working = {
			title: 'XIRR 9.4%',
			rows: [],
			solve: [],
			payments: {
				label: 'Check it: all 1 payment',
				heads: ['Date', 'Paid in', 'For', 'Worth'] as const,
				rows: [
					{
						day: 'Mon 5 Oct 2026',
						way: 'in' as const,
						span: '2 mo',
						paid: gbp('500'),
						worth: gbp('510'),
						source: { kind: 'file' as const, file: 'doc_a', n: 1 }
					}
				],
				total: { label: 'Balance', paid: gbp('500'), worth: gbp('510') }
			}
		};
		expect(html({ working, files: FILES })).toContain('aria-label="Mon 5 Oct 2026: open picture 1 of 2"');
		expect(html({ working })).not.toContain(TestIDs.sourceOpen);
	});
});

/* Every history the api composes for the made-up households. */
const GOLDEN = fileURLToPath(new URL('../../../../../backend/tests/golden/', import.meta.url));
const HISTORIES = ['assets', 'debts', 'investments'].flatMap((dir) =>
	readdirSync(`${GOLDEN}${dir}`)
		.filter((f) => /^(asset|debt|sheet)\./.test(f))
		.flatMap((file) => {
			const sheet = JSON.parse(readFileSync(`${GOLDEN}${dir}/${file}`, 'utf8')) as RecordSheet;
			return sheet.sections.flatMap((s) => {
				const history = s.kind === 'events' ? s.history : s.kind === 'ledger' ? s.payments?.history : undefined;
				return history ? [{ file, history }] : [];
			});
		})
);
describe('MA-464: every history the api sends', () => {
	it('MA-464 AC1: deposits, funds, loans and accounts all have one', () => {
		expect(new Set(HISTORIES.map((h) => h.history.title))).toEqual(
			new Set(['Every payout', 'Every SIP', 'Every payment', 'Every EMI'])
		);
	});

	it.each(HISTORIES)('MA-464 AC1 AC2: $file is newest first, each row once, and hides whole', ({ history }) => {
		const years = history.years.map((y) => Number(y.label));
		expect(years).toEqual([...years].sort((a, b) => b - a));
		const ids = history.years.flatMap((y) => y.rows.map((r) => r.id));
		expect(new Set(ids).size).toBe(ids.length);
		for (const y of history.years) for (const r of y.rows) expect(r.on.endsWith(y.label)).toBe(true);
		expect(html({ history, on: true })).not.toMatch(/[£₹$€]\s?\d/);
		expect(JSON.stringify(history)).not.toMatch(/"(text|title|open|what|label)":"[^"]*[£₹$€]\d/);
	});
});
