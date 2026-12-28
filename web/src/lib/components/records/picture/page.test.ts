// MA-489 (1a): what stands round the picture on an asset's page, and where. The household, its records and every figure
// are made up.
import { describe, expect, it } from 'vitest';
import type { PicFact, Picture } from '#lib/wealth/picture.ts';
import type { FileRow, KeyDetail, RecordEdit, RecordSheet, SheetSection, Stat } from '#lib/wealth/records.ts';
import {
	detailSpans,
	editsOf,
	editTitle,
	even,
	eventWords,
	factSpans,
	find,
	footOf,
	footSpans,
	headChips,
	hush,
	keptIn,
	leftOf,
	leftOut,
	named,
	pageOf,
	pairs,
	partsOf,
	untold,
	xirrOf
} from './page.ts';
import { PicState } from './pic.svelte.ts';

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
const shares = (styles: readonly string[], letter: string): number[] =>
	styles.map((s) =>
		Number(
			s
				.split(';')
				.find((x) => x.startsWith(`--${letter}:`))
				?.slice(4)
		)
	);

describe('MA-489 1a: no row of tiles ends short', () => {
	it('spreads them over the fewest rows, the fuller ones first', () => {
		expect(even(0, 5)).toEqual([]);
		expect(even(5, 5)).toEqual([5, 5, 5, 5, 5]);
		expect(even(7, 5)).toEqual([4, 4, 4, 4, 3, 3, 3]);
		expect(even(3, 2)).toEqual([2, 2, 1]);
	});

	it('every row of every count adds up to a whole one, at each width', () => {
		for (let n = 1; n <= 14; n += 1)
			for (const max of [2, 3, 5, 6])
				expect(even(n, max).reduce((sum, k) => sum + 1 / k, 0)).toBeCloseTo(
					even(n, max).length === 0 ? 0 : Math.ceil(n / max),
					9
				);
	});

	it('pairs two short ones on a phone, and gives a long one or an odd one the row', () => {
		expect(pairs([false, false, true, false])).toEqual([2, 2, 1, 1]);
		expect(pairs([])).toEqual([]);
	});

	it('leaves out on a phone what the picture says, never the one way to correct it, to its file or to its page', () => {
		expect(leftOut(fact('a', { drawn: true }))).toBe(true);
		expect(leftOut(fact('a'))).toBe(false);
		expect(leftOut(fact('a', { drawn: true, edit: edit('a') }))).toBe(false);
		expect(leftOut(fact('a', { drawn: true, href: '/debts/loan' }))).toBe(false);
		expect(leftOut(fact('a', { drawn: true, source: { kind: 'chat', text: 'From the chat' } as never }))).toBe(false);
	});

	it('six figures share a row on the widest card, unless one opens a page of its own', () => {
		const six = Array.from({ length: 6 }, (_, i) => fact(String(i)));
		expect(shares(factSpans(six), 'w')).toEqual([6, 6, 6, 6, 6, 6]);
		expect(shares(factSpans(six), 'd')).toEqual([3, 3, 3, 3, 3, 3]);
		expect(shares(factSpans([fact('loan', { href: '/debts/loan' }), ...six.slice(1)]), 'w')).toEqual([
			3, 3, 3, 3, 3, 3
		]);
	});

	it('a phone’s pairs skip the figures it leaves out', () => {
		const some = [fact('a'), fact('b', { drawn: true }), fact('c'), fact('d', { text: 'Akash and Mashu, half each' })];
		expect(shares(factSpans(some), 's')).toEqual([2, 1, 2, 1]);
	});

	it('the first detail stands alone on a phone, and the number never shares its row', () => {
		const rows = [detail('n', '1'), detail('a', 'x'), detail('b', 'y'), detail('c', 'z', { private: true })];
		expect(shares(detailSpans(rows), 's')).toEqual([1, 2, 2, 1]);
		expect(detailSpans([])).toEqual([]);
	});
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

	it('takes an account’s XIRR from its returns, with its working, and says plainly when there is none', () => {
		const chip = { text: 'From pay-ins', tone: 'neutral', working: { title: 'How' } };
		const returns = (text: string) =>
			sheet([
				{
					kind: 'returns',
					title: 'Returns',
					aside: '',
					cells: [{ id: 'xirr', label: 'XIRR', text, chip }]
				} as unknown as SheetSection
			]);
		expect(xirrOf(returns('9.4%'))).toEqual({ ...chip, text: 'XIRR 9.4%' });
		expect(xirrOf(returns('Not worked out'))?.text).toBe('XIRR · From pay-ins');
		expect(xirrOf(sheet([]))).toBeUndefined();
		const own = { text: 'XIRR 6% · Default' } as unknown as NonNullable<RecordSheet['xirr']>;
		expect(xirrOf(sheet([], { xirr: own }))).toBe(own);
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
		expect(footOf(picture(), parts, false)[0]).toMatchObject({
			id: 'inside',
			title: 'Not on record',
			sub: [{ text: 'Say it in the chat.' }]
		});
		const drawn = picture({
			draw: { kind: 'graph', of: 'account' } as unknown as NonNullable<Picture['draw']>,
			facts: [fact('a')]
		});
		// beside a graph, the strip lists what is inside; with nothing on record there, the tile still says so
		const held = { kind: 'inside', title: 'Inside', rows: [{ name: 'A fund' }] } as unknown as SheetSection;
		expect(partsOf(sheet([held, one]), drawn)).toMatchObject({ facts: [], lead: undefined, inside: undefined });
		expect(partsOf(sheet([inside, one]), drawn).inside).toEqual({ section: inside, index: 0 });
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
		expect(leftOf(kept, 'ledger')).toEqual(kept.missing);
		expect(leftOf(kept, 'missing')).toEqual(kept.ledger);
		expect(leftOf(kept, 'files')).toEqual([...kept.missing, ...kept.ledger]);
	});
});

