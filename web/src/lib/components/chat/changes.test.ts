/** MA-40 (board Web v4 · What changed this week, d1): the card's week, worked out from Audit's own list of the last
 * seven days on the stub ledger (the stub's day is Wed 2 Dec, on its own clock, never the machine's). */
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { auditKeys, type AuditFilters, type ChangeList, type RowItem } from '#lib/api/audit.ts';
import { MASK } from '#lib/privacy/mask.ts';
import { StubAuditSource, auditScenarioOf } from '#lib/stub/audit.ts';
import ChangesCase from './ChangesCase.svelte';
import {
	AUDIT_ALL,
	AUDIT_WEEK,
	FOLDED,
	andList,
	counted,
	dateOf,
	daysShown,
	foldLabel,
	folds,
	howWords,
	isChange,
	lastChange,
	rowAction,
	rowHint,
	spanLabel,
	weekOf,
	whoLine,
	whoWords
} from './changes.ts';

const WEEK: AuditFilters = { who: null, record: null, range: { kind: 'week' } };
const ALL: AuditFilters = { who: null, record: null, range: { kind: 'all' } };
const NOW = { moment: 'now', loading: false, failOnce: null } as const;

const week = (s: StubAuditSource) => s.changes('household', WEEK);
const titles = (rows: readonly RowItem[]) => rows.map((r) => r.title);

/** A row as the list gives it, for the cases the stub's ledger has none of. */
const row = (id: number, over: Partial<RowItem> = {}): RowItem => ({
	id,
	time: '09:00',
	title: `Row ${String(id)}`,
	opening: false,
	who: 'Mashu',
	how: 'chat',
	deleted: false,
	...over
});

/** Removes every match, again and again until none is left. */
function stripAll(s: string, pattern: RegExp, by = ''): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, by);
	}
	return out;
}
/** Svelte's hydration comments, then every tag, gone: the card's words alone. */
const bareOf = (html: string): string => stripAll(stripAll(html, /<!--[^>]*-->/g), /<[^>]*>/g);
/** The card's words, a space where each tag was. */
function text(html: string): string {
	return stripAll(stripAll(html, /<!--[^>]*-->/g), /<[^>]*>/g, ' ').replace(/\s+/g, ' ');
}

async function drawn(s: StubAuditSource, options: { hidden?: boolean; admin?: boolean } = {}): Promise<string> {
	const client = new QueryClient();
	client.setQueryData(auditKeys.changes('household', WEEK), await week(s));
	return text(render(ChangesCase, { props: { source: s, client, ...options } }).body);
}

