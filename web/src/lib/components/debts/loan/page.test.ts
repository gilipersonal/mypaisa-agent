import { describe, expect, it } from 'vitest';
import type { RecordSheet, SheetSection } from '#lib/wealth/records.ts';
import { SAMPLES } from '../samples/samples.ts';
import { openDebt } from './open.ts';
import { caseOf, LOANS, ownOf } from './golden.ts';
import { noteOf, partsOf, splitYears, toldOf } from './page.ts';

const { mortgage, homeloan, balance, card } = SAMPLES;

describe('MA-496: what stands round a debt’s picture', () => {
	it('MA-496: every section of every sample has its place, but the chart the picture is in place of', () => {
		const placed = new Set(['stats', 'events', 'details', 'files', 'callout', 'single', 'bars', 'whatifs']);
		for (const sheet of [mortgage, homeloan, balance, card])
			for (const s of sheet.sections) if (s.kind !== 'chart') expect(placed, s.kind).toContain(s.kind);
	});

	it('MA-496: every figure that may be corrected is among the page’s, wherever its pencil stands', () => {
		for (const sheet of [mortgage, homeloan, balance, card]) {
			const found = new Set<string>();
			JSON.stringify(sheet.sections, (k, v: unknown) => {
				if (k === 'edit' && typeof v === 'object' && v && 'field' in v) found.add(String(v.field));
				return v;
			});
			const fields = partsOf(sheet).edits.map((e) => e.field);
			for (const field of found) expect(fields).toContain(field);
		}
	});

	it('MA-496: a debt with no events has no list of them, and so no empty half of the page', () => {
		const none = { kind: 'events', title: 'Events', aside: '0 events', rows: [] } as unknown as SheetSection;
		expect(partsOf({ sections: [none] }).events).toBeUndefined();
		expect(partsOf(mortgage).events?.rows.length).toBeGreaterThan(0);
	});

	it('MA-496: what is not on record is told apart, and the files line says how many there are', () => {
		const parts = partsOf(mortgage);
		expect(parts.missing).toHaveLength(6);
		expect(parts.files?.said).toBe('No files yet');
		expect(parts.files?.why).toMatch(/^A mortgage statement sent in the chat/);
		const row = { documentId: 'd1' } as unknown as Extract<SheetSection, { kind: 'files' }>['rows'][number];
		const kept = (n: number) =>
			partsOf({ sections: [{ kind: 'files', rows: Array.from({ length: n }, () => row) } as SheetSection] }).files
				?.said;
		expect([kept(1), kept(2)]).toEqual(['1 file', '2 files']);
	});

	it('MA-496: a call-out, one balance and a figure’s own note are each a note of the page', () => {
		const sections = [
			{ kind: 'callout', tone: 'warn', title: 'Late', text: 'One is late.' },
			{ kind: 'callout', tone: 'info', title: 'Ask', text: 'Is it right?' },
			{ kind: 'single', title: 'One balance on record', text: 'A line needs two.' }
		] as unknown as RecordSheet['sections'];
		expect(partsOf({ sections }).notes.map((n) => [n.icon, n.warn])).toEqual([
			['clock', true],
			['circle-question-mark', false],
			['chart-line', false]
		]);
		expect(partsOf(mortgage).notes[0]?.icon).toBe('square-function');
	});

	it('MA-496: a year of payments also says what came off the loan and what was interest', () => {
		const history = partsOf(mortgage).events?.history;
		const split = splitYears(history, mortgage.drawn);
		const year = split?.years.find((y) => y.label === '2026');
		expect(year?.said.map((b) => b.text ?? '').join('')).toMatch(/off the loan, .*interest$/);
		expect(split?.years.map((y) => y.rows.length)).toEqual(history?.years.map((y) => y.rows.length));
		expect(splitYears(undefined, mortgage.drawn)).toBeUndefined();
		expect(splitYears(history, card.drawn)).toBe(history);
	});
});