describe('MA-489 1a: the foot', () => {
	const event = (title: string, more: object = {}) => ({ id: title, title, note: 'paid out', ...more });
	const events = (rows: object[], aside: string, more: object = {}): SheetSection =>
		({ kind: 'events', title: 'Events', aside, rows, ...more }) as unknown as SheetSection;

	it('shows the newest event with how many there are, and lights a lone one', () => {
		const fig = { amount: '5000', currency: 'INR' };
		const many = sheet([events([event('Payout · Wed 2 Dec 2026', { fig }), event('Opened')], '21 events')]);
		expect(footOf(picture(), partsOf(many, picture()), false)[0]).toMatchObject({
			label: 'Events · 21',
			title: 'Payout',
			fig,
			sub: [{ text: 'Wed 2 Dec 2026 · paid out' }],
			lights: undefined
		});
		const one = sheet([events([event('Balance on record')], '1 event')]);
		expect(footOf(picture({ event: 'age' }), partsOf(one, picture()), false)[0]).toMatchObject({
			lights: 'age',
			title: 'Balance on record'
		});
		const sips = sheet([events([event('Next: Thu 10 Dec')], '46 SIPs so far', { history: { years: [] } })]);
		expect(footOf(picture({ event: 'age' }), partsOf(sips, picture()), false)[0]).toMatchObject({
			label: 'Events · 46 SIPs so far',
			lights: undefined
		});
	});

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

	it('has a way in to an account’s returns, its payments, what went in and what is not on record yet', () => {
		const account = sheet([
			{
				kind: 'returns',
				title: 'Returns',
				cells: [{ id: 'gain', label: 'Gain', fig: { amount: '1', currency: 'GBP' } }]
			},
			{
				kind: 'ledger',
				title: 'Payments and balances',
				payments: { label: 'Payments · 43' },
				balances: { label: 'Balances · 8' }
			},
			{ kind: 'one_value' },
			{ kind: 'went_in', title: 'What went in', aside: 'last 12 months', text: 'By month.' }
		] as unknown as SheetSection[]);
		const asks = [
			{ title: 'What went in', note: 'the first payment', ask: 'Add it' },
			{ title: 'When', note: '', ask: '' }
		];
		const drawn = picture({ asks });
		const tiles = footOf(drawn, partsOf(account, drawn), false);
		expect(tiles.map((t) => t.id)).toEqual(['returns', 'ledger', 'went_in', 'asks']);
		expect(tiles[1]).toMatchObject({ title: 'Payments · 43', sub: [{ text: 'Balances · 8' }] });
		expect(tiles[3]?.sub).toEqual([{ text: 'and 1 more' }]);
	});

	it('four tiles share a row on a wide page, and three do elsewhere', () => {
		const tile = (id: string) => ({ id, label: id, title: id, sub: [], over: { kind: 'files' as const } });
		expect(shares(footSpans(['a', 'b', 'c', 'd'].map(tile)), 'd')).toEqual([4, 4, 4, 4]);
		expect(shares(footSpans(['a', 'b', 'c', 'd', 'e'].map(tile)), 'd')).toEqual([3, 3, 3, 2, 2]);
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
		// pressed, its tile says those words, and not the line at rest
		const pic = new PicState(() => quiet);
		pic.press('loan');
		expect(pic.says).toEqual(loan.quiet);
		// shown, the page says the whole of it
		const shown = new PicState(() => whole);
		shown.press('loan');
		expect(shown.says).toEqual(loan.text);
	});

	it('hides both halves of a price times a number of shares', () => {
		const [row] = hush([{ id: 'p', icon: 'x', title: 'Priced', note: '220 shares × ₹1,420.00' }]);
		expect(row?.note).not.toMatch(/220|1,420/);
	});
});
