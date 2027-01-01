// MA-489 (1a): what stands round the picture on an asset's page, and where. The household, its records and every figure
// are made up.
import { describe, expect, it } from 'vitest';
import type { PicFact, Picture } from '#lib/wealth/picture.ts';
import type { FileRow, KeyDetail, RecordEdit, RecordSheet, SheetSection, Stat } from '#lib/wealth/records.ts';
import {
	editsOf,
	editTitle,
	eventWords,
	find,
	footOf,
	headChips,
	hush,
	keptIn,
	leftOf,
	named,
	pageOf,
	partsOf,
	untold
} from './page.ts';

const edit = (field: string, label = field, current = '1'): RecordEdit => ({
	recordId: 'fd',
	field,
	kind: 'text',
	label,
	current,
	note: 'Save writes a correction with its audit row.'
});
const fact = (id: string, more: Partial<PicFact> = {}): PicFact => ({ id, label: id, text: 'Yes', ...more });
const stat = (id: string, more: Partial<Stat> = {}): Stat => ({ id, label: id, text: '7.1%', note: '', ...more });
const detail = (id: string, value: string, more: Partial<KeyDetail> = {}): KeyDetail => ({
	id,
	label: id,
	value,
	...more
});
const blank = (id: string): KeyDetail => detail(id, 'Not applicable', { blank: true, edit: edit(id, id, '') });
const sheet = (sections: SheetSection[], more: Partial<RecordSheet> = {}): RecordSheet => ({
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
	update: 'Update it',
	...more
});
const picture = (more: Partial<Picture> = {}): Picture => ({
	today: '2026-12-02',
	rest: [{ text: 'At rest.' }],
	...more
});
const details = (rows: KeyDetail[], foot?: string): SheetSection => ({
	kind: 'details',
	title: 'Key details',
	aside: '',
	rows,
	...(foot === undefined ? {} : { foot })
});
const files = (rows: FileRow[], empty?: string): SheetSection => ({
	kind: 'files',
	aside: '',
	rows,
	...(empty === undefined ? {} : { empty })
});
describe('MA-489 1a: the head', () => {
	it('drops the chip that said how soon it is money once the two tags say it, and keeps every other', () => {
		const chips = [
			{ text: 'Locked until 57', icon: 'lock', tone: 'neutral' },
			{ text: 'Matures April 2030', icon: 'calendar', tone: 'neutral' },
			{ text: 'An estimate', icon: 'info', tone: 'pause' }
		] as unknown as RecordSheet['chips'];
		expect(headChips({ chips })).toEqual(chips);
		const tags = {} as unknown as NonNullable<RecordSheet['tags']>;
		expect(headChips({ chips, tags }).map((c) => c.text)).toEqual(['An estimate']);
	});
});

