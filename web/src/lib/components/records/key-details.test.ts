// MA-452 (board Web v4 · Key details; decision.md, the pick): a record's key details on its sheet. The rows in the api's
// order with Not applicable in secondary ink; the account number in full with Copy, which copies its digits without the
// reading spaces and answers "Copied"; Read from, which opens the kept file; an admin's pencils and the one editor, with
// words and an account number's digits; and Hide amounts, which hides the account number with its Copy and pencil.
// The account number, the branch and the society are made up, as the board's are.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keyDetails, KIND_DATES } from '#lib/stub/key-details.ts';
import { correctRecord } from '#lib/stub/record-correct.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { TestIDs } from '#lib/test-ids.ts';
import {
	figureChanges,
	figureProblem,
	figureText,
	fromRecord,
	inFours,
	parseFigure,
	startsHidden,
	typedStart
} from '#lib/wealth/edit.ts';
import { parseRecordValue, recordProblem } from '#lib/wealth/record-correct.ts';
import type { KeyDetail, RecordEdit } from '#lib/wealth/records.ts';
import KeyDetailsCases from './KeyDetailsCases.svelte';
import {
	browserCopy,
	copies,
	copyValue,
	CopyState,
	COPIED_MS,
	detailsAside,
	detailsFoot,
	HIDDEN_FOOT,
	hiddenRow,
	opensFrom,
	pencilOf,
	SHOWN_IN_FULL
} from './key-details.svelte.ts';

const NOTE = 'Save writes a correction with its audit row. Nothing else on the record changes.';
const edit = (field: string, kind: RecordEdit['kind'], current = ''): RecordEdit => ({
	recordId: 'mis_1',
	field,
	kind,
	label: field,
	current,
	note: NOTE
});

/** The board's MIS, as an admin sees it. */
const MIS: KeyDetail[] = [
	{
		id: 'account_number',
		label: 'Account number',
		value: '5566 7700 1234',
		private: true,
		edit: { ...edit('account_number', 'text', '556677001234'), label: 'Account number' }
	},
	{
		id: 'held_with',
		label: 'Held with',
		value: 'Post Office, Rose Lane S.O',
		edit: { ...edit('held_with', 'text', 'Post Office, Rose Lane S.O'), label: 'Held with' }
	},
	{ id: 'scheme', label: 'Scheme or type', value: 'Monthly Income Scheme', edit: edit('scheme', 'text') },
	{
		id: 'holders',
		label: 'In the names of',
		value: 'Akash and Mani, joint',
		note: 'as the slip names them',
		edit: edit('holders', 'text')
	},
	{ id: 'opened', label: 'Opened', value: 'Wed 2 Apr 2025', edit: edit('opened', 'date', '2025-04-02') },
	{
		id: 'matures',
		label: 'Matures or ends',
		value: 'Tue 2 Apr 2030',
		edit: edit('maturity_date', 'date', '2030-04-02')
	},
	{
		id: 'nominee',
		label: 'Nominee',
		value: 'Not applicable',
		blank: true,
		note: 'the slip names none',
		edit: edit('nominee', 'text')
	},
	{
		id: 'read_from',
		label: 'Read from',
		value: 'The deposit slip, sent Sat 19 Dec 2026',
		note: 'opens the kept file',
		documentId: 'doc_1'
	}
];
const FOOT = SHOWN_IN_FULL;

/** The board's flat, as a member who is not an admin sees it. */
const FLAT: KeyDetail[] = [
	{ id: 'account_number', label: 'Account number', value: 'Not applicable', blank: true },
	{ id: 'held_with', label: 'Held with', value: 'Neem Court Co-operative Housing Society' },
	{ id: 'scheme', label: 'Scheme or type', value: 'Residential flat', note: 'in a co-operative housing society' },
	{ id: 'holders', label: 'In the names of', value: 'Akash and Mashu, joint' },
	{ id: 'opened', label: 'Opened', value: 'Wed 1 Jul 2015', note: 'the day it was bought' },
	{ id: 'matures', label: 'Matures or ends', value: 'Not applicable', blank: true },
	{ id: 'nominee', label: 'Nominee', value: 'Not applicable', blank: true },
	{ id: 'read_from', label: 'Read from', value: 'Not applicable', blank: true }
];

