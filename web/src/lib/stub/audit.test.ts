import { describe, expect, it } from 'vitest';
import {
	NotYours,
	activityQuery,
	auditKeys,
	changesQuery,
	fileQuery,
	filesQuery,
	rowQuery,
	runQuery,
	type AuditFilters,
	type Money,
	type RowItem
} from '#lib/api/audit.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { ledgerMisses, ledgerOf } from './audit-ledger.ts';
import { StubAuditSource, addDays, auditScenarioOf, counted, rangeLabel, sizeLabel, sumMoney } from './audit.ts';
import { dayLabel } from './dates.ts';
import { SCENES } from './figures-v5.ts';
import { HouseholdClock } from './clock.ts';
import { StubHousehold, v5Figures } from './household.ts';
import { V5, adminOf, assetOf, debtOf, figuresWith, nonAdmins } from './oracle.ts';

const WEEK: AuditFilters = { who: null, record: null, range: { kind: 'week' } };
const ALL: AuditFilters = { who: null, record: null, range: { kind: 'all' } };

/** The household's admin, who made most rows, and its first member who is not one, who set the quiet hours. */
const ADMIN = adminOf();
const [MEMBER, THIRD] = nonAdmins();
if (!MEMBER || !THIRD) throw new Error('household-v5 has two members who are not the admin');
const LEDGER = ledgerOf(v5Figures(V5), SCENES);
/** Every record household-v5 counts (its stale ones left out), and the Monzo savings the first record adds. */
const RECORD_COUNT = [...V5.assets, ...V5.debts].filter((r) => r.stale !== true).length + 1;
/** The scenes' day, and the days before it: words stay literals, the figures come from the oracle. */
const TODAY = SCENES.clock.today;
const YESTERDAY = addDays(TODAY, -1);

const admin = (moment: 'now' | 'later' | 'evening' | 'chain' | 'ended' = 'now') =>
	new StubAuditSource({ me: ADMIN.id, scenario: { moment, loading: false, failOnce: null } });
const member = () => new StubAuditSource({ me: MEMBER.id });

function ids(days: readonly { items: readonly { id: number | string }[] }[]): (number | string)[] {
	return days.flatMap((d) => d.items.map((i) => i.id));
}

function text(words: readonly (string | Money)[]): string {
	return words.map((w) => (typeof w === 'string' ? w : `[${w.currency} ${w.amount}]`)).join('');
}

async function rowItem(id: number): Promise<RowItem> {
	const list = await admin().changes('household', ALL);
	const row = list.days.flatMap((d) => d.items).find((r) => r.id === id);
	if (!row) throw new Error(`no row #${String(id)}`);
	return row;
}

/** A before or an after as a number when it is money, as it is otherwise. */
const amt = (v: unknown) => (typeof v === 'object' && v !== null && 'amount' in v ? Number(v.amount) : v);