describe('MA-40 AC1: every change of the last seven days, with who and when', () => {
	it('MA-40 AC1: the head summarises the count, the seven days and who; every change newest first under Audit’s days', async () => {
		const w = weekOf(await week(new StubAuditSource()), true);
		expect(w.head).toBe('4 changes in the household’s records');
		expect(w.sub).toBe('Thu 26 Nov to Wed 2 Dec · 3 by you · 1 by Mashu');
		expect(w.days.map((d) => [d.label, d.count])).toEqual([
			['Today · Wed 2 Dec', '2 changes'],
			['Yesterday · Tue 1 Dec', '1 change'],
			['Mon 30 Nov', '1 change']
		]);
		expect(w.changes.map((r) => [r.time, r.title, whoWords(r), howWords(r)])).toEqual([
			['09:52', 'Home, Reading · value', 'You', 'in place'],
			['09:41', 'Instant access savings · Monzo · added', 'You', 'in the chat'],
			['19:20', 'Parag Parikh Flexi Cap · 46 SIP instalments', 'You', 'from CAS-Oct-2026.pdf'],
			['21:14', 'Quiet hours · Mashu’s preference', 'Mashu', 'in the chat']
		]);
		expect(w.plain).toBe('4 changes in the household’s records, Thu 26 Nov to Wed 2 Dec: 3 by you, 1 by Mashu.');
	});

	it('MA-40 AC1: file openings are counted, not listed; the statement’s file kept folds into its change', async () => {
		const w = weekOf(await week(new StubAuditSource()), true);
		expect(w.total).toBe(7);
		expect(w.openings).toBe(2);
		expect(titles(w.kept)).toEqual(['CAS-Oct-2026.pdf · kept']);
		expect(w.changes.some((r) => r.opening || r.record?.startsWith('file:'))).toBe(false);
		expect(w.foot).toBe('7 rows there: these 4 changes, the statement’s file kept and 2 file openings');
		expect(w.source).toBe('From the audit log, rows #1840 to #1846');
	});

	it('MA-40 AC1: a row opens its record’s page, or its own row in Audit when it has none; the foot opens Audit', async () => {
		const later = new StubAuditSource({ scenario: { ...NOW, moment: 'later' } });
		const w = weekOf(await week(later), true);
		const by = (t: string) => w.changes.find((r) => r.title.startsWith(t));
		expect(rowAction(by('Home, Reading') ?? row(0))).toBe('go.assets/home');
		expect(rowAction(by('Parag Parikh') ?? row(0))).toBe('go.assets/ppfas');
		// a deleted record and a preference have no page of their own
		expect(rowAction(by('Infosys · deleted') ?? row(0))).toBe('go.audit?row=1848');
		expect(rowAction(by('Quiet hours') ?? row(0))).toBe('go.audit?row=1840');
		expect(rowAction(row(7, { page: 'debts/car' }))).toBe('go.debts/car');
		expect([rowHint({ page: 'assets/home' }), rowHint({ page: 'debts/car' }), rowHint({})]).toEqual([
			'Opens it on Assets',
			'Opens it on Debts',
			'Opens its row in Audit'
		]);
		expect([AUDIT_WEEK, AUDIT_ALL]).toEqual(['go.audit', 'go.audit?range=all']);
	});

	it('MA-40 AC1: Technical says what was read and how, never a figure the model made', async () => {
		const w = weekOf(await week(new StubAuditSource()), true);
		expect(w.tech).toEqual([
			{ label: 'Read by', value: 'get_audit(range: last_7_days)' },
			{ label: 'Range', value: 'Thu 26 Nov to Wed 2 Dec, to 10:05' },
			{ label: 'Rows', value: '#1840 to #1846 · 7 rows' },
			{ label: 'Listed', value: '4 changes from 5 rows' },
			{ label: 'Not listed', value: '2 file openings, which change nothing' },
			{ label: 'Who sees', value: 'every row (an admin)' },
			{ label: 'Chain', value: 'intact at the last check, Sun 29 Nov' }
		]);
		// the next Sunday's check failed: Technical says so
		const chain = weekOf(await week(new StubAuditSource({ scenario: { ...NOW, moment: 'chain' } })), true);
		expect(chain.tech.find((t) => t.label === 'Chain')?.value).toBe('failed the check of Sun 6 Dec');
	});

	it('MA-40 AC1: the words the card is made of', () => {
		expect(spanLabel('2026-10-20', '2026-10-26')).toBe('Tue 20 to Mon 26 Oct');
		expect(spanLabel('2026-11-26', '2026-12-02')).toBe('Thu 26 Nov to Wed 2 Dec');
		expect(spanLabel('2026-12-28', '2027-01-03')).toBe('Mon 28 Dec 2026 to Sun 3 Jan 2027');
		expect(spanLabel('2026-12-02', '2026-12-02')).toBe('Wed 2 Dec');
		expect([dateOf('Today · Wed 2 Dec'), dateOf('Yesterday · Tue 1 Dec'), dateOf('Mon 30 Nov')]).toEqual([
			'Wed 2 Dec',
			'Tue 1 Dec',
			'Mon 30 Nov'
		]);
		expect([andList([]), andList(['A']), andList(['A', 'B']), andList(['A', 'B', 'C'])]).toEqual([
			'',
			'A',
			'A and B',
			'A, B and C'
		]);
		expect([counted(1, 'change'), counted(3, 'change')]).toEqual(['1 change', '3 changes']);
		// you first, the members as they come, the schedule last (d1: "4 by you · 1 by Mashu · 1 by the schedule")
		expect(
			whoLine([
				row(1, { who: 'MyPaisa', how: 'schedule' }),
				row(2, { who: 'Mashu' }),
				...[3, 4, 5, 6].map((id) => row(id, { who: 'Akash', mine: true }))
			])
		).toBe('4 by you · 1 by Mashu · 1 by the schedule');
		expect(howWords(row(1, { how: 'check_in' }))).toBe('a check-in');
		expect(howWords(row(1, { how: 'file' }))).toBe('from a file');
		expect(isChange(row(1))).toBe(true);
		expect(isChange(row(1, { opening: true }))).toBe(false);
		expect(isChange(row(1, { record: 'file:cas' }))).toBe(false);
	});

	it('MA-40 AC1: the foot and the source say what Audit holds whatever the week holds', () => {
		const list = (items: RowItem[]): ChangeList => ({
			sub: '',
			count: '',
			short: '',
			total: items.length,
			days: [{ label: 'Today · Wed 2 Dec', count: '', items }],
			menus: {
				whoHeading: '',
				who: [],
				recordsHeading: '',
				records: [],
				everything: [],
				everythingLabel: '',
				ranges: [],
				from: '2026-11-26',
				to: '2026-12-02'
			}
		});
		const one = weekOf(list([row(9)]), true);
		expect(one.foot).toBe('1 row there: this change');
		expect(one.source).toBe('From the audit log, row #9');
		// no clock and no chain given: Technical says the range alone, and no chain line
		expect(one.tech.find((t) => t.label === 'Range')?.value).toBe('Thu 26 Nov to Wed 2 Dec');
		expect(one.tech.some((t) => t.label === 'Chain')).toBe(false);
		const kept = weekOf(
			list([row(9), row(8, { record: 'file:a', how: 'file' }), row(7, { record: 'file:b', how: 'file' })]),
			true
		);
		expect(kept.foot).toBe('3 rows there: this change and 2 files kept');
		const lone = weekOf(list([row(9), row(8, { record: 'file:a', how: 'file' })]), true);
		expect(lone.foot).toBe('2 rows there: this change and 1 file kept');
		// a week of openings alone changed nothing, and says so
		const opened = weekOf(list([row(5, { opening: true, how: 'opened' })]), true);
		expect(opened.head).toBe('Nothing changed in the household’s records');
		expect(opened.foot).toBe('1 row there: 1 file opening');
		expect(opened.source).toBe('From the audit log, row #5 · none of them a change');
	});
});

