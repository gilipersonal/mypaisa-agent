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
import { FILES, ROWS, RUNS_TODAY, RUN_DETAILS } from './audit-ledger.ts';
import { StubAuditSource, addDays, auditScenarioOf, counted, rangeLabel, sizeLabel, sumMoney } from './audit.ts';

const WEEK: AuditFilters = { who: null, record: null, range: { kind: 'week' } };
const ALL: AuditFilters = { who: null, record: null, range: { kind: 'all' } };

const arun = (moment: 'now' | 'later' | 'evening' | 'chain' | 'ended' = 'now') =>
	new StubAuditSource({ me: 'arun', scenario: { moment, loading: false, failOnce: null } });
const asha = () => new StubAuditSource({ me: 'asha' });

function ids(days: readonly { items: readonly { id: number | string }[] }[]): (number | string)[] {
	return days.flatMap((d) => d.items.map((i) => i.id));
}

function text(words: readonly (string | Money)[]): string {
	return words.map((w) => (typeof w === 'string' ? w : `[${w.currency} ${w.amount}]`)).join('');
}

describe('MA-184 AC1: Audit lists every change, newest first, filtered by who made it, the record and the date', () => {
	it('opens on the last 7 days: the ledger’s nine rows in four days', async () => {
		const list = await arun().changes('household', WEEK);
		expect(ids(list.days)).toEqual([1846, 1845, 1844, 1843, 1842, 1841, 1840, 1839, 1838]);
		expect(list.days.map((d) => [d.label, d.count])).toEqual([
			['Today · Mon 26 Oct', '3 rows'],
			['Yesterday · Sun 25 Oct', '3 rows'],
			['Sat 24 Oct', '1 row'],
			['Tue 20 Oct', '2 rows']
		]);
		expect(list.count).toBe('9 rows · newest first');
		expect(list.short).toBe('Last 7 days · 9 rows');
		expect(list.first).toBe(1846);
		expect(list.sub).toBe('Every change to the records, newest first · Mon 26 Oct, 10:05 · Illustrative');
	});

	it('counts who made each row: 7 + 1 + 1 = 9, and what each record changed by Arun: 1 + 1 + 1 + 1 + 3 = 7', async () => {
		const list = await arun().changes('household', WEEK);
		expect(list.menus.who.map((w) => [w.label, w.count])).toEqual([
			['Everyone', 9],
			['Arun', 7],
			['Asha', 1],
			['MyPaisa', 1]
		]);
		expect(list.menus.whoHeading).toBe('Who made the change · rows in the last 7 days');
		const byArun = await arun().changes('household', { ...WEEK, who: 'arun' });
		expect(byArun.count).toBe('7 rows by Arun · newest first');
		expect(byArun.menus.recordsHeading).toBe('Changed by Arun in the last 7 days');
		expect(byArun.menus.records.map((r) => [r.label, r.count])).toEqual([
			['Home, Reading', 1],
			['Instant access savings · Monzo', 1],
			['Parag Parikh Flexi Cap', 1],
			['Barclaycard', 1],
			['CAS-Oct-2026.pdf', 3]
		]);
		expect(byArun.menus.records.reduce((t, r) => t + (r.count ?? 0), 0)).toBe(7);
		expect(list.menus.everythingLabel).toBe('All 21 records and 5 files');
	});

	it('filters by record, and by today, this month, all time or two dates', async () => {
		const s = arun();
		const cas = await s.changes('household', { ...WEEK, record: 'file:cas' });
		expect(ids(cas.days)).toEqual([1846, 1843, 1841]);
		expect(cas.count).toBe('3 rows for CAS-Oct-2026.pdf · newest first');
		expect(ids((await s.changes('household', { ...WEEK, range: { kind: 'today' } })).days)).toEqual([1846, 1845, 1844]);
		const month = await s.changes('household', { ...WEEK, range: { kind: 'month' } });
		expect(ids(month.days)).toContain(1810);
		expect(month.count).toBe('15 rows this month · newest first');
		expect(ids((await s.changes('household', ALL)).days).at(-1)).toBe(1401);
		const dates = await s.changes('household', {
			...WEEK,
			range: { kind: 'dates', from: '2026-10-25', to: '2026-10-24' }
		});
		expect(ids(dates.days)).toEqual([1843, 1842, 1841, 1840]);
		expect(dates.count).toBe('4 rows from Sat 24 Oct to Sun 25 Oct · newest first');
		expect(dates.short).toBe('Sat 24 Oct to Sun 25 Oct · 4 rows');
	});

	it('says plainly when the filters match nothing, with a pointer to the last row and the two ways on', async () => {
		const none = await arun().changes('household', { who: 'asha', record: null, range: { kind: 'today' } });
		expect(none.total).toBe(0);
		expect(none.count).toBe('0 rows by Asha today');
		expect(none.nothing).toEqual({
			kind: 'filtered',
			title: 'No rows by Asha today',
			text: 'Her last row is #1840, on Sat 24 Oct: her quiet hours. Nothing is hidden; these two filters match no row.',
			widen: { label: 'Show the last 7 days', range: { kind: 'week' } },
			clear: true,
			chat: false
		});
		const one = await arun().changes('household', { ...WEEK, record: 'pune' });
		expect(one.nothing?.text).toBe('Nothing is hidden; this filter matches no row.');
		expect(one.nothing?.widen).toEqual({ label: 'Show all time', range: { kind: 'all' } });
		const all = await arun().changes('household', { ...ALL, record: 'pune' });
		expect(all.nothing?.widen).toBeUndefined();
	});

	it('shows a household with no rows yet how the first one comes, with the chat for an admin only', async () => {
		const empty = new StubAuditSource({ me: 'arun', empty: true });
		const list = await empty.changes('household', WEEK);
		expect(list.count).toBe('No rows yet');
		expect(list.nothing).toMatchObject({ kind: 'none-yet', title: 'No changes yet', chat: true });
		const files = await empty.files('household', ALL);
		expect(files.nothing).toMatchObject({ kind: 'none-yet', title: 'No files yet' });
		const member = await new StubAuditSource({ me: 'asha', empty: true }).changes('household', WEEK);
		expect(member.nothing?.chat).toBe(false);
	});

	it('counts the header’s view: a member’s view holds only the rows for her records, joint ones included', async () => {
		const list = await arun().changes('asha', WEEK);
		expect(ids(list.days)).toEqual([1846, 1845, 1843, 1842, 1841, 1840]);
	});
});