describe('MA-489 1a: where each part of the record stands', () => {
	const stats = (some: Stat[]): SheetSection => ({ kind: 'stats', stats: some }) as unknown as SheetSection;

	it('splits the key details into what is on record and what is not, the number first and the days last', () => {
		const rows = [
			detail('opened', 'Tue 10 Mar 2026'),
			detail('held_with', 'Lotus Bank'),
			blank('nominee'),
			detail('n', '1', { private: true })
		];
		const parts = partsOf(sheet([details(rows)]), picture());
		expect(parts.details?.on.map((r) => r.id)).toEqual(['n', 'held_with', 'opened']);
		expect(parts.details?.off.map((r) => r.id)).toEqual(['nominee']);
	});

	it('says once what a figure round the picture already says word for word', () => {
		const rows = [detail('Opened', 'Tue 10 Mar 2026', { edit: edit('opened') }), detail('Matures', 'Sat 10 Mar 2029')];
		const facts = [fact('Opened', { text: 'Tue 10 Mar 2026', edit: edit('opened') })];
		const parts = partsOf(sheet([details(rows)]), picture({ facts }));
		expect(parts.details?.on.map((r) => r.id)).toEqual(['Matures']);
		expect(editsOf(sheet([]), parts).map((e) => e.field)).toEqual(['opened']);
	});

	it('names the file the details were read from beside the files, not as a detail', () => {
		const row = { id: 'doc1', name: 'receipt.pdf', note: 'Tue 10 Mar 2026' } as unknown as FileRow;
		const rows = [detail('read_from', 'receipt.pdf', { documentId: 'doc1' }), detail('a', 'x')];
		expect(partsOf(sheet([details(rows), files([row])]), picture()).details).toMatchObject({
			from: 'receipt.pdf',
			on: [{ id: 'a' }]
		});
		expect(partsOf(sheet([details(rows), files([])]), picture()).details?.on.map((r) => r.id)).toEqual([
			'read_from',
			'a'
		]);
	});

	it('gives a figure nothing round the picture corrects a tile of its own', () => {
		const old = sheet([
			stats([stat('rate', { edit: edit('rate') }), stat('principal', { edit: edit('principal') }), stat('of')])
		]);
		const parts = partsOf(old, picture({ facts: [fact('rate', { edit: edit('rate') })] }));
		expect(parts.others.map((s) => s.id)).toEqual(['principal']);
		expect(footOf(picture(), parts, false)).toMatchObject([
			{ id: 'others', title: 'principal', over: { kind: 'others' } }
		]);
	});

	it('draws the one section that is the record where the api sends no drawing', () => {
		const one = { kind: 'one_value' } as unknown as SheetSection;
		const inside = {
			kind: 'inside',
			title: 'Inside',
			rows: [],
			empty: 'Not on record. Say it in the chat.'
		} as unknown as SheetSection;
		const parts = partsOf(sheet([inside, one]), picture());
		expect(parts.lead).toEqual({ section: one, index: 1 });
		// what is inside has its own place on the page, and with nothing on record there it says so itself
		expect(parts.inside).toEqual({ section: inside, index: 0 });
		const drawn = picture({
			draw: { kind: 'graph', of: 'account' } as unknown as NonNullable<Picture['draw']>,
			facts: [fact('a')]
		});
		expect(partsOf(sheet([inside, one]), drawn)).toMatchObject({ facts: [{ id: 'a' }], lead: undefined });
	});

	it('MA-501: how it grew, its balances, its returns and its payments each keep their own place', () => {
		const some = ['curve', 'returns', 'ledger', 'events'].map(
			(kind) => ({ kind, cells: [] }) as unknown as SheetSection
		);
		const parts = partsOf(sheet(some), picture());
		expect([parts.curve, parts.returns, parts.ledger, parts.events].map((x) => x?.index)).toEqual([0, 1, 2, 3]);
		expect(footOf(picture(), parts, false)).toEqual([]);
	});

	it('keeps an offer to decide what happens when it matures', () => {
		const ask = {
			kind: 'callout',
			tone: 'ask',
			title: 'Nothing is decided yet',
			text: 'Renew it, or pay it out.'
		} as unknown as SheetSection;
		expect(partsOf(sheet([ask]), picture()).notes).toEqual([
			{ label: 'When it matures', title: 'Nothing is decided yet', text: [{ text: 'Renew it, or pay it out.' }] }
		]);
		expect(partsOf(sheet([ask]), picture({ notes: [] })).notes).toEqual([]);
	});

	it('keeps the steps to its value only where they alone open a file', () => {
		const from = (file: string) => ({ kind: 'file', file });
		const trail = { title: 'How it got here', steps: [{ rows: [{ source: from('f1') }] }] } as unknown as NonNullable<
			RecordSheet['trail']
		>;
		expect(partsOf(sheet([], { trail }), picture()).trail).toBe(trail);
		const row = { id: 'f1', name: 'a.pdf', note: '' } as unknown as FileRow;
		expect(partsOf(sheet([files([row])], { trail }), picture()).trail).toBeUndefined();
		expect(
			partsOf(sheet([], { trail }), picture({ facts: [fact('a', { source: from('f1') as never })] })).trail
		).toBeUndefined();
	});

	it('finds a section by what it is, with its place', () => {
		expect(find(sheet([files([]), details([])]), 'details')?.index).toBe(1);
		expect(find(sheet([]), 'ledger')).toBeUndefined();
	});
});