describe('MA-40 AC2: a member sees only what she may see', () => {
	it('MA-40 AC2: a member who is not an admin sees her records’ rows and the household’s, hers as “You”', async () => {
		const w = weekOf(await week(new StubAuditSource({ me: 'mashu' })), false);
		expect(w.head).toBe('3 changes to your records and the household’s');
		expect(w.sub).toBe('Thu 26 Nov to Wed 2 Dec · 1 by you · 2 by Akash');
		expect(w.changes.map((r) => [r.title, whoWords(r)])).toEqual([
			['Home, Reading · value', 'Akash'],
			['Parag Parikh Flexi Cap · 46 SIP instalments', 'Akash'],
			['Quiet hours · Mashu’s preference', 'You']
		]);
		// the admin's own savings are not hers, and nothing counts what she cannot see
		expect(titles(w.changes).some((t) => t.includes('Monzo'))).toBe(false);
		expect(w.foot).toBe('6 rows there: these 3 changes, the statement’s file kept and 2 file openings');
		expect(w.tech.find((t) => t.label === 'Who sees')?.value).toBe(
			'the rows for your records and the household’s (a member)'
		);
	});

	it('MA-40 AC2: the card as she reads it says nothing of the rows she cannot see', async () => {
		const html = await drawn(new StubAuditSource({ me: 'mashu' }), { admin: false });
		expect(html).toContain('3 changes to your records and the household’s');
		expect(html).toContain('You · in the chat');
		expect(html).not.toContain('Monzo');
		expect(html).not.toMatch(/hidden|can’t see|cannot see|more rows|other members/i);
	});
});