describe('MA-184 AC1: Audit lists every change, newest first, filtered by who made it, the record and the date', () => {
	it('opens on the last 7 days: the ledger’s seven rows in three days', async () => {
		const list = await admin().changes('household', WEEK);
		expect(ids(list.days)).toEqual([1846, 1845, 1844, 1843, 1842, 1841, 1840]);
		expect(list.days.map((d) => [d.label, d.count])).toEqual([
			['Today · Wed 2 Dec', '3 rows'],
			['Yesterday · Tue 1 Dec', '3 rows'],
			['Mon 30 Nov', '1 row']
		]);
		expect(list.count).toBe('7 rows · newest first');
		expect(list.short).toBe('Last 7 days · 7 rows');
		expect(list.first).toBe(1846);
		expect(list.sub).toBe('Every change to the records, newest first · Wed 2 Dec, 10:05 · Illustrative');
	});

	it('counts who made each row: 6 + 1 = 7, and what each record the admin changed: 1 + 1 + 1 + 3 = 6', async () => {
		const list = await admin().changes('household', WEEK);
		expect(list.menus.who.map((w) => [w.label, w.count])).toEqual([
			['Everyone', 7],
			[ADMIN.name, 6],
			[MEMBER.name, 1],
			[THIRD.name, 0],
			['MyPaisa', 0]
		]);
		expect(list.menus.whoHeading).toBe('Who made the change · rows in the last 7 days');
		const byAdmin = await admin().changes('household', { ...WEEK, who: ADMIN.id });
		expect(byAdmin.count).toBe(`6 rows by ${ADMIN.name} · newest first`);
		expect(byAdmin.menus.recordsHeading).toBe(`Changed by ${ADMIN.name} in the last 7 days`);
		expect(byAdmin.menus.records.map((r) => [r.id, r.count])).toEqual([
			['home', 1],
			['monzo_savings', 1],
			['ppfas', 1],
			['file:cas', 3]
		]);
		expect(byAdmin.menus.records.map((r) => r.label)).toEqual([
			assetOf('home').name,
			SCENES.first_record.record.name,
			assetOf('ppfas').name,
			'CAS-Oct-2026.pdf'
		]);
		expect(byAdmin.menus.records.reduce((t, r) => t + (r.count ?? 0), 0)).toBe(6);
		expect(list.menus.everythingLabel).toBe(`All ${String(RECORD_COUNT)} records and 5 files`);
	});

	it('filters by record, and by today, this month, all time or two dates', async () => {
		const s = admin();
		const cas = await s.changes('household', { ...WEEK, record: 'file:cas' });
		expect(ids(cas.days)).toEqual([1846, 1843, 1841]);
		expect(cas.count).toBe('3 rows for CAS-Oct-2026.pdf · newest first');
		expect(ids((await s.changes('household', { ...WEEK, range: { kind: 'today' } })).days)).toEqual([1846, 1845, 1844]);
		const month = await s.changes('household', { ...WEEK, range: { kind: 'month' } });
		expect(ids(month.days)).toEqual([1846, 1845, 1844, 1843, 1842, 1841]);
		expect(month.count).toBe('6 rows this month · newest first');
		expect(ids((await s.changes('household', ALL)).days).at(-1)).toBe(1401);
		const dates = await s.changes('household', {
			...WEEK,
			range: { kind: 'dates', from: YESTERDAY, to: addDays(TODAY, -2) }
		});
		expect(ids(dates.days)).toEqual([1843, 1842, 1841, 1840]);
		expect(dates.count).toBe('4 rows from Mon 30 Nov to Tue 1 Dec · newest first');
		expect(dates.short).toBe('Mon 30 Nov to Tue 1 Dec · 4 rows');
	});

	it('says plainly when the filters match nothing, with a pointer to the last row and the two ways on', async () => {
		const none = await admin().changes('household', { who: MEMBER.id, record: null, range: { kind: 'today' } });
		expect(none.total).toBe(0);
		expect(none.count).toBe(`0 rows by ${MEMBER.name} today`);
		expect(none.nothing).toEqual({
			kind: 'filtered',
			title: `No rows by ${MEMBER.name} today`,
			text: `${MEMBER.name}’s last row is #1840, on Mon 30 Nov: quiet hours set. Nothing is hidden; these two filters match no row.`,
			widen: { label: 'Show the last 7 days', range: { kind: 'week' } },
			clear: true,
			chat: false
		});
		const one = await admin().changes('household', { ...WEEK, record: 'pune' });
		expect(one.nothing?.text).toBe('Nothing is hidden; this filter matches no row.');
		expect(one.nothing?.widen).toEqual({ label: 'Show all time', range: { kind: 'all' } });
		const all = await admin().changes('household', { ...ALL, record: 'pune' });
		expect(all.nothing?.widen).toBeUndefined();
	});

	it('shows a household with no rows yet how the first one comes, with the chat for an admin only', async () => {
		const empty = new StubAuditSource({ me: ADMIN.id, empty: true });
		const list = await empty.changes('household', WEEK);
		expect(list.count).toBe('No rows yet');
		expect(list.nothing).toMatchObject({ kind: 'none-yet', title: 'No changes yet', chat: true });
		const files = await empty.files('household', ALL);
		expect(files.nothing).toMatchObject({ kind: 'none-yet', title: 'No files yet' });
		const theirs = await new StubAuditSource({ me: MEMBER.id, empty: true }).changes('household', WEEK);
		expect(theirs.nothing?.chat).toBe(false);
	});

	it('counts the header’s view: a member’s view holds only the rows for their records, joint ones included', async () => {
		const list = await admin().changes(MEMBER.id, WEEK);
		expect(ids(list.days)).toEqual([1846, 1845, 1843, 1842, 1841, 1840]);
	});
});