function stripAll(s: string, pattern: RegExp): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, '');
	}
	return out;
}
interface Case {
	on: boolean;
	rows: KeyDetail[];
	aside?: string;
	foot?: string;
	editing?: string;
	phase?: 'idle' | 'copied' | 'failed';
}
const html = (props: Case) => stripAll(render(KeyDetailsCases, { props }).body, /<!--[^>]*-->/g);
const text = (markup: string) =>
	stripAll(markup, /<[^>]+>/g)
		.replace(/\s+/g, ' ')
		.trim();
const count = (markup: string, needle: string) => markup.split(needle).length - 1;
/** The one that must be there: a test that finds none fails here, not later. */
function must<T>(x: T | undefined): T {
	if (x === undefined) throw new Error('missing');
	return x;
}
const editOf = (r: KeyDetail | undefined): RecordEdit => must(must(r).edit);

describe('MA-452 AC1: every row in the api’s order, Not applicable where the record has none', () => {
	it('MA-452 AC1: the rows read label then value, with the note under a value, in order', () => {
		const t = text(html({ on: false, rows: MIS, foot: FOOT }));
		expect(t).toContain('Key details tap a detail to correct it');
		const at = MIS.map((r) => t.indexOf(`${r.label} ${r.value}`));
		expect(at.every((x) => x >= 0)).toBe(true);
		expect([...at].sort((a, b) => a - b)).toEqual(at);
		expect(t).toContain('In the names of Akash and Mani, joint as the slip names them');
		expect(t).toContain(FOOT);
	});

	it('MA-452 AC1: Not applicable is drawn in secondary ink, never the tertiary grey, and a member gets no pencil', () => {
		const m = html({ on: false, rows: FLAT, aside: 'as the record holds them', foot: 'No document was read.' });
		expect(count(m, '<span class="mp-sub mp-ink2">Not applicable</span>')).toBe(4);
		expect(m).not.toContain('mp-ink3');
		expect(m).not.toContain(TestIDs.keyDetailEdit);
		expect(m).not.toContain(TestIDs.keyDetailCopy);
		expect(m).not.toContain(TestIDs.keyDetailReadFrom);
		expect(text(m)).toContain('Key details as the record holds them');
		expect(m).toContain(`data-testid="${TestIDs.keyDetails}"`);
	});

	it('MA-452 AC1: the stub mirrors the api: eight rows on an asset, seven on a debt, Nominee left off', () => {
		const h = new StubHousehold({ me: 'akash' });
		const asset = keyDetails(must(h.assets[0]), 'asset', true);
		const debt = keyDetails(must(h.debts[0]), 'debt', false);
		expect(asset.kind === 'details' && asset.rows.map((r) => r.id)).toEqual([
			'account_number',
			'held_with',
			'scheme',
			'holders',
			'opened',
			'matures',
			'nominee',
			'read_from'
		]);
		expect(debt.kind === 'details' && debt.rows.map((r) => r.id)).not.toContain('nominee');
		expect(debt.kind === 'details' && debt.rows.every((r) => r.edit === undefined)).toBe(true);
		expect(debt.kind === 'details' && debt.aside).toBe('as the record holds them');
	});

	it('MA-452 AC1: an account number on record is set in fours and private, and the foot says it shows in full', () => {
		const h = new StubHousehold({ me: 'akash' });
		const a = { ...must(h.assets[0]), account_number: '5566 77001234', nominee: 'Mira' };
		const s = keyDetails(a, 'asset', true);
		if (s.kind !== 'details') throw new Error('not details');
		expect(s.rows[0]).toMatchObject({ value: '5566 7700 1234', private: true });
		expect(s.rows[0]?.blank).toBeUndefined();
		expect(s.rows.find((r) => r.id === 'nominee')?.value).toBe('Mira');
		expect(s.foot).toBe(`${SHOWN_IN_FULL} No document was read for these details.`);
	});

	it('MA-452 AC1: the stub’s day fields per kind are kinds.json’s newest versions', () => {
		const path = fileURLToPath(new URL('../../../../../backend/src/mypaisa_agent/seed/kinds.json', import.meta.url));
		const kinds = JSON.parse(readFileSync(path, 'utf8')) as {
			kind: string;
			version: number;
			fields: { name: string; type: string; editable?: boolean }[];
		}[];
		const newest = new Map<string, (typeof kinds)[number]>();
		for (const k of kinds) if ((newest.get(k.kind)?.version ?? -1) < k.version) newest.set(k.kind, k);
		const fromFile = Object.fromEntries(
			[...newest.values()].map((k) => [
				k.kind,
				Object.fromEntries(
					k.fields
						.filter((f) => ['opened', 'bought_on', 'maturity_date', 'ends'].includes(f.name))
						.map((f) => [f.name, f.type === 'date' && f.editable === true ? 'date' : 'month'])
				)
			])
		);
		expect(KIND_DATES).toEqual(fromFile);
		for (const k of newest.values())
			for (const f of ['account_number', 'held_with', 'scheme', 'holders'])
				expect(k.fields.find((x) => x.name === f)).toMatchObject({ type: 'text', editable: true });
	});
});