describe('MA-40 AC3: the states the board draws', () => {
	it('MA-40 AC3: Hide amounts on masks every amount; counts, times, names and words stay', async () => {
		const shown = await drawn(new StubAuditSource());
		expect(shown).toContain('£415,000');
		expect(shown).toContain('₹4,60,000');
		const hidden = await drawn(new StubAuditSource(), { hidden: true });
		expect(hidden).not.toMatch(/£\s?\d|₹\s?\d/);
		expect(hidden).toContain(`£${MASK}`);
		expect(hidden).toContain(`₹${MASK}`);
		for (const kept of [
			'4 changes in the household’s records',
			'09:52',
			'46 SIP instalments',
			'None set',
			'After 9 pm'
		])
			expect(hidden).toContain(kept);
	});

	it('MA-40 AC3: a longer week folds to the four newest, with the days the rest are on; opened, every change', async () => {
		const s = new StubAuditSource({ scenario: { ...NOW, moment: 'later' } });
		// the household paused and resumed in the chat: two more of the household's own rows
		s.paused('paused', 'akash', '2026-12-02T10:20');
		s.paused('resumed', 'akash', '2026-12-02T10:21');
		const w = weekOf(await week(s), true);
		expect(w.head).toBe('7 changes in the household’s records');
		expect(w.sub).toBe('Thu 26 Nov to Wed 2 Dec · 6 by you · 1 by Mashu');
		expect(folds(w)).toBe(true);
		const folded = daysShown(w, false);
		expect(folded.flatMap((d) => d.rows)).toHaveLength(FOLDED);
		expect(folded.map((d) => d.label)).toEqual(['Today · Wed 2 Dec']);
		expect(foldLabel(w, false)).toBe('Show the other 3 · Wed 2 Dec, Tue 1 Dec and Mon 30 Nov');
		expect(daysShown(w, true).flatMap((d) => d.rows)).toHaveLength(7);
		expect(foldLabel(w, true)).toBe('Show fewer');
		expect(w.foot).toBe('11 rows there: these 7 changes, the statement’s file kept and 3 file openings');
		// six changes or fewer never fold
		const now = weekOf(await week(new StubAuditSource()), true);
		expect([folds(now), foldLabel(now, false), daysShown(now, false)]).toEqual([false, undefined, now.days]);
	});

	it('MA-40 AC3: a quiet week says so, points to the last change and opens Audit on all time', async () => {
		expect(auditScenarioOf('?audit=quiet')).toMatchObject({ moment: 'now', quiet: true });
		expect(auditScenarioOf('?audit=later').quiet).toBeUndefined();
		const s = new StubAuditSource({ scenario: auditScenarioOf('?audit=quiet') });
		const w = weekOf(await week(s), true);
		expect(w.changes).toHaveLength(0);
		expect(w.head).toBe('Nothing changed in the household’s records');
		expect(w.sub).toBe('Sun 6 to Sat 12 Dec · no record added, corrected or deleted, and no check-in answered');
		expect(w.source).toBe('From the audit log · no rows in these 7 days');
		expect(w.foot).toBe('');
		expect(w.tech.find((t) => t.label === 'Rows')?.value).toBe('none');
		expect(lastChange(await s.changes('household', ALL))).toBe(
			'The last change was on Wed 2 Dec, 09:52: Home, Reading · value, by you, in place.'
		);
		const member = new StubAuditSource({ me: 'mashu', scenario: auditScenarioOf('?audit=quiet') });
		expect(weekOf(await week(member), false).head).toBe('Nothing changed in your records or the household’s');
		expect(lastChange(await member.changes('household', ALL))).toBe(
			'The last change was on Wed 2 Dec, 09:52: Home, Reading · value, by Akash, in place.'
		);
		expect(lastChange(undefined)).toBe('No change is recorded yet: the first one comes from the chat.');
		// the schedule's row is the schedule's
		const scheduled: ChangeList = {
			...(await week(new StubAuditSource())),
			days: [{ label: 'Tue 20 Oct', count: '', items: [row(1, { who: 'MyPaisa', how: 'schedule', time: '09:00' })] }]
		};
		expect(lastChange(scheduled)).toBe(
			'The last change was on Tue 20 Oct, 09:00: Row 1, by the schedule, the schedule.'
		);
	});

	it('MA-40 AC3: the rows are read through Audit’s own query, so the card and Audit never disagree', async () => {
		const s = new StubAuditSource();
		const client = new QueryClient();
		client.setQueryData(auditKeys.changes('household', WEEK), await week(s));
		const html = text(render(ChangesCase, { props: { source: s, client } }).body);
		expect(html).toContain('Open Audit, last 7 days');
		expect(html).toContain('From the audit log, rows #1840 to #1846');
		// the head reads as one line of words: the markup between its parts adds no space and loses none
		const bare = bareOf(render(ChangesCase, { props: { source: s, client } }).body);
		expect(bare).toContain('Thu 26 Nov to Wed 2 Dec · 3 by you · 1 by Mashu');
		// before the rows are read, the card's own shape with the chat's reading line in its foot, and no rows or links
		// (MA-390 1c, t5: never a blank)
		const pending = render(ChangesCase, { props: { source: s, client: new QueryClient() } }).body;
		const waiting = text(pending);
		expect(waiting).toContain('Reading the audit log…');
		expect(waiting).toContain('What changed · last 7 days');
		expect(waiting).not.toContain('Open Audit');
		expect(pending).toContain('aria-busy="true"');
		expect(pending.match(/class="mp-skel wk-sk/g)?.length).toBeGreaterThanOrEqual(8);
	});
});