describe('MA-489 1a: the lines a corrected figure leaves', () => {
	const inr = { amount: '500', currency: 'INR' } as const;
	const edits = (n: number) => ({ amount: edit(`event.${String(n)}.amount`), day: edit(`event.${String(n)}.day`) });
	const paid = (n: number) => ({ id: String(n), title: [], note: [], fig: inr, edits: edits(n) });
	const book: SheetSection = {
		kind: 'ledger',
		title: 'Payments and balances',
		aside: '',
		payments: {
			label: 'Payments · 2',
			runs: [paid(2)],
			history: {
				open: 'Show all 2 payments',
				title: 'Every payment',
				sub: [],
				years: [
					{
						label: '2026',
						said: [],
						rows: [2, 1].map((n) => ({ id: String(n), day: '', on: '', what: '', fig: inr, edits: edits(n) }))
					}
				],
				foot: []
			}
		},
		balances: { label: 'Balances · 1', first: 3, rows: [paid(3)] }
	};
	const own = sheet([book, details([detail('held', 'Lotus Bank', { edit: edit('held_with') }), blank('nominee')])]);
	const kept = keptIn(own, partsOf(own, picture()), ['value']);

	it('every list’s own, each field once, and none that has its line above', () => {
		expect(kept.missing).toEqual(['held_with', 'nominee']);
		expect(kept.ledger).toEqual([2, 1, 3].flatMap((n) => [`event.${String(n)}.amount`, `event.${String(n)}.day`]));
		expect(keptIn(own, partsOf(own, picture()), ['nominee']).missing).toEqual(['held_with']);
	});

	it('stand on the page, but for those of the list that is open', () => {
		expect(leftOf(kept, undefined)).toEqual([...kept.missing, ...kept.ledger]);
		expect(leftOf(kept, 'others')).toEqual([...kept.missing, ...kept.ledger]);
		expect(leftOf(kept, 'missing')).toEqual(kept.ledger);
		expect(leftOf(kept, 'files')).toEqual([...kept.missing, ...kept.ledger]);
	});
});

describe('MA-489 1a: the foot', () => {
	it('folds what is not on record into one tile that names it, and says what hides the number when all is', () => {
		const some = sheet([
			details([detail('a', 'x'), blank('Nominee'), blank('Scheme'), blank('Opened'), blank('Matures')])
		]);
		expect(footOf(picture(), partsOf(some, picture()), false)[0]).toMatchObject({
			label: 'Other details',
			title: '4 not on record',
			sub: [{ text: 'Nominee, Scheme and 2 more' }]
		});
		const all = sheet([details([detail('n', '1', { private: true })], 'The number shows in full.')]);
		expect(footOf(picture(), partsOf(all, picture()), false)[0]?.title).toBe('Shown in full');
		expect(footOf(picture(), partsOf(all, picture()), true)[0]?.title).toBe('Hidden with the amounts');
	});

	it('names its files, or says how one comes to be here', () => {
		const row = { id: 'd', name: 'statement.pdf', note: 'Tue 1 Dec 2026' } as unknown as FileRow;
		expect(footOf(picture(), partsOf(sheet([files([row])]), picture()), false)[0]).toMatchObject({
			label: 'Files · 1',
			title: 'statement.pdf',
			sub: [{ text: 'Tue 1 Dec 2026' }]
		});
		expect(
			footOf(picture(), partsOf(sheet([files([], 'No files yet. Send one in the chat.')]), picture()), false)[0]
		).toMatchObject({ title: 'No files yet', sub: [{ text: 'Send one in the chat.' }] });
	});

	it('has a way in to what went in, what is not on record yet and the steps to its value', () => {
		const row = { source: { kind: 'file', file: 'f9' } };
		const trail = { title: 'How it got here', steps: [{ rows: [row] }] } as unknown as NonNullable<
			RecordSheet['trail']
		>;
		const account = sheet(
			[
				{ kind: 'one_value', note: 'One value so far', ask: 'Send a picture' },
				{ kind: 'went_in', title: 'What went in', aside: 'last 12 months', text: 'By month.' }
			] as unknown as SheetSection[],
			{ trail }
		);
		const asks = [
			{ title: 'What went in', note: 'the first payment', ask: 'Add it' },
			{ title: 'When', note: '', ask: '' },
			{ title: 'A picture', note: '', ask: 'Send a picture' }
		];
		// the section in front already offers to send the picture
		const tiles = footOf(picture({ asks }), partsOf(account, picture()), false);
		expect(tiles.map((t) => t.id)).toEqual(['went_in', 'asks', 'trail']);
		expect(tiles[1]?.sub).toEqual([{ text: 'and 1 more' }]);
		const one = footOf(picture({ asks: asks.slice(0, 1) }), partsOf(account, picture()), false);
		expect(one[1]?.sub).toEqual([{ text: 'the first payment' }]);
	});

	it('a note that the section in front already says is not said again', () => {
		const note = (text: string) => ({ label: 'Note', title: 'Of note', text: [{ text }] });
		const notes = [note('By month.'), note('Another.')];
		const wentIn = { kind: 'went_in', title: 'What went in', text: 'By month.' } as unknown as SheetSection;
		const income = { kind: 'income', note: 'Another.' } as unknown as SheetSection;
		const said = (s: SheetSection) =>
			footOf(picture(), partsOf(sheet([s]), picture({ notes })), false).map((t) => t.sub[0]?.text);
		expect(said(wentIn)).toEqual(['Another.']);
		expect(said(income)).toEqual(['By month.']);
	});
});

