import { describe, expect, it } from 'vitest';
import {
	badge,
	canConfirm,
	draftHash,
	editable,
	footLine,
	isDraftCard,
	isOpen,
	legendOf,
	openPrompt,
	orList,
	overLine,
	questionAt,
	shortHash,
	type DraftBody,
	type DraftCard
} from './draft.ts';
import { adminOf, nonAdmins } from '#lib/stub/oracle.ts';

/** Names from the figure set: its admin and its first member who is not. */
const A = adminOf();
const [B = A] = nonAdmins();

const ASK = {
	key: 'whose',
	after: 'counts',
	q: 'Whose is it?',
	chips: [
		{ id: A.id, label: A.name },
		{ id: B.id, label: B.name }
	],
	hint: 'Or type it below.',
	prompt: 'Or type whose',
	optional: false
};

function body(over: { [K in keyof DraftBody]?: DraftBody[K] | undefined } = {}): DraftBody {
	return {
		over: 'New savings',
		title: 'Instant access savings · Monzo',
		state: 'asking',
		lines: [
			{ key: 'balance', label: 'Balance', value: '£5,000', mark: 'said' },
			{ key: 'counts', label: 'Counts as', value: 'liquid', mark: 'worked' }
		],
		question: ASK,
		tech: [],
		flow: 'f-0412',
		hash: '4f1c00009a2e0000',
		...over
	} as DraftBody;
}

const card = (b: DraftBody): DraftCard => ({ type: 'draft', version: 1, id: 'm1.draft', fallback: 'x', body: b });

describe('MA-197 AC1: one draft card, every line marked where it came from', () => {
	it('says the kind and where the card stands over its title', () => {
		expect(overLine(body())).toBe('New savings · not saved yet');
		expect(overLine(body({ state: 'editing' }))).toBe('New savings · editing');
		expect(overLine(body({ state: 'saved' }))).toBe('New savings · saved');
		expect(overLine(body({ state: 'reading' }))).toBe('New savings · reading');
	});

	it('keys the marks on its lines in a fixed order, the message first, plus any the card offers', () => {
		expect(legendOf(body())).toEqual(['said', 'worked']);
		const b = body({
			lines: [
				{ key: 'a', label: 'A', value: '1', mark: 'needed' },
				{ key: 'b', label: 'B', value: '2', mark: 'answer' }
			],
			legend: ['estimate', 'looked']
		});
		expect(legendOf(b)).toEqual(['said', 'looked', 'answer', 'estimate', 'needed']);
	});

	it('refuses a card it cannot read, so the door shows the plain line instead', () => {
		expect(isDraftCard(card(body()))).toBe(true);
		expect(isDraftCard(card(body({ question: undefined })))).toBe(true);
		expect(isDraftCard({ ...card(body()), type: 'confirm' })).toBe(false);
		expect(isDraftCard({ ...card(body()), body: null })).toBe(false);
		expect(isDraftCard(card({ ...body(), state: 'gone' as DraftBody['state'] }))).toBe(false);
		expect(
			isDraftCard(card({ ...body(), lines: [{ key: 'a', label: 'A', value: '1', mark: 'guessed' }] } as never))
		).toBe(false);
		expect(isDraftCard(card({ ...body(), question: { ...ASK, chips: [{ id: 1 }] } } as never))).toBe(false);
		expect(isDraftCard(card({ ...body(), tech: [{ label: 'Kind' }] } as never))).toBe(false);
		const noted = body({
			lines: [{ key: 'gbp', label: 'In pounds', value: '£1', mark: 'worked', note: 'at $1.30 per £' }]
		});
		expect(isDraftCard(card(noted))).toBe(true);
		expect(isDraftCard(card({ ...noted, lines: [{ ...noted.lines[0], note: 1 }] } as never))).toBe(false);
	});

	it('hashes exactly the lines Confirm would commit, so a changed value changes the hash', () => {
		const a = draftHash([{ key: 'balance', value: '£5,000' }]);
		expect(a).toMatch(/^[0-9a-f]{16}$/);
		expect(draftHash([{ key: 'balance', value: '£5,000' }])).toBe(a);
		expect(draftHash([{ key: 'balance', value: '£5,001' }])).not.toBe(a);
		expect(shortHash(a)).toBe(`${a.slice(0, 4)}…${a.slice(-4)}`);
	});
});