describe('MA-503: what a home is', () => {
	const sheet = (id: string, form?: string) => {
		const h = new StubHousehold();
		const home = h.assets.find((a) => a.id === id);
		if (!home) throw new Error(id);
		const details = keyDetails(form === undefined ? home : { ...home, form }, 'asset', true);
		if (details.kind !== 'details') throw new Error(details.kind);
		return details.rows.find((r) => r.id === 'form');
	};

	it('MA-503: a home says its kind, and what said so where its record does not', () => {
		expect(sheet('home')).toMatchObject({ label: 'Kind of home', value: 'House', note: 'from its country' });
		expect(sheet('pune')).toMatchObject({ value: 'Flat', note: 'from its name', edit: { field: 'form', current: '' } });
		const villa = sheet('pune', 'villa');
		expect(villa).toMatchObject({ value: 'Villa', edit: { current: 'villa' } });
		expect(villa).not.toHaveProperty('note');
	});

	it('MA-503: nothing but a home that stands has one', () => {
		for (const id of ['property_under_construction_1', 'endowment_1']) expect(sheet(id), id).toBeUndefined();
	});

	it('MA-503: it takes one of four words, in any case, and no other', () => {
		const h = new StubHousehold();
		const at = new Date(Date.UTC(2026, 11, 2, 10));
		correctRecord(h, { recordId: 'pune', field: 'form', value: ' Villa ', seen: '' }, at);
		expect(h.assets.find((a) => a.id === 'pune')?.form).toBe('villa');
		const castle = { recordId: 'pune', field: 'form', value: 'castle', seen: 'villa' };
		expect(() => {
			correctRecord(h, castle, at);
		}).toThrow(/a house, a flat, a villa or a plot/);
	});
});