describe('MA-184 AC2: before and after, who, when and through what', () => {
	it('gives each list row its one before and after, in the currency it was recorded in', async () => {
		expect((await rowItem(1845)).change).toEqual({
			before: { amount: String(SCENES.correction.from), currency: 'GBP' },
			after: { amount: String(SCENES.correction.to), currency: 'GBP' }
		});
		expect((await rowItem(1842)).change).toEqual({
			label: 'Invested:',
			before: 'Not recorded',
			after: { amount: String(assetOf('ppfas').invested), currency: 'INR' }
		});
		expect(await rowItem(1846)).toMatchObject({ opening: true, line: 'From Audit', who: ADMIN.name, how: 'opened' });
		expect(await rowItem(1838)).toMatchObject({ who: 'MyPaisa', how: 'schedule' });
	});

	it('tells a row’s whole story: its fields, who, when, through, the chain, the run and the file', async () => {
		const d = await admin().row(1842);
		expect(d.heading).toBe('46 SIP instalments added');
		expect(d.fields).toHaveLength(2);
		expect(text(d.note ?? [])).toBe(
			'[INR 10000] on the 10th of each month, Tue 10 Jan 2023 to Sat 10 Oct 2026. 46 × [INR 10000] = [INR 460000].'
		);
		expect(d.facts.map((f) => [f.label, f.value])).toEqual([
			['Who', `${ADMIN.name} · owner`],
			['When', 'Tue 1 Dec 2026, 19:20'],
			['Through', 'A statement sent in the chat, then Confirm'],
			['Chain', 'Follows #1841 · intact at the last check, Sun 29 Nov']
		]);
		expect(d.run).toMatchObject({ id: 'r-1227', tools: 'extract_document → draft_record → propose_change' });
		expect(d.file).toEqual({
			id: 'cas',
			name: 'CAS-Oct-2026.pdf',
			tile: 'PDF',
			picture: false,
			facts: 'PDF · 4 pages · 212 KB',
			sent: `Sent by ${ADMIN.name} in the chat · Tue 1 Dec, 19:18`
		});
		const c = await admin().row(1845);
		expect(c.facts.find((f) => f.label === 'Recorded as')).toEqual({
			label: 'Recorded as',
			value: 'via: inline_edit',
			code: true
		});
		expect(c.noFile).toBe('No file is behind this change: the figure was typed.');
	});

	it('draws a change of many fields on one table: six fields on row #1402, its run past the 90 days', async () => {
		const d = await admin().row(1402);
		expect(d.fields.map((f) => f.field)).toEqual([
			'Principal',
			'Rate',
			'Compounding',
			'Opened',
			'Matures',
			'At maturity'
		]);
		expect(d.run).toMatchObject({
			title: 'The run is no longer kept',
			gone: 'A run’s record is kept for 90 days, and this row is 267 days old. The row, its figures and its file are kept for good.'
		});
	});

	it('keeps a deleted record’s rows and file, each marked; the deletion is a row of its own', async () => {
		const s = admin('later');
		const list = await s.changes('household', { ...ALL, record: 'infosys' });
		expect(list.days.flatMap((d) => d.items).map((r) => [r.id, r.deleted])).toEqual([
			[1848, true],
			[1836, true]
		]);
		expect(list.count).toBe('2 rows for Infosys · newest first');
		expect((await s.row(1836)).deleted).toMatch(/^This record was deleted on Wed 2 Dec, row #1848/);
		expect((await s.row(1848)).heading).toBe('Record deleted');
	});

	it('says where the chain fails its weekly check, above the list and on the row it stops at', async () => {
		const s = admin('chain');
		const list = await s.changes('household', ALL);
		expect(list.alert).toMatchObject({ row: 1843, title: 'The audit chain did not pass its weekly check' });
		expect(list.alert?.text.startsWith('Sun 6 Dec, 03:00: row #1843')).toBe(true);
		expect(list.alert?.text.endsWith(`${ADMIN.name} has been told in the chat and by email.`)).toBe(true);
		expect((await s.row(1843)).facts.at(-1)).toEqual({
			label: 'Chain',
			value: 'Does not follow #1842 · failed the check of Sun 6 Dec',
			bad: true
		});
		expect((await s.row(1842)).facts.at(-1)?.value).toBe('Follows #1841 · intact at the check of Sun 6 Dec');
		expect((await s.row(1845)).facts.at(-1)?.value).toBe('Follows #1844 · after the break at #1843');
		expect((await admin().changes('household', WEEK)).alert).toBeUndefined();
	});

	it('refuses a row that is not there', async () => {
		await expect(admin().row(1)).rejects.toThrow('not_found');
	});
});

describe('MA-184 AC3: the run that made a change', () => {
	it('draws run r-1235 whole: seven steps, three calls of $0.012 + $0.005 + $0.009 = $0.026, what it proposed and changed', async () => {
		const r = await admin().run('r-1235');
		expect(r.steps?.items).toHaveLength(7);
		expect(sumMoney(r.calls?.items.map((c) => c.cost) ?? [], 3)).toBe('0.026');
		expect(r.calls?.total.amount).toBe('0.026');
		expect(r.changed.rows.map((c) => c.row)).toEqual([1844]);
		expect(r.steps?.items[2]?.text).toBe(`“Whose is it?” with ${ADMIN.name}, ${MEMBER.name}, ${THIRD.name} and Joint.`);
	});

	it('draws the long run, the statement import: $0.011 + $0.023 + $0.013 = $0.047, and 46 lines of ₹10,000 = ₹4,60,000', async () => {
		const r = await admin().run('r-1227');
		expect(sumMoney(r.calls?.items.map((c) => c.cost) ?? [], 3)).toBe('0.047');
		expect(r.lines?.items).toHaveLength(46);
		expect(r.lines?.items[45]?.label).toBe('10 Oct 2026 · SIP instalment');
		expect(sumMoney(r.lines?.items.map((l) => l.value) ?? [], 2)).toBe(`${String(assetOf('ppfas').invested)}.00`);
		expect(r.lines?.total.amount).toBe(String(assetOf('ppfas').invested));
		expect(r.steps?.items).toHaveLength(6);
	});

	it('works out any other run from its line: a job, a run of the past from its rows, and refuses one never made', async () => {
		const s = admin();
		const job = await s.run('r-1230');
		expect(job.heading).toBe('Nightly views, 01:00');
		expect(job.changed.none).toMatch(/^No audit row: a job/);
		const past = await s.run('r-1198');
		expect(past.heading).toBe('Check-ins, 09:14');
		expect(past.changed.rows.map((c) => c.row)).toEqual([1839]);
		const link = await s.run('r-1240');
		expect(link.changed.none).toBe('No audit row: nothing in the records changed.');
		const due = await s.run('due-2100');
		expect(due.about).toBe('Wed 2 Dec · scheduled');
		await expect(s.run('r-9')).rejects.toThrow('not_found');
	});

	it('draws a run that failed and was tried again, in the evening', async () => {
		const s = admin('evening');
		const r = await s.run('r-1251');
		expect(r.out).toBe('Failed');
		expect(r.next?.link).toEqual({ label: 'Open the second try', run: 'r-1253' });
		const second = await s.run('r-1253');
		expect(second.out).toBe('Done');
	});
});

describe('MA-184 AC4: a file opens through a five-minute link, and each opening is a row', () => {
	it('gives the board’s own opening first, then a new row for each opening after it', async () => {
		const s = admin();
		const url = '/audit/files/CAS-Oct-2026.pdf';
		expect(await s.open('cas')).toEqual({ row: 1846, at: '10:02', until: '10:07', msLeft: 300_000, url });
		expect(await s.open('cas')).toEqual({ row: 1847, at: '10:05', until: '10:10', msLeft: 300_000, url });
		const list = await s.changes('household', WEEK);
		expect(list.first).toBe(1847);
		expect(list.count).toBe('8 rows · newest first');
		expect((await s.row(1847)).heading).toBe('File opened');
		expect((await s.file('cas')).openingsTitle).toBe('Opened 3 times');
	});

	it('shows a link that has ended, and Open again makes a new one', async () => {
		const s = admin('ended');
		expect((await s.open('cas')).msLeft).toBe(0);
		expect(await s.open('cas')).toMatchObject({ row: 1847, at: '10:09', until: '10:14', msLeft: 300_000 });
	});

	it('opens the spreadsheet as row #1847 at 10:06, a few minutes on; it fed nothing and is kept all the same', async () => {
		const s = admin('later');
		const f = await s.file('xlsx');
		expect(f.pages).toEqual([]);
		expect(f.fed).toEqual({ title: 'What it fed', text: 'Nothing: its card was cancelled' });
		expect(f.kept?.text).toBe('Row #1837 · Sun 18 Oct, 16:40 · kept before anything read it, as every file is.');
		expect(await s.open('xlsx')).toEqual({
			row: 1847,
			at: '10:06',
			until: '10:11',
			msLeft: 300_000,
			url: '/audit/files/Zerodha-holdings-statement-as-on-18-Oct-2026.xlsx'
		});
		expect(await s.open('xlsx')).toMatchObject({ row: 1849, at: '10:15', until: '10:20' });
	});

	it('reads back what was read from the statement, and the change it fed', async () => {
		const f = await admin().file('cas');
		expect(f.pages).toHaveLength(4);
		expect(f.read.lines).toHaveLength(5);
		expect(f.read.more?.label).toBe('and 41 more, to 10 Oct 2026');
		expect(f.read.total).toEqual({
			label: '46 instalments',
			value: { amount: String(assetOf('ppfas').invested), currency: 'INR' }
		});
		expect(f.fedLine).toBe(
			`Row #1842 · Tue 1 Dec, 19:20 · Parag Parikh Flexi Cap, ${MEMBER.name}’s · confirmed by ${ADMIN.name}`
		);
		expect(f.openings.map((o) => o.row)).toEqual([1846, 1843]);
		expect(f.openingsTitle).toBe('Opened twice');
		expect(f.viewerFacts).toBe(`PDF · 4 pages · 212 KB · sent by ${ADMIN.name}, Tue 1 Dec 19:18`);
	});

	it('refuses a file that is not there', async () => {
		await expect(admin().file('nope')).rejects.toThrow('not_found');
		await expect(admin().open('xlsx')).rejects.toThrow('not_found');
	});
});

describe('MA-184 AC5: Files lists every file sent, with the change it fed', () => {
	it('holds 5 files and 2.7 MB: 212 KB + 384 KB + 148 KB + 176 KB + 1.8 MB', async () => {
		const list = await admin().files('household', ALL);
		expect(ids(list.days)).toEqual(['cas', 'infy', 'vanguard', 'aviva', 'fd']);
		expect(list.count).toBe('5 files · 2.7 MB kept · newest first');
		expect(list.short).toBe('All time · 5 files · 2.7 MB');
		expect(list.days.map((d) => [d.label, d.count])).toEqual([
			['Yesterday · Tue 1 Dec', '1 file'],
			['Sat 17 Oct', '1 file'],
			['Thu 1 Oct', '2 files'],
			['Tue 10 Mar', '1 file']
		]);
		const cas = list.days[0]?.items[0];
		expect(cas).toMatchObject({
			line: `PDF · 4 pages · 212 KB · sent by ${ADMIN.name}, 19:18`,
			fed: 'Fed: 46 SIP instalments added to Parag Parikh Flexi Cap',
			opened: 'Opened twice'
		});
	});

	it('holds 6 files and 2.8 MB with the spreadsheet, a few minutes on', async () => {
		const list = await admin('later').files('household', ALL);
		expect(list.count).toBe('6 files · 2.8 MB kept · newest first');
		expect(list.days.flatMap((d) => d.items).find((f) => f.id === 'xlsx')).toMatchObject({
			fed: 'Fed nothing: its card was cancelled',
			opened: 'Opened once'
		});
	});

	it('filters files by who sent them, by the record they fed, and by date', async () => {
		const s = admin();
		const fund = await s.files('household', { ...ALL, record: 'ppfas' });
		expect(ids(fund.days)).toEqual(['cas']);
		expect(fund.count).toBe(`1 file for ${assetOf('ppfas').name} · 212 KB kept · newest first`);
		const none = await s.files('household', { ...ALL, who: MEMBER.id });
		expect(none.nothing?.title).toBe(`No files sent by ${MEMBER.name}`);
		expect(none.menus.who.map((w) => w.label)).toEqual(['Everyone', ADMIN.name, MEMBER.name, THIRD.name]);
		expect(none.menus.whoHeading).toBe('Who sent the file · files ever');
		const week = await s.files('household', WEEK);
		expect(ids(week.days)).toEqual(['cas']);
	});
});

describe('MA-184 AC6: a member reads their own records and the household’s, and nothing else', () => {
	it('shows the member 6 of the 7 rows: the admin made 5 and they made 1', async () => {
		const list = await member().changes('household', WEEK);
		expect(ids(list.days)).toEqual([1846, 1845, 1843, 1842, 1841, 1840]);
		expect(list.menus.who.map((w) => w.count)).toEqual([6, 5, 1, 0, 0]);
		expect(list.sub).toBe('Every change to your records and the household’s · Wed 2 Dec, 10:05 · Illustrative');
	});

	it('lists their two files, 212 KB + 176 KB = 388 KB, and refuses the others without naming them', async () => {
		const s = member();
		const list = await s.files('household', ALL);
		expect(ids(list.days)).toEqual(['cas', 'vanguard']);
		expect(list.count).toBe('2 files · 388 KB kept · newest first');
		await expect(s.file('aviva')).rejects.toBeInstanceOf(NotYours);
		await expect(s.open('aviva')).rejects.toBeInstanceOf(NotYours);
		await expect(s.row(1844)).rejects.toBeInstanceOf(NotYours);
		expect((await s.row(1842)).file?.id).toBe('cas');
	});

	it('shows them the admin’s runs with their cost and tools, never the admin’s words', async () => {
		const s = member();
		const day = await s.activity(false);
		const theirs = day.runs.find((r) => r.id === 'r-1235');
		expect(theirs?.sub).toEqual(['Their words stay theirs; the cost and the tools show']);
		const run = await s.run('r-1235');
		expect(run.steps).toBeUndefined();
		expect(run.changed.none).toBe('Its rows are for another member’s own records, so they are not listed here.');
		await expect(s.run('r-1197')).rejects.toBeInstanceOf(NotYours);
		expect((await s.activity(true)).runs.map((r) => r.id)).toEqual(['r-1232']);
	});
});

describe('MA-184 AC7: Activity shows each run, what set it off, its tools, what it changed and what it cost', () => {
	it('lists the day’s 11 runs, 10 done and 1 due, $0.02 + $0.03 + $0.02 = $0.07 so far', async () => {
		const day = await admin().activity(false);
		expect(day.runs).toHaveLength(11);
		expect(text(day.listHead)).toBe('10 done · 1 due · [USD 0.07] so far');
		expect(day.count).toBe('11 runs, as the day went · costs from the API’s own token counts');
		expect(day.jobsNote).toBe('no alarms in the last 7 days');
		expect(day.prices).toHaveLength(6);
		expect(day.pricesNote[1]).toBe(
			`The other ${String(RECORD_COUNT - 6)} records are not priced by these runs: they are valued by hand, by their contract or from a statement.`
		);
		expect(day.sub).toBe('What MyPaisa did today, Wed 2 Dec, to 10:05 · UK time · Illustrative');
	});

	it('lists the admin’s own four runs under Mine', async () => {
		const mine = await admin().activity(true);
		expect(mine.runs.map((r) => r.id)).toEqual(['r-1235', 'r-1237', 'r-1238', 'r-1240']);
		expect(mine.count).toMatch(/^4 runs of yours/);
	});

	it('shows the evening’s failed run, its alarm and its second try in place of the Due run', async () => {
		const day = await admin('evening').activity(false);
		expect(day.runs.map((r) => r.id).slice(-3)).toEqual(['r-1251', 'r-1252', 'r-1253']);
		expect(text(day.listHead)).toBe('11 done · 1 failed · [USD 0.07] so far');
		expect(day.alarms).toHaveLength(1);
		expect(day.jobsNote).toBe('1 alarm in the last 7 days');
	});

	it('has no empty day: an empty household still has its nightly views', async () => {
		const day = await new StubAuditSource({ me: ADMIN.id, empty: true }).activity(false);
		expect(day.runs.map((r) => r.id)).toEqual(['r-1230', 'due-2100']);
		expect(day.prices).toEqual([]);
	});
});

describe('MA-184 AC8: loading, a page that could not be read, and the moments the address opens on', () => {
	it('reads the scenario from the address', () => {
		expect(auditScenarioOf('?audit=later')).toEqual({ moment: 'later', loading: false, failOnce: null });
		expect(auditScenarioOf('?audit=loading')).toEqual({ moment: 'now', loading: true, failOnce: null });
		expect(auditScenarioOf('?audit=error').failOnce).toBe('list');
		expect(auditScenarioOf('?audit=row-error').failOnce).toBe('row');
		expect(auditScenarioOf('')).toEqual({ moment: 'now', loading: false, failOnce: null });
	});

	it('fails the first read of the list, and Try again reads it', async () => {
		const s = new StubAuditSource({ me: ADMIN.id, scenario: auditScenarioOf('?audit=error') });
		await expect(s.changes('household', WEEK)).rejects.toThrow('could not be read');
		expect((await s.changes('household', WEEK)).total).toBe(7);
	});

	it('fails the first read of one row’s story, and Try again reads it', async () => {
		const s = new StubAuditSource({ me: ADMIN.id, scenario: auditScenarioOf('?audit=row-error') });
		expect((await s.changes('household', WEEK)).total).toBe(7);
		await expect(s.row(1842)).rejects.toThrow('could not be read');
		expect((await s.row(1842)).id).toBe(1842);
	});

	it('never finishes reading while loading', async () => {
		const s = new StubAuditSource({ me: ADMIN.id, scenario: auditScenarioOf('?audit=loading') });
		const tick = new Promise((resolve) =>
			setTimeout(() => {
				resolve('waiting');
			}, 20)
		);
		expect(await Promise.race([s.changes('household', WEEK), s.open('cas'), tick])).toBe('waiting');
	});

	it('defines one query per read, none tried again behind the member’s back', () => {
		const s = admin();
		const queries = [
			changesQuery(s, 'household', WEEK),
			rowQuery(s, 1),
			filesQuery(s, 'household', WEEK),
			fileQuery(s, 'cas'),
			activityQuery(s, false),
			runQuery(s, 'r-1')
		];
		for (const q of queries) {
			expect(q.queryKey[0]).toBe(auditKeys.all[0]);
			expect(q.retry).toBe(false);
		}
		return Promise.all([queries[0]?.queryFn(), queries[2]?.queryFn(), queries[3]?.queryFn(), queries[4]?.queryFn()]);
	});
});

describe('MA-380 AC2: the ledger is household-v5’s, on the scenes’ day', () => {
	it('MA-380 AC2: dates the day’s first record and correction at the scenes’ own times, and signs in as the set’s admin', async () => {
		const today = await admin().changes('household', { ...WEEK, range: { kind: 'today' } });
		const at = (id: number) => LEDGER.rows.find((r) => r.id === id)?.at;
		expect(at(1844)).toBe(SCENES.first_record.registered);
		expect(at(1845)).toBe(SCENES.correction.at);
		expect(today.days[0]?.label).toBe(`Today · ${SCENES.clock.today_label}`);
		expect(today.days[0]?.items.map((r) => r.time)).toEqual([
			'10:02',
			SCENES.correction.at.slice(11, 16),
			SCENES.first_record.registered.slice(11, 16)
		]);
		// Nobody named, or someone not in the household: the set's admin, who sees every row.
		expect((await new StubAuditSource().changes('household', WEEK)).sub).toMatch(/^Every change to the records/);
		expect((await new StubAuditSource({ me: 'nobody' }).changes('household', WEEK)).total).toBe(7);
	});

	it('MA-380 AC2: names the household’s members in the menus, the admin first, then MyPaisa', async () => {
		const list = await admin().changes('household', WEEK);
		expect(list.menus.who.slice(1).map((w) => [w.id, w.label])).toEqual([
			[ADMIN.id, ADMIN.name],
			[MEMBER.id, MEMBER.name],
			[THIRD.id, THIRD.name],
			['mypaisa', 'MyPaisa']
		]);
	});

	it('MA-380 AC2: reads every figure from its host record by id', () => {
		const row = (id: number) => {
			const r = LEDGER.rows.find((x) => x.id === id);
			if (!r) throw new Error(`no row #${String(id)}`);
			return r;
		};
		const card = debtOf('card');
		expect([amt(row(1839).change?.before), amt(row(1839).change?.after)]).toEqual([
			card.statement?.balance,
			card.balance
		]);
		expect(row(1839).at.slice(0, 10)).toBe(card.statement?.due);
		const car = debtOf('car');
		expect(amt(row(1838).change?.after)).toBe(car.balance);
		expect(row(1838).fields?.[1]?.after).toBe(`${String(car.payments_made)} of ${String(car.term_months)}`);
		// The balance before the payment, worked back: a month's interest on it, less the payment, leaves the record's.
		const before = Number(amt(row(1838).change?.before));
		expect(before * (1 + (car.rate ?? 0) / 12) - (car.payment ?? 0)).toBeCloseTo(car.balance, 1);
		expect(Number(row(1838).at.slice(8, 10))).toBe(car.payment_day);
		expect(amt(row(1844).change?.after)).toBe(SCENES.first_record.record.value);
		expect(amt(row(1813).change?.after)).toBe(assetOf('sipp_asha').value);
		expect(amt(row(1811).change?.after)).toBe(assetOf('pension_arun').value);
		expect(row(1811).at.slice(0, 10)).toBe(addDays(assetOf('pension_arun').valued ?? '', 1));
		const fd = assetOf('sbi_fd');
		expect(amt(row(1402).change?.after)).toBe(fd.principal);
		expect(row(1402).note?.map(amt)).toContain(fd.at_maturity);
		expect(row(1402).at.slice(0, 10)).toBe(fd.opened);
		expect(row(1836).change?.after).toBe(String(assetOf('infosys').units));
		expect(LEDGER.runDetails['r-1238']?.steps?.items[0]?.text).toBe(
			`${ADMIN.name} typed ${formatMoney(String(SCENES.correction.to), 'GBP', { whole: true })} over ${formatMoney(String(SCENES.correction.from), 'GBP', { whole: true })} on Assets and pressed Save.`
		);
		expect(LEDGER.prices.map((p) => p.when)).toContain(`Close of ${dayLabel(SCENES.clock.prices_as_of)}`);
	});

	it('MA-380 AC2: needs every host record and both kinds of member, and names what a set lacks', async () => {
		expect(ledgerMisses(v5Figures(V5), SCENES)).toEqual([]);
		const planted = figuresWith((set) => {
			set.assets = set.assets.filter((a) => a.id !== 'infosys');
		});
		expect(ledgerMisses(planted, SCENES)).toEqual(['infosys']);
		// A read of a set the ledger cannot be built from fails, naming the record; it does not break the page.
		const s = new StubAuditSource({ me: ADMIN.id, household: new StubHousehold({ figures: planted }) });
		await expect(s.changes('household', WEEK)).rejects.toThrow(/infosys/);
		expect(ledgerMisses({ ...v5Figures(V5), members: V5.members.filter((m) => m.admin) }, SCENES)).toEqual([
			'a member who is not the admin'
		]);
	});
});

describe('the ledger holds the sums the boards state', () => {
	it('keeps the five files at 2,720 KB, and the six at 2,784 KB', () => {
		const five = LEDGER.files.filter((f) => f.from === undefined);
		expect(five.reduce((t, f) => t + f.kb, 0)).toBe(2720);
		expect(LEDGER.files.reduce((t, f) => t + f.kb, 0)).toBe(2784);
	});

	it('numbers every row once, in the order they were written, and gives every drawn run a detail', () => {
		expect(new Set(LEDGER.rows.map((r) => r.id)).size).toBe(LEDGER.rows.length);
		const byId = [...LEDGER.rows].sort((a, b) => a.id - b.id).map((r) => r.at);
		expect(byId).toEqual([...byId].sort());
		expect(new Set(LEDGER.runsToday.map((r) => r.id)).size).toBe(LEDGER.runsToday.length);
		for (const id of Object.keys(LEDGER.runDetails)) expect(LEDGER.runDetails[id]?.id).toBe(id);
	});

	it('works its small sums with no float', () => {
		expect(sizeLabel(388)).toBe('388 KB');
		expect(sizeLabel(2720)).toBe('2.7 MB');
		expect(sizeLabel(2784)).toBe('2.8 MB');
		expect(counted(1, 'row')).toBe('1 row');
		expect(counted(2, 'file')).toBe('2 files');
		expect(addDays('2026-12-02', -6)).toBe('2026-11-26');
		expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
		expect(rangeLabel({ kind: 'dates', from: '2026-11-26', to: '2026-11-26' }, '2026-12-02')).toBe('Thu 26 Nov');
		expect(rangeLabel({ kind: 'today' }, '2026-12-02')).toBe('Today');
		expect(
			sumMoney(
				[
					{ amount: '0.1', currency: 'USD' },
					{ amount: '0.25', currency: 'USD' }
				],
				2
			)
		).toBe('0.35');
	});
});

describe('MA-35 AC5: the household’s pause and its resume keep their audit rows', () => {
	it('MA-35 AC5: each is a row, newest first, the household’s, that every member sees, with its story', async () => {
		const s = admin();
		const before = (await s.changes('household', WEEK)).first ?? 0;
		s.paused('paused', ADMIN.id, `${TODAY}T21:10`);
		s.paused('resumed', ADMIN.id, `${TODAY}T21:40`);
		const list = await s.changes('household', { ...WEEK, range: { kind: 'today' } });
		const [resumed, paused] = list.days[0]?.items ?? [];
		expect(paused).toMatchObject({
			id: before + 1,
			time: '21:10',
			title: 'MyPaisa paused for the household',
			how: 'chat',
			who: ADMIN.name,
			change: { label: 'Scheduled runs', before: 'On', after: 'Paused' }
		});
		expect(resumed).toMatchObject({ id: before + 2, time: '21:40', title: 'MyPaisa resumed for the household' });
		const story = await s.row(before + 2);
		expect(story.heading).toBe('Resumed');
		expect(story.facts.find((f) => f.label === 'Through')?.value).toBe(
			'“resume” in the chat, at once, with no Confirm'
		);
		expect(list.menus.records.some((r) => r.label === 'The household’s pause')).toBe(true);
		// a member who is not an admin sees the household's switch too
		const m = new StubAuditSource({ me: MEMBER.id });
		m.paused('paused', ADMIN.id, `${TODAY}T21:10`);
		expect(ids((await m.changes('household', WEEK)).days)[0]).toBeGreaterThan(before);
		// a household that starts empty still keeps them
		const empty = new StubAuditSource({ me: ADMIN.id, empty: true });
		empty.paused('paused', ADMIN.id, `${TODAY}T21:10`);
		expect((await empty.changes('household', WEEK)).total).toBe(1);
	});
});

describe('MA-35 AC5: a pause and a file opened share one count of rows and runs (review round 2)', () => {
	/** Every row id on the household's list, every run each row names, and the rows' stories by id. */
	async function listed(s: StubAuditSource) {
		const list = await s.changes('household', ALL);
		return ids(list.days) as number[];
	}

	it('MA-35 AC5: pause, then open a file, in either order: the ids differ and the pause’s story is the pause’s (R2-f1)', async () => {
		for (const order of ['pause first', 'open first'] as const) {
			const s = admin('later');
			let pauseId = 0;
			let openedRow = 0;
			const pause = async () => {
				const before = (await s.changes('household', ALL)).first ?? 0;
				s.paused('paused', ADMIN.id, `${TODAY}T10:20`);
				pauseId = (await s.changes('household', ALL)).first ?? 0;
				expect(pauseId).toBeGreaterThan(before);
			};
			const open = async () => {
				// the board's own 10:06 opening is given out first; the next is a new row
				await s.open('xlsx');
				openedRow = (await s.open('xlsx')).row;
			};
			if (order === 'pause first') {
				await pause();
				await open();
			} else {
				await open();
				await pause();
			}
			expect(openedRow).not.toBe(pauseId);
			expect((await s.row(pauseId)).heading).toBe('Paused');
			expect((await s.row(openedRow)).heading).toBe('File opened');
			const all = await listed(s);
			expect(new Set(all).size).toBe(all.length);
			// one count of runs too: the pause's run and the opening's run are not the same run
			expect(await runOf(s, pauseId)).not.toBe(await runOf(s, openedRow));
		}
	});

	it('MA-35 AC5: after a mix of pauses, resumes and openings, every row id and every run on the list is unique (R2-f1)', async () => {
		const s = admin('now');
		const first = (await s.changes('household', ALL)).first ?? 0;
		s.paused('paused', ADMIN.id, `${TODAY}T10:06`);
		await s.open('cas');
		await s.open('cas');
		s.paused('resumed', ADMIN.id, `${TODAY}T10:07`);
		await s.open('cas');
		s.paused('paused', ADMIN.id, `${TODAY}T10:08`);
		s.paused('resumed', ADMIN.id, `${TODAY}T10:09`);
		await s.open('cas');
		const all = await listed(s);
		expect(new Set(all).size).toBe(all.length);
		// the rows written here (the ledger’s own may share a run; the first CAS opening is the board’s): seven, each with a run of its own, none the ledger's
		const written = all.filter((id) => id > first);
		expect(written).toHaveLength(7);
		const runs = await Promise.all(written.map((id) => runOf(s, id)));
		expect(new Set(runs).size).toBe(7);
		expect(runs.some((r) => r in LEDGER.runDetails || LEDGER.runsToday.some((t) => t.id === r))).toBe(false);
		// each row's story is its own
		for (const id of all) expect((await s.row(id)).id).toBe(id);
	});

	it('MA-35 AC5: a resume after the household’s midnight is in Audit’s Today and the last 7 days (R2-f2)', async () => {
		// the household's clock made at 23:50 London on the figure set's day; it is now 00:10 the next morning there
		const made = new Date(Date.UTC(2026, 11, 2, 23, 50));
		const later = new Date(Date.UTC(2026, 11, 3, 0, 10));
		const days = new HouseholdClock(TODAY, made);
		let now = made;
		const s = new StubAuditSource({ me: ADMIN.id, days, now: () => now });
		s.paused('paused', ADMIN.id, `${days.wall(made).date}T${days.wall(made).time}`);
		now = later;
		const w = days.wall(later);
		expect(w.date).toBe(addDays(TODAY, 1));
		s.paused('resumed', ADMIN.id, `${w.date}T${w.time}`);
		const today = await s.changes('household', { ...WEEK, range: { kind: 'today' } });
		expect(today.days[0]?.items[0]).toMatchObject({ title: 'MyPaisa resumed for the household', time: '00:10' });
		expect(today.days[0]?.label).toBe(`Today · ${dayLabel(w.date)}`);
		const week = await s.changes('household', WEEK);
		expect(ids(week.days)[0]).toBe(today.days[0]?.items[0]?.id);
		// the pause before midnight is yesterday's now
		expect(week.days[1]?.label).toBe(`Yesterday · ${dayLabel(TODAY)}`);
		// with no clock given, the lists stay on the figure set's day, as before
		expect(admin().today).toBe(TODAY);
	});

	it('MA-35 AC5: a ledger that cannot be built never fails the pause: the row is kept, and the list fails on its own (R2-f11)', async () => {
		const planted = figuresWith((set) => {
			set.assets = set.assets.filter((a) => a.id !== 'infosys');
		});
		const s = new StubAuditSource({ me: ADMIN.id, household: new StubHousehold({ figures: planted }) });
		expect(() => {
			s.paused('paused', ADMIN.id, `${TODAY}T21:10`);
			s.paused('resumed', ADMIN.id, `${TODAY}T21:40`);
		}).not.toThrow();
		await expect(s.changes('household', WEEK)).rejects.toThrow(/infosys/);
	});
});

/** The run a row names on its story ("Run r-1245 · …"), or none. */
async function runOf(s: StubAuditSource, id: number): Promise<string> {
	const { run } = await s.row(id);
	return 'id' in run ? run.id : '';
}