describe('MA-197 AC2: the one question on its own line, answers filling the card in place', () => {
	it('counts what is left at the top right: to answer, more to answer, optional, or ready', () => {
		expect(badge(body())).toEqual({ tone: 'needed', text: '1 to answer' });
		const answered = body({
			lines: [...body().lines, { key: 'whose', label: 'Whose', value: 'Joint', mark: 'answer' }]
		});
		expect(badge(answered)).toEqual({ tone: 'needed', text: '1 more to answer' });
		expect(badge({ ...answered, question: { ...ASK, again: true } })?.text).toBe('1 to answer');
		expect(badge(body({ question: { ...ASK, optional: true } }))).toEqual({ tone: 'needed', text: '1 optional' });
		expect(badge(body({ state: 'ready', question: undefined }))).toEqual({ tone: 'ready', text: 'ready' });
		expect(badge(body({ state: 'editing' }))?.text).toBe('ready');
		expect(badge(body({ state: 'saved' }))).toBeUndefined();
	});

	it('says what is left beside Cancel while a needed question is open', () => {
		expect(footLine(body())).toBe('1 thing to answer, then Confirm');
		expect(footLine(body({ lines: [{ key: 'w', label: 'Whose', value: 'Joint', mark: 'answer' }] }))).toBe(
			'1 more to answer, then Confirm'
		);
		expect(footLine(body({ question: { ...ASK, again: true } }))).toBe('Answer it again, then Confirm');
	});

	it('draws the question under the line it names, or after the last line', () => {
		expect(questionAt(body())).toBe(1);
		expect(questionAt(body({ question: { ...ASK, after: 'balance' } }))).toBe(0);
		expect(questionAt(body({ question: { ...ASK, after: 'nowhere' } }))).toBe(1);
		expect(questionAt(body({ question: undefined }))).toBe(-1);
	});

	it('gives the composer the open question’s prompt, from the newest draft that asks', () => {
		const older = card(body({ question: { ...ASK, prompt: 'Or type the rent day' } }));
		const newer = card(body());
		expect(openPrompt([{ cards: [older] }, {}, { cards: [newer] }])).toBe('Or type whose');
		expect(openPrompt([{ cards: [card(body({ state: 'saved' }))] }])).toBeUndefined();
		expect(openPrompt([{ cards: [card(body({ state: 'editing' }))] }])).toBeUndefined();
		expect(openPrompt([])).toBeUndefined();
	});

	it('MA-37 AC3: a newer draft saved, cancelled, ready or in Edit leaves the older one’s question its prompt (R2-f2)', () => {
		const older = card(body({ question: { ...ASK, prompt: 'Type what it’s worth' } }));
		for (const state of ['saved', 'cancelled', 'expired', 'editing'] as const)
			expect(openPrompt([{ cards: [older] }, { cards: [card(body({ state, question: undefined }))] }])).toBe(
				'Type what it’s worth'
			);
		expect(openPrompt([{ cards: [older] }, { cards: [card(body({ state: 'ready', question: undefined }))] }])).toBe(
			'Type what it’s worth'
		);
		// a newer one asking only by its chips is the one asking: the composer keeps its own prompt
		expect(openPrompt([{ cards: [older] }, { cards: [card(body({ question: { ...ASK, prompt: '' } }))] }])).toBe(
			undefined
		);
	});

	it(`reads chips as a sentence: "${A.name}, ${B.name} or Joint"`, () => {
		expect(orList([A.name, B.name, 'Joint'])).toBe(`${A.name}, ${B.name} or Joint`);
		expect(orList(['Skip for now'])).toBe('Skip for now');
		expect(orList([])).toBe('');
	});
});

describe('MA-197 AC3: Confirm once nothing needed is left', () => {
	it('offers Confirm on a ready card, or beside an optional question, never while one is needed or in Edit', () => {
		expect(canConfirm(body({ state: 'ready', question: undefined }))).toBe(true);
		expect(canConfirm(body({ question: { ...ASK, optional: true } }))).toBe(true);
		expect(canConfirm(body())).toBe(false);
		expect(canConfirm(body({ state: 'editing' }))).toBe(false);
		expect(canConfirm(body({ state: 'saved' }))).toBe(false);
		expect(isOpen(body({ state: 'editing' }))).toBe(true);
		expect(isOpen(body({ state: 'expired' }))).toBe(false);
	});
});