describe('MA-452 AC2: the account number in full, with Copy', () => {
	it('MA-452 AC2: the number shows in tabular figures with Copy and its pencil beside it', () => {
		const m = html({ on: false, rows: MIS, foot: FOOT });
		expect(m).toContain('<span class="mp-hl kd-num">5566 7700 1234</span>');
		expect(m).toMatch(new RegExp(`aria-label="Copy the account number"[^>]*data-testid="${TestIDs.keyDetailCopy}"`));
		expect(count(m, `data-testid="${TestIDs.keyDetailCopy}"`)).toBe(1);
		expect(m).toContain('id="s-e-account_number"');
		expect(m).toContain('aria-label="Correct Account number"');
		expect(m).toContain('aria-live="polite"');
	});

	it('MA-452 AC2: Copy answers "Copied" in the gain colour, and a screen reader hears it', () => {
		const m = html({ on: false, rows: MIS, phase: 'copied' });
		expect(m).toMatch(/class="kd-copy done"[^>]*aria-label="Account number copied"/);
		expect(text(m)).toContain('Copied');
		const failed = html({ on: false, rows: MIS, phase: 'failed' });
		expect(text(failed)).toContain('Not copied');
	});

	it('MA-452 AC2: Copy puts the digits on the clipboard with the reading spaces taken out, then reads Copy again', async () => {
		const written: string[] = [];
		const timers: (() => void)[] = [];
		const cancelled: unknown[] = [];
		const copy = new CopyState({
			write: (t) => {
				written.push(t);
				return Promise.resolve();
			},
			later: (run, ms) => {
				expect(ms).toBe(COPIED_MS);
				timers.push(run);
				return timers.length;
			},
			cancel: (h) => cancelled.push(h)
		});
		expect(copyValue('5566 7700 1234')).toBe('556677001234');
		expect(copy.said).toBe('');
		await copy.copy('5566 7700 1234');
		expect(written).toEqual(['556677001234']);
		expect(copy.phase).toBe('copied');
		expect(copy.said).toBe('Account number copied');
		await copy.copy('5566 7700 1234');
		expect(cancelled).toEqual([1]);
		timers[1]?.();
		expect(copy.phase).toBe('idle');
		copy.dispose();
		expect(cancelled).toEqual([1]);
	});

	it('MA-452 AC2: a clipboard the browser refuses reads "Not copied", and the sheet disposes its timer', async () => {
		const cancelled: unknown[] = [];
		const copy = new CopyState({
			write: () => Promise.reject(new Error('denied')),
			later: () => 'h',
			cancel: (h) => cancelled.push(h)
		});
		await copy.copy('5566 7700 1234');
		expect(copy.phase).toBe('failed');
		expect(copy.said).toBe('The account number was not copied');
		copy.dispose();
		expect(cancelled).toEqual(['h']);
	});

	describe('the browser’s clipboard', () => {
		afterEach(() => {
			vi.unstubAllGlobals();
			vi.useRealTimers();
		});

		it('MA-452 AC2: writes through navigator.clipboard, and refuses where there is none', async () => {
			const writeText = vi.fn(() => Promise.resolve());
			vi.stubGlobal('navigator', { clipboard: { writeText } });
			vi.useFakeTimers();
			const parts = browserCopy();
			await parts.write('556677001234');
			expect(writeText).toHaveBeenCalledWith('556677001234');
			let ran = false;
			const h = parts.later(() => {
				ran = true;
			}, 10);
			parts.cancel(h);
			vi.advanceTimersByTime(20);
			expect(ran).toBe(false);
			parts.later(() => {
				ran = true;
			}, 10);
			vi.advanceTimersByTime(20);
			expect(ran).toBe(true);
			vi.stubGlobal('navigator', {});
			await expect(parts.write('1')).rejects.toThrow('no clipboard');
		});
	});
});

describe('MA-452 AC3: Read from opens the kept file', () => {
	it('MA-452 AC3: a row that names a document is one button that opens the viewer', () => {
		const m = html({ on: false, rows: MIS });
		expect(m).toMatch(
			new RegExp(
				`<button type="button" class="kd-r kd-go" aria-haspopup="dialog" data-testid="${TestIDs.keyDetailReadFrom}"`
			)
		);
		expect(text(m)).toContain('Read from The deposit slip, sent Sat 19 Dec 2026 opens the kept file');
		expect(opensFrom(must(MIS[7]))).toBe(true);
		expect(opensFrom(must(FLAT[7]))).toBe(false);
		expect(opensFrom({ id: 'read_from', label: 'Read from', value: 'x', documentId: '' })).toBe(false);
	});
});