describe('MA-489 1a: small words', () => {
	it('names two and counts the rest', () => {
		expect(named(['a', 'b', 'c'])).toBe('a, b, c');
		expect(named(['a', 'b', 'c', 'd'])).toBe('a, b and 2 more');
	});

	it('tells what an event was from its day', () => {
		expect(eventWords('Payout · Wed 2 Dec 2026')).toEqual(['Payout', 'Wed 2 Dec 2026']);
		expect(eventWords('Balance on record')).toEqual(['Balance on record', '']);
	});

	it('heads the editor by what it does, and leaves what a figure is counted in to its field', () => {
		expect(editTitle(edit('rate', 'Rate, a year', '7.1'))).toBe('Correct the rate');
		expect(editTitle(edit('nominee', 'Nominee', ''))).toBe('Add the nominee');
		expect(editTitle(edit('sip', 'SIP day'))).toBe('Correct the SIP day');
	});

	it('links only to a record’s own page', () => {
		expect(pageOf('/debts/home_loan')).toEqual({ base: '/debts', id: 'home_loan' });
		expect(pageOf('/assets/cash_1')).toEqual({ base: '/assets', id: 'cash_1' });
		for (const no of [
			undefined,
			'https://example.com/debts/x',
			'//example.com',
			'/debts/x/../y',
			'/audit/x',
			'javascript:x'
		])
			expect(pageOf(no)).toBeUndefined();
	});

	it('with amounts hidden, says nothing that sets what is owned against what is owed', () => {
		const whole = picture({
			says: [
				{ key: 'own', text: [], apart: true },
				{ key: 'bought', text: [] }
			],
			facts: [fact('owned', { apart: true }), fact('paid')]
		});
		const quiet = untold(whole);
		expect([quiet.says?.map((s) => s.key), quiet.facts?.map((f) => f.id)]).toEqual([['bought'], ['paid']]);
		expect(untold(picture())).toMatchObject({ says: [], facts: [] });
	});

	it('MA-489: with amounts hidden, a sentence that sets the two against each other says its quiet words', () => {
		const loan = {
			key: 'loan',
			text: [{ text: 'Owed, 53% of the value. Northgate.' }],
			apart: true,
			quiet: [{ text: 'Owed. Northgate.' }]
		};
		const plain = { key: 'bought', text: [{ text: 'Bought in 2019.' }] };
		const whole = picture({ says: [loan, { key: 'own', text: [{ text: '47% is owned.' }], apart: true }, plain] });
		const quiet = untold(whole);
		expect(quiet.says).toEqual([{ key: 'loan', text: loan.quiet }, plain]);
	});

	it('hides both halves of a price times a number of shares', () => {
		const [row] = hush([{ id: 'p', icon: 'x', title: 'Priced', note: '220 shares × ₹1,420.00' }]);
		expect(row?.note).not.toMatch(/220|1,420/);
	});
});