describe('MA-197 AC4: Edit gives a pencil only to the lines that can change', () => {
	it('never to a line the engine worked out or looked up, whatever the card says', () => {
		expect(editable({ key: 'b', label: 'Balance', value: '£5,000', mark: 'said', edit: true })).toBe(true);
		expect(editable({ key: 'w', label: 'Whose', value: A.name, mark: 'answer', edit: true })).toBe(true);
		expect(editable({ key: 'c', label: 'Cost', value: '₹1', mark: 'estimate', edit: true })).toBe(true);
		expect(editable({ key: 'a', label: 'As of', value: 'today', mark: 'worked', edit: true })).toBe(false);
		expect(editable({ key: 'n', label: 'NAV', value: '₹87.30', mark: 'looked', edit: true })).toBe(false);
		expect(editable({ key: 'f', label: 'Folio', value: 'CAMS', mark: 'said' })).toBe(false);
	});
});

describe('MA-37 AC3: the c2 card, read from a file', () => {
	const SOURCE = {
		id: 'chat-1',
		name: 'Balanced-factsheet.pdf',
		count: '4 lines · pages 1 and 2',
		lines: [{ label: 'Holds', words: 'Equity 66% · Fixed income 34%', where: 'Page 2', unsure: true }]
	};
	const fileBody = (over: Partial<DraftBody> = {}) =>
		body({
			lines: [
				{ key: 'fund', label: 'Fund', value: 'BlackRock MyMap 5 Fund', mark: 'file' },
				{ key: 'holds', label: 'Holds', value: 'about 66% shares, 34% bonds', mark: 'unsure' },
				{ key: 'account', label: 'Account', value: 'not given', mark: 'needed' }
			],
			source: SOURCE,
			left: 3,
			...over
		});

	it('MA-37 AC3: counts every question left, “3 to answer”, and its foot says so', () => {
		expect(badge(fileBody())).toEqual({ tone: 'needed', text: '3 to answer' });
		expect(footLine(fileBody())).toBe('3 things to answer, then Confirm');
		expect(badge(fileBody({ left: 1 }))).toEqual({ tone: 'needed', text: '1 to answer' });
	});

	it('MA-37 AC3: keys the file’s marks as the board does, with no unmarked line when none is from the message', () => {
		expect(legendOf(fileBody())).toEqual(['file', 'unsure', 'needed']);
		const ready = fileBody({
			lines: [
				{ key: 'fund', label: 'Fund', value: 'x', mark: 'file' },
				{ key: 'value', label: 'Value', value: '£1', mark: 'answer' },
				{ key: 'asof', label: 'As of', value: 'today', mark: 'worked' }
			]
		});
		expect(legendOf(ready)).toEqual(['file', 'answer', 'worked']);
	});

	it('MA-37 AC3: a card with the file’s words, a before → after and the fold is a draft card; a broken one is not', () => {
		const good = fileBody({
			question: { ...ASK, words: { where: 'Page 2, the allocation chart:', text: 'Equity 66%' } },
			lines: [
				{
					key: 'value',
					label: 'Value',
					value: '£1 → £2',
					mark: 'file',
					change: { before: { amount: '1', currency: 'GBP' }, after: { amount: '2', currency: 'GBP' } }
				}
			]
		});
		expect(isDraftCard(card(good))).toBe(true);
		expect(isDraftCard(card({ ...good, source: { ...SOURCE, lines: [{ label: 'x' }] } as never }))).toBe(false);
		expect(isDraftCard(card({ ...good, left: '3' } as never))).toBe(false);
		expect(isDraftCard(card({ ...good, question: { ...ASK, words: { where: 1 } } } as never))).toBe(false);
		expect(
			isDraftCard(
				card({
					...good,
					lines: [{ key: 'v', label: 'V', value: 'x', mark: 'file', change: { before: { amount: 1 } } }]
				} as never)
			)
		).toBe(false);
	});

	it('MA-37 AC3: a question answered only by its chips leaves the composer its own prompt', () => {
		const chipsOnly = fileBody({ question: { ...ASK, prompt: '' } });
		expect(openPrompt([{ cards: [card(chipsOnly)] }])).toBeUndefined();
		expect(openPrompt([{ cards: [card(fileBody())] }])).toBe('Or type whose');
	});
});