describe('MA-452 AC4: an admin corrects a detail in place', () => {
	it('MA-452 AC4: the pencil opens the one editor in the row’s place, and the aside names the row', () => {
		const m = html({ on: false, rows: MIS, editing: 'held_with' });
		expect(m).toContain('<div class="kd-r ed">');
		expect(m).toContain(`data-testid="${TestIDs.correctEditor}"`);
		expect(m).toMatch(/<input[^>]*value="Post Office, Rose Lane S.O"[^>]*inputmode="text"/);
		expect(text(m)).toContain('Key details correcting the held with');
		expect(m).not.toContain('id="s-e-held_with"');
		expect(detailsAside('tap a detail to correct it', MIS, 'opened', false)).toBe('correcting the opened');
		expect(detailsAside('tap a detail to correct it', MIS, undefined, false)).toBe('tap a detail to correct it');
	});

	it('MA-452 AC4: the account number opens as its digits set in fours, typed as digits, sent without spaces', () => {
		const m = html({ on: false, rows: MIS, editing: 'account_number' });
		expect(m).toMatch(/<input[^>]*value="5566 7700 1234"[^>]*inputmode="numeric"/);
		const f = fromRecord(editOf(MIS[0]), 'MIS 5 yrs · Post Office');
		expect(f).toMatchObject({
			kind: 'account',
			title: 'MIS 5 yrs · Post Office · account number',
			before: '5566 7700 1234'
		});
		expect(typedStart(f, false)).toBe('5566 7700 1234');
		expect(parseFigure('account', '5566 7700 1243')).toBe('556677001243');
		expect(figureText(f, '556677001243')).toBe('5566 7700 1243');
		expect(figureChanges(f, '5566 7700 1234')).toBe(false);
		expect(figureChanges(f, '5566 7700 1243')).toBe(true);
		expect(parseFigure('account', '5566 77OO')).toBeUndefined();
		expect(figureProblem('account', '5566 77OO')).toContain('digits');
		expect(inFours(' 12345 ')).toBe('1234 5');
	});

	it('MA-471 AC1: a number with letters on record is typed as it is written; one of digits still takes digits alone', () => {
		const rows = MIS.map((r) =>
			r.edit?.field === 'account_number'
				? { ...r, value: 'NG 4410 2277', edit: { ...r.edit, current: 'NG 4410 2277' } }
				: r
		);
		const m = html({ on: false, rows, editing: 'account_number' });
		expect(m).toMatch(/<input[^>]*value="NG 4410 2277"[^>]*inputmode="text"/);
		expect(html({ on: true, rows, editing: 'account_number' })).not.toContain('2277');
		const f = fromRecord(editOf(rows[0]), 'Northgate workplace pension');
		expect(f).toMatchObject({ kind: 'written', before: 'NG 4410 2277' });
		expect(figureText(f, 'NG 4410 2278')).toBe('NG 4410 2278');
		for (const n of ['NG 4410 2278', 'HB-77120-4', 'D/12345678-9', '556677'])
			expect(parseFigure('written', ` ${n} `)).toBe(n);
		for (const n of ['NG441', 'NORTHGATE', 'NG-/4410', 'NG4410-', 'NÉ 4410', `NG${'0'.repeat(33)}`])
			expect(parseFigure('written', n)).toBeUndefined();
		expect(figureProblem('written', 'NG441')).toContain('as it is written');
	});

	it('MA-452 AC4: words are trimmed and kept to 200 characters; a Not applicable row opens empty with Before Not applicable', () => {
		expect(parseFigure('text', '  Post   Office  ')).toBe('Post Office');
		expect(parseFigure('text', '   ')).toBeUndefined();
		expect(parseFigure('text', 'x'.repeat(201))).toBeUndefined();
		expect(figureProblem('text', 'x'.repeat(201))).toBe('Type up to 200 characters');
		expect(figureProblem('text', '')).toBeUndefined();
		const nominee = fromRecord(edit('nominee', 'text'), 'MIS 5 yrs · Post Office');
		expect(nominee.current).toBeUndefined();
		expect(nominee.before).toBe('Not applicable');
		expect(typedStart(nominee, false)).toBe('');
		expect(figureChanges(nominee, 'Mira')).toBe(true);
		const day = fromRecord(edit('opened', 'date'), 'FD');
		expect(day).toMatchObject({ kind: 'date', before: 'Not applicable' });
		expect(fromRecord(edit('opened', 'date', '2025-04-02'), 'FD').before).toBe('Wed 2 Apr 2025');
		expect(parseRecordValue('text', ' Rose  Lane ')).toBe('Rose Lane');
		expect(recordProblem('text', 'x'.repeat(201))).toBe('Type up to 200 characters');
	});

	it('MA-452 AC4: the stub keeps a detail filled in place, an account number as its digits, and refuses one not digits', () => {
		const h = new StubHousehold({ me: 'akash' });
		const a = must(h.assets.find((x) => x.kind === 'mis'));
		const at = new Date(Date.UTC(2026, 11, 20, 9, 30));
		correctRecord(h, { recordId: a.id, field: 'nominee', value: 'Mira', seen: '' }, at);
		correctRecord(h, { recordId: a.id, field: 'account_number', value: '5566 7700 1234', seen: '' }, at);
		expect(() => {
			correctRecord(h, { recordId: a.id, field: 'account_number', value: '0201-ABCD', seen: '556677001234' }, at);
		}).toThrow('digits');
		const kept = must(h.assets.find((x) => x.id === a.id));
		expect(kept.nominee).toBe('Mira');
		expect(kept.account_number).toBe('556677001234');
		const s = keyDetails(kept, 'asset', true);
		expect(s.kind === 'details' && s.rows[0]?.edit?.current).toBe('556677001234');
	});
});