describe('MA-496: a loan that is paid off speaks of nothing to come', () => {
	const paid = LOANS.filter(([, s]) => s.drawn.draw.way === 'clear');
	const stat = (id: string) => ({ id, label: id, text: '1', note: '' });
	const row = (id: string) => ({ id, icon: 'calendar', title: id, note: '' });
	/** The rows the api has sent of one, whether or not it still does. */
	const sections = [
		{ kind: 'stats', title: 'The loan', aside: '', cols: 4, stats: ['payment', 'rate', 'interest', 'frees'].map(stat) },
		{ kind: 'events', title: 'Events', aside: '4 events', rows: ['next', 'last', 'payoff', 'first'].map(row) }
	] as unknown as RecordSheet['sections'];
	const ids = (rows: readonly { id: string }[] | undefined) => rows?.map((r) => r.id);

	it('MA-496: there are such loans to hold it to', () => {
		expect(paid.length).toBeGreaterThan(1);
	});

	it.each(paid)('MA-496: %s: no payment that is next, no interest left, nothing it will free', (_, sheet) => {
		const told = toldOf(partsOf({ sections }), sheet.drawn);
		expect(ids(told.stats[0]?.stats)).toEqual(['payment', 'rate']);
		expect(ids(told.events?.rows)).toEqual(['last', 'first']);
		expect(told.events?.aside).toBe('2 events');
		const own = toldOf(partsOf(sheet), sheet.drawn);
		for (const id of ['interest', 'frees', 'next', 'payoff'])
			expect([...(ids(own.stats[0]?.stats) ?? []), ...(ids(own.events?.rows) ?? [])]).not.toContain(id);
	});

	it('MA-496: a list or a strip with nothing else in it goes, and what may be corrected stays', () => {
		const { drawn } = caseOf('closed');
		const bare = partsOf({ sections });
		const alone = {
			...bare,
			stats: bare.stats.map((s) => ({ ...s, stats: s.stats.filter((x) => x.id === 'frees') })),
			events: bare.events && { ...bare.events, rows: bare.events.rows.filter((r) => r.id === 'next') }
		};
		expect(toldOf(alone, drawn)).toMatchObject({ stats: [], events: undefined });
		const edited = {
			...bare,
			stats: bare.stats.map((s) => ({ ...s, stats: s.stats.map((x) => ({ ...x, edit: { field: x.id } as never })) }))
		};
		expect(ids(toldOf(edited, drawn).stats[0]?.stats)).toHaveLength(4);
	});

	it('MA-496: the last figure of a record that was closed is not “left to pay”, and hidden no two are told apart', () => {
		const nothing = caseOf('closed');
		const some = { ...nothing, value: { amount: '300', currency: 'GBP' as const } };
		expect([noteOf(nothing, false), noteOf(some, false)]).toEqual(['left to pay', 'the last figure on record']);
		expect(noteOf(some, true)).toBe(noteOf(nothing, true));
		expect(noteOf(mortgage, true)).toBe('left to pay');
	});

	it('MA-496: every other loan keeps all it was sent', () => {
		for (const [name, sheet] of LOANS.filter(([, s]) => s.drawn.draw.way !== 'clear')) {
			const [parts, told] = [partsOf(sheet), toldOf(partsOf(sheet), sheet.drawn)];
			expect(
				told.stats.map((s) => ids(s.stats)),
				name
			).toEqual(parts.stats.map((s) => ids(s.stats)));
			expect(told.events, name).toEqual(parts.events);
		}
	});

	it('MA-496: “Ends” is said as the picture has it', () => {
		const ends = (sheet: (typeof LOANS)[number][1]) =>
			toldOf(partsOf(sheet), sheet.drawn).stats.flatMap((s) => s.stats.filter((x) => x.id === 'ends'))[0];
		expect(ends(caseOf('date_alone'))).toMatchObject({ text: 'May 2027', note: 'its end date on record' });
		expect(ends(ownOf('bnpl_1'))?.note).toMatch(/; its record says May 2027$/);
	});
});

describe('MA-505: which story a debt opens with', () => {
	it('MA-505: every way a debt is drawn has one, on the one island and in the one frame', async () => {
		const ways = ['repays', 'level', 'open', 'clear', 'card'] as const;
		const opened = await Promise.all(ways.map(openDebt));
		const stories = opened.map((o) => o.picture?.storyOf);
		expect(stories.every((s) => s !== undefined)).toBe(true);
		expect(stories[0], 'one that is cleared at its end is told as one that is paid on').toBe(stories[1]);
		expect(new Set(stories).size).toBe(4);
		expect(new Set(opened.map((o) => o.picture?.Stage)).size).toBe(1);
		expect(new Set(opened.map((o) => o.Debt)).size).toBe(1);
	});
});