describe('MA-184 AC2: before and after, who, when and through what', () => {
	it('gives each list row its one before and after, in the currency it was recorded in', async () => {
		const list = await arun().changes('household', WEEK);
		const rows = list.days.flatMap((d) => d.items);
		const byId = (id: number): RowItem => {
			const row = rows.find((r) => r.id === id);
			if (!row) throw new Error(`no row #${String(id)}`);
			return row;
		};
		expect(byId(1845).change).toEqual({
			before: { amount: '415000', currency: 'GBP' },
			after: { amount: '428000', currency: 'GBP' }
		});
		expect(byId(1842).change).toEqual({
			label: 'Invested:',
			before: 'Not recorded',
			after: { amount: '460000', currency: 'INR' }
		});
		expect(byId(1846)).toMatchObject({ opening: true, line: 'From Audit', who: 'Arun', how: 'opened' });
		expect(byId(1838)).toMatchObject({ who: 'MyPaisa', how: 'schedule' });
	});

	it('tells a row’s whole story: its fields, who, when, through, the chain, the run and the file', async () => {
		const d = await arun().row(1842);
		expect(d.heading).toBe('46 SIP instalments added');
		expect(d.fields).toHaveLength(2);
		expect(text(d.note ?? [])).toBe(
			'[INR 10000] on the 10th of each month, Tue 10 Jan 2023 to Sat 10 Oct 2026. 46 × [INR 10000] = [INR 460000].'
		);
		expect(d.facts.map((f) => [f.label, f.value])).toEqual([
			['Who', 'Arun · owner'],
			['When', 'Sun 25 Oct 2026, 19:20'],
			['Through', 'A statement sent in the chat, then Confirm'],
			['Chain', 'Follows #1841 · intact at the last check, Sun 25 Oct']
		]);
		expect(d.run).toMatchObject({ id: 'r-1227', tools: 'extract_document → draft_record → propose_change' });
		expect(d.file).toEqual({
			id: 'cas',
			name: 'CAS-Oct-2026.pdf',
			tile: 'PDF',
			picture: false,
			facts: 'PDF · 4 pages · 212 KB',
			sent: 'Sent by Arun in the chat · Sun 25 Oct, 19:18'
		});
		const c = await arun().row(1845);
		expect(c.facts.find((f) => f.label === 'Recorded as')).toEqual({
			label: 'Recorded as',
			value: 'via: inline_edit',
			code: true
		});
		expect(c.noFile).toBe('No file is behind this change: the figure was typed.');
	});

	it('draws a change of many fields on one table: six fields on row #1402, its run past the 90 days', async () => {
		const d = await arun().row(1402);
		expect(d.fields.map((f) => f.field)).toEqual([
			'Principal',
			'Rate',
			'Compounding',
			'Opened',
			'Matures',
			'At maturity'
		]);
		expect(d.run).toMatchObject({ title: 'The run is no longer kept' });
	});

	it('keeps a deleted record’s rows and file, each marked; the deletion is a row of its own', async () => {
		const s = arun('later');
		const list = await s.changes('household', { ...ALL, record: 'infosys' });
		expect(list.days.flatMap((d) => d.items).map((r) => [r.id, r.deleted])).toEqual([
			[1848, true],
			[1836, true]
		]);
		expect(list.count).toBe('2 rows for Infosys · newest first');
		expect((await s.row(1836)).deleted).toMatch(/^This record was deleted on Mon 26 Oct, row #1848/);
		expect((await s.row(1848)).heading).toBe('Record deleted');
	});

	it('says where the chain fails its weekly check, above the list and on the row it stops at', async () => {
		const s = arun('chain');
		const list = await s.changes('household', ALL);
		expect(list.alert).toMatchObject({ row: 1843, title: 'The audit chain did not pass its weekly check' });
		expect((await s.row(1843)).facts.at(-1)).toEqual({
			label: 'Chain',
			value: 'Does not follow #1842 · failed the check of Sun 1 Nov',
			bad: true
		});
		expect((await s.row(1842)).facts.at(-1)?.value).toBe('Follows #1841 · intact at the check of Sun 1 Nov');
		expect((await s.row(1845)).facts.at(-1)?.value).toBe('Follows #1844 · after the break at #1843');
		expect((await arun().changes('household', WEEK)).alert).toBeUndefined();
	});

	it('refuses a row that is not there', async () => {
		await expect(arun().row(1)).rejects.toThrow('not_found');
	});
});

describe('MA-184 AC3: the run that made a change', () => {
	it('draws run r-1235 whole: seven steps, three calls of $0.012 + $0.005 + $0.009 = $0.026, what it proposed and changed', async () => {
		const r = await arun().run('r-1235');
		expect(r.steps?.items).toHaveLength(7);
		expect(sumMoney(r.calls?.items.map((c) => c.cost) ?? [], 3)).toBe('0.026');
		expect(r.calls?.total.amount).toBe('0.026');
		expect(r.changed.rows.map((c) => c.row)).toEqual([1844]);
	});

	it('draws the long run, the statement import: $0.011 + $0.023 + $0.013 = $0.047, and 46 lines of ₹10,000 = ₹4,60,000', async () => {
		const r = await arun().run('r-1227');
		expect(sumMoney(r.calls?.items.map((c) => c.cost) ?? [], 3)).toBe('0.047');
		expect(r.lines?.items).toHaveLength(46);
		expect(r.lines?.items[45]?.label).toBe('10 Oct 2026 · SIP instalment');
		expect(sumMoney(r.lines?.items.map((l) => l.value) ?? [], 2)).toBe('460000.00');
		expect(r.lines?.total.amount).toBe('460000');
		expect(r.steps?.items).toHaveLength(6);
	});

	it('works out any other run from its line: a job, a run of the past from its rows, and refuses one never made', async () => {
		const s = arun();
		const job = await s.run('r-1230');
		expect(job.heading).toBe('Nightly views, 01:00');
		expect(job.changed.none).toMatch(/^No audit row: a job/);
		const past = await s.run('r-1198');
		expect(past.heading).toBe('Check-ins, 09:14');
		expect(past.changed.rows.map((c) => c.row)).toEqual([1839]);
		const link = await s.run('r-1240');
		expect(link.changed.none).toBe('No audit row: nothing in the records changed.');
		const due = await s.run('due-2100');
		expect(due.about).toBe('Mon 26 Oct · scheduled');
		await expect(s.run('r-9')).rejects.toThrow('not_found');
	});

	it('draws a run that failed and was tried again, in the evening', async () => {
		const s = arun('evening');
		const r = await s.run('r-1251');
		expect(r.out).toBe('Failed');
		expect(r.next?.link).toEqual({ label: 'Open the second try', run: 'r-1253' });
		const second = await s.run('r-1253');
		expect(second.out).toBe('Done');
	});
});

describe('MA-184 AC4: a file opens through a five-minute link, and each opening is a row', () => {
	it('gives the board’s own opening first, then a new row for each opening after it', async () => {
		const s = arun();
		const url = '/audit/files/CAS-Oct-2026.pdf';
		expect(await s.open('cas')).toEqual({ row: 1846, at: '10:02', until: '10:07', msLeft: 300_000, url });
		expect(await s.open('cas')).toEqual({ row: 1847, at: '10:05', until: '10:10', msLeft: 300_000, url });
		const list = await s.changes('household', WEEK);
		expect(list.first).toBe(1847);
		expect(list.count).toBe('10 rows · newest first');
		expect((await s.row(1847)).heading).toBe('File opened');
		expect((await s.file('cas')).openingsTitle).toBe('Opened 3 times');
	});

	it('shows a link that has ended, and Open again makes a new one', async () => {
		const s = arun('ended');
		expect((await s.open('cas')).msLeft).toBe(0);
		expect(await s.open('cas')).toMatchObject({ row: 1847, at: '10:09', until: '10:14', msLeft: 300_000 });
	});

	it('opens the spreadsheet as row #1847 at 10:06, a few minutes on; it fed nothing and is kept all the same', async () => {
		const s = arun('later');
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
		const f = await arun().file('cas');
		expect(f.pages).toHaveLength(4);
		expect(f.read.lines).toHaveLength(5);
		expect(f.read.more?.label).toBe('and 41 more, to 10 Oct 2026');
		expect(f.read.total).toEqual({ label: '46 instalments', value: { amount: '460000', currency: 'INR' } });
		expect(f.fedLine).toBe('Row #1842 · Sun 25 Oct, 19:20 · Parag Parikh Flexi Cap, Asha’s · confirmed by Arun');
		expect(f.openings.map((o) => o.row)).toEqual([1846, 1843]);
		expect(f.openingsTitle).toBe('Opened twice');
		expect(f.viewerFacts).toBe('PDF · 4 pages · 212 KB · sent by Arun, Sun 25 Oct 19:18');
	});

	it('refuses a file that is not there', async () => {
		await expect(arun().file('nope')).rejects.toThrow('not_found');
		await expect(arun().open('xlsx')).rejects.toThrow('not_found');
	});
});

describe('MA-184 AC5: Files lists every file sent, with the change it fed', () => {
	it('holds 5 files and 2.7 MB: 212 KB + 384 KB + 148 KB + 176 KB + 1.8 MB', async () => {
		const list = await arun().files('household', ALL);
		expect(ids(list.days)).toEqual(['cas', 'infy', 'vanguard', 'aviva', 'fd']);
		expect(list.count).toBe('5 files · 2.7 MB kept · newest first');
		expect(list.short).toBe('All time · 5 files · 2.7 MB');
		expect(list.days.map((d) => [d.label, d.count])).toEqual([
			['Yesterday · Sun 25 Oct', '1 file'],
			['Sat 17 Oct', '1 file'],
			['Thu 1 Oct', '2 files'],
			['Tue 10 Mar', '1 file']
		]);
		const cas = list.days[0]?.items[0];
		expect(cas).toMatchObject({
			line: 'PDF · 4 pages · 212 KB · sent by Arun, 19:18',
			fed: 'Fed: 46 SIP instalments added to Parag Parikh Flexi Cap',
			opened: 'Opened twice'
		});
	});

	it('holds 6 files and 2.8 MB with the spreadsheet, a few minutes on', async () => {
		const list = await arun('later').files('household', ALL);
		expect(list.count).toBe('6 files · 2.8 MB kept · newest first');
		expect(list.days.flatMap((d) => d.items).find((f) => f.id === 'xlsx')).toMatchObject({
			fed: 'Fed nothing: its card was cancelled',
			opened: 'Opened once'
		});
	});

	it('filters files by who sent them, by the record they fed, and by date', async () => {
		const s = arun();
		const fund = await s.files('household', { ...ALL, record: 'ppfas' });
		expect(ids(fund.days)).toEqual(['cas']);
		expect(fund.count).toBe('1 file for Parag Parikh Flexi Cap · 212 KB kept · newest first');
		const none = await s.files('household', { ...ALL, who: 'asha' });
		expect(none.nothing?.title).toBe('No files sent by Asha');
		expect(none.menus.who.map((w) => w.label)).toEqual(['Everyone', 'Arun', 'Asha']);
		expect(none.menus.whoHeading).toBe('Who sent the file · files ever');
		const week = await s.files('household', WEEK);
		expect(ids(week.days)).toEqual(['cas']);
	});
});

describe('MA-184 AC6: a member reads her own records and the household’s, and nothing else', () => {
	it('shows Asha 6 of the 9 rows: Arun made 5 and she made 1', async () => {
		const list = await asha().changes('household', WEEK);
		expect(ids(list.days)).toEqual([1846, 1845, 1843, 1842, 1841, 1840]);
		expect(list.menus.who.map((w) => w.count)).toEqual([6, 5, 1, 0]);
		expect(list.sub).toBe('Every change to your records and the household’s · Mon 26 Oct, 10:05 · Illustrative');
	});

	it('lists her two files, 212 KB + 176 KB = 388 KB, and refuses the others without naming them', async () => {
		const s = asha();
		const list = await s.files('household', ALL);
		expect(ids(list.days)).toEqual(['cas', 'vanguard']);
		expect(list.count).toBe('2 files · 388 KB kept · newest first');
		await expect(s.file('aviva')).rejects.toBeInstanceOf(NotYours);
		await expect(s.open('aviva')).rejects.toBeInstanceOf(NotYours);
		await expect(s.row(1844)).rejects.toBeInstanceOf(NotYours);
		expect((await s.row(1842)).file?.id).toBe('cas');
	});

	it('shows her Arun’s runs with their cost and tools, never his words', async () => {
		const s = asha();
		const day = await s.activity(false);
		const his = day.runs.find((r) => r.id === 'r-1235');
		expect(his?.sub).toEqual(['His words stay his; the cost and the tools show']);
		const run = await s.run('r-1235');
		expect(run.steps).toBeUndefined();
		expect(run.changed.none).toBe('Its rows are for another member’s own records, so they are not listed here.');
		await expect(s.run('r-1197')).rejects.toBeInstanceOf(NotYours);
		expect((await s.activity(true)).runs.map((r) => r.id)).toEqual(['r-1232']);
	});
});

describe('MA-184 AC7: Activity shows each run, what set it off, its tools, what it changed and what it cost', () => {
	it('lists the day’s 11 runs, 10 done and 1 due, $0.02 + $0.03 + $0.02 = $0.07 so far', async () => {
		const day = await arun().activity(false);
		expect(day.runs).toHaveLength(11);
		expect(text(day.listHead)).toBe('10 done · 1 due · [USD 0.07] so far');
		expect(day.count).toBe('11 runs, as the day went · costs from the API’s own token counts');
		expect(day.jobsNote).toBe('no alarms in the last 7 days');
		expect(day.prices).toHaveLength(6);
		expect(day.pricesNote[1]).toBe(
			'The other 15 records have no market price: they are valued by hand or by their contract.'
		);
		expect(day.sub).toBe('What MyPaisa did today, Mon 26 Oct, to 10:05 · UK time · Illustrative');
	});

	it('lists Arun’s own four runs under Mine', async () => {
		const mine = await arun().activity(true);
		expect(mine.runs.map((r) => r.id)).toEqual(['r-1235', 'r-1237', 'r-1238', 'r-1240']);
		expect(mine.count).toMatch(/^4 runs of yours/);
	});

	it('shows the evening’s failed run, its alarm and its second try in place of the Due run', async () => {
		const day = await arun('evening').activity(false);
		expect(day.runs.map((r) => r.id).slice(-3)).toEqual(['r-1251', 'r-1252', 'r-1253']);
		expect(text(day.listHead)).toBe('11 done · 1 failed · [USD 0.07] so far');
		expect(day.alarms).toHaveLength(1);
		expect(day.jobsNote).toBe('1 alarm in the last 7 days');
	});

	it('has no empty day: an empty household still has its nightly views', async () => {
		const day = await new StubAuditSource({ me: 'arun', empty: true }).activity(false);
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
		const s = new StubAuditSource({ me: 'arun', scenario: auditScenarioOf('?audit=error') });
		await expect(s.changes('household', WEEK)).rejects.toThrow('could not be read');
		expect((await s.changes('household', WEEK)).total).toBe(9);
	});

	it('fails the first read of one row’s story, and Try again reads it', async () => {
		const s = new StubAuditSource({ me: 'arun', scenario: auditScenarioOf('?audit=row-error') });
		expect((await s.changes('household', WEEK)).total).toBe(9);
		await expect(s.row(1842)).rejects.toThrow('could not be read');
		expect((await s.row(1842)).id).toBe(1842);
	});

	it('never finishes reading while loading', async () => {
		const s = new StubAuditSource({ me: 'arun', scenario: auditScenarioOf('?audit=loading') });
		const tick = new Promise((resolve) =>
			setTimeout(() => {
				resolve('waiting');
			}, 20)
		);
		expect(await Promise.race([s.changes('household', WEEK), s.open('cas'), tick])).toBe('waiting');
	});

	it('defines one query per read, none tried again behind the member’s back', () => {
		const s = arun();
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

describe('the ledger holds the sums the boards state', () => {
	it('keeps the five files at 2,720 KB, and the six at 2,784 KB', () => {
		const five = FILES.filter((f) => f.from === undefined);
		expect(five.reduce((t, f) => t + f.kb, 0)).toBe(2720);
		expect(FILES.reduce((t, f) => t + f.kb, 0)).toBe(2784);
	});

	it('numbers every row once, and gives every drawn run a detail', () => {
		expect(new Set(ROWS.map((r) => r.id)).size).toBe(ROWS.length);
		expect(new Set(RUNS_TODAY.map((r) => r.id)).size).toBe(RUNS_TODAY.length);
		for (const id of Object.keys(RUN_DETAILS)) expect(RUN_DETAILS[id]?.id).toBe(id);
	});

	it('works its small sums with no float', () => {
		expect(sizeLabel(388)).toBe('388 KB');
		expect(sizeLabel(2720)).toBe('2.7 MB');
		expect(sizeLabel(2784)).toBe('2.8 MB');
		expect(counted(1, 'row')).toBe('1 row');
		expect(counted(2, 'file')).toBe('2 files');
		expect(addDays('2026-10-26', -6)).toBe('2026-10-20');
		expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
		expect(rangeLabel({ kind: 'dates', from: '2026-10-20', to: '2026-10-20' }, '2026-10-26')).toBe('Tue 20 Oct');
		expect(rangeLabel({ kind: 'today' }, '2026-10-26')).toBe('Today');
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