describe('MA-452 AC5: Hide amounts hides the account number, with its Copy and its pencil', () => {
	it('MA-452 AC5: the number is the system’s dots, heard as hidden, and never in the markup', () => {
		const m = html({ on: true, rows: MIS, foot: `${FOOT} No document was read.` });
		expect(m).not.toContain('5566 7700 1234');
		expect(m).not.toContain('556677001234');
		expect(m).toContain('<span role="img" aria-label="hidden">••••</span>');
		expect(m).not.toContain(TestIDs.keyDetailCopy);
		expect(m).not.toContain('id="s-e-account_number"');
		const t = text(m);
		expect(t).toContain('hidden while amounts are hidden');
		expect(t).toContain(`${HIDDEN_FOOT} No document was read.`);
		expect(t).not.toContain(FOOT);
		// The other rows stay as they are, pencils and all: none of them is money.
		expect(t).toContain('Held with Post Office, Rose Lane S.O');
		expect(m).toContain('id="s-e-held_with"');
	});

	it('MA-452 AC5: a row open in the editor closes while hidden, and the editor would ask to show it first', () => {
		const m = html({ on: true, rows: MIS, editing: 'account_number' });
		expect(m).not.toContain(TestIDs.correctEditor);
		expect(m).not.toContain('5566 7700 1234');
		expect(detailsAside('tap a detail to correct it', MIS, 'account_number', true)).toBe('tap a detail to correct it');
		const f = fromRecord(editOf(MIS[0]), 'MIS');
		expect(startsHidden(f, true)).toBe(true);
		expect(startsHidden(fromRecord(editOf(MIS[1]), 'MIS'), true)).toBe(false);
	});

	it('MA-499: a number a viewer was never sent is the dots, heard as hidden, with nothing to copy', () => {
		const rows: KeyDetail[] = [{ id: 'account_number', label: 'Account number', value: '••••', private: true }];
		const m = html({ on: false, rows });
		expect(m).toContain('<span role="img" aria-label="hidden">••••</span>');
		expect(m).not.toContain('kd-copy');
		expect(copies(must(rows[0]), false)).toBe(false);
	});

	it('MA-452 AC5: the helpers: hidden, pencil, Copy and the foot', () => {
		const acct = must(MIS[0]);
		expect(hiddenRow(acct, true)).toBe(true);
		expect(hiddenRow(acct, false)).toBe(false);
		expect(pencilOf(acct, true)).toBeUndefined();
		expect(pencilOf(acct, false)).toBe(acct.edit);
		expect(copies(acct, false)).toBe(true);
		expect(copies(acct, true)).toBe(false);
		expect(copies(must(MIS[1]), false)).toBe(false);
		expect(detailsFoot(undefined, MIS, false)).toBeUndefined();
		expect(detailsFoot('', MIS, false)).toBeUndefined();
		expect(detailsFoot(FOOT, MIS, false)).toEqual({ text: FOOT, icon: 'eye' });
		expect(detailsFoot(FOOT, MIS, true)).toEqual({ text: HIDDEN_FOOT, icon: 'eye' });
		expect(detailsFoot('No document was read.', FLAT, true)).toEqual({ text: 'No document was read.', icon: 'info' });
	});

	it('MA-489 AC1: a pension number hidden with the amounts is not said to show in full', () => {
		const foot = 'The pension number shows in full to everyone who can open this record; Hide amounts hides it.';
		const hidden = detailsFoot(`${foot} No document was read.`, MIS, true);
		expect(hidden).toEqual({
			text: 'Amounts are hidden, and the pension number with them. The other details stay: none of them is money. No document was read.',
			icon: 'eye'
		});
		expect(detailsFoot(foot, MIS, false)).toEqual({ text: foot, icon: 'eye' });
	});
});
