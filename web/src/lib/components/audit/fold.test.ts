import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { AuditFilters, DayGroup, RowItem } from '#lib/api/audit.ts';
import { StubAdminSource } from '#lib/stub/admin.ts';
import { StubAuditSource } from '#lib/stub/audit.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { buildPlans } from '#lib/stub/plans.ts';
import { adminOf } from '#lib/stub/oracle.ts';
import {
	FOLD_OVER,
	OPEN_ROWS,
	OPEN_ROWS_PHONE,
	alertOpen,
	capOf,
	capitalised,
	capped,
	changesLine,
	filesLine,
	groupsOf,
	isOpen,
	moreWords,
	namesLine,
	piecesOf,
	tally,
	whoOf
} from './fold.ts';

const WEEK: AuditFilters = { who: null, record: null, range: { kind: 'week' } };
const ALL: AuditFilters = { who: null, record: null, range: { kind: 'all' } };
/** The household's admin, who wrote yesterday's rows: named as the set names them. */
const ADMIN = adminOf();
const admin = () => new StubAuditSource({ me: ADMIN.id, scenario: { moment: 'now', loading: false, failOnce: null } });

const row = (id: number, who: string, how: RowItem['how'], run?: string): RowItem => ({
	id,
	time: '10:00',
	title: `Row ${String(id)}`,
	opening: false,
	who,
	how,
	deleted: false,
	...(run ? { run: { id: run, title: `${run}.pdf` } } : {})
});

describe('MA-381 AC5: Audit, Activity and Files open today, earlier days one line each; a statement’s rows fold as one run', () => {
	it('marks today’s day, and only today’s, so the list opens it and folds every day before it', async () => {
		const days = (await admin().changes('household', WEEK)).days;
		expect(days.map((d) => d.today)).toEqual([true, false, false]);
		expect(days[0]?.label).toBe('Today · Wed 2 Dec');
		const files = (await admin().files('household', ALL)).days;
		expect(files.every((d) => d.today === false)).toBe(true);
	});

	it('opens a day when it is today or holds a row to be seen at once, until the member opens or folds it', () => {
		expect(isOpen(undefined, true, false)).toBe(true);
		expect(isOpen(undefined, false, false)).toBe(false);
		expect(isOpen(undefined, false, true)).toBe(true);
		expect(isOpen(false, true, true)).toBe(false);
		expect(isOpen(true, false, false)).toBe(true);
	});

	it('gives the stub’s rows of one statement their run, and leaves an opening, a lone row and a row of one run alone', async () => {
		const items = (await admin().changes('household', ALL)).days.flatMap((d) => d.items);
		const run = (id: number) => items.find((r) => r.id === id)?.run;
		expect(run(1842)).toEqual({ id: 'r-1227', title: 'CAS-Oct-2026.pdf' });
		expect(run(1841)).toEqual({ id: 'r-1227', title: 'CAS-Oct-2026.pdf' });
		expect(run(1836)).toEqual({ id: 'r-1166', title: 'Infosys-holding.png' });
		expect(run(1843)).toBeUndefined(); // the CAS opened: a link's own run
		expect(run(1845)).toBeUndefined(); // corrected in place
	});

	it('folds a run’s rows into one piece where its first row stood, wherever its rows fall in the day', () => {
		const items = [
			row(1, 'Ann', 'chat'),
			row(2, 'Ann', 'file', 'cas'),
			row(3, 'Bea', 'opened'),
			row(4, 'Ann', 'file', 'cas'),
			row(5, 'Ann', 'file', 'solo')
		];
		const pieces = piecesOf(items, (r) => r.run);
		expect(
			pieces.map((p) => (p.kind === 'row' ? p.item.id : `run ${p.id}: ${p.items.map((i) => i.id).join(',')}`))
		).toEqual([1, 'run cas: 2,4', 3, 5]);
	});

	it('folds yesterday’s CAS statement as one run in the stub’s own list', async () => {
		const yesterday = (await admin().changes('household', WEEK)).days[1];
		if (!yesterday) throw new Error('no yesterday');
		const pieces = piecesOf(yesterday.items, (r) => r.run);
		expect(pieces.map((p) => (p.kind === 'run' ? `${p.title} × ${String(p.items.length)}` : p.item.id))).toEqual([
			1843,
			'CAS-Oct-2026.pdf × 2'
		]);
	});

	it('says in a folded day’s one line who wrote its rows and what each run read', async () => {
		const days = (await admin().changes('household', WEEK)).days;
		expect(days[1] && changesLine(days[1])).toBe(`${ADMIN.name} 3 · 2 from CAS-Oct-2026.pdf`);
		const schedule: DayGroup<RowItem> = {
			label: 'Mon 30 Nov',
			count: '3 rows',
			items: [row(1, 'MyPaisa', 'schedule'), row(2, 'Ann', 'chat'), row(3, 'MyPaisa', 'schedule')]
		};
		expect(changesLine(schedule)).toBe('Ann 1 · the schedule 2');
		expect(tally(['the schedule', 'the schedule'])).toBe('the schedule 2');
		expect(capitalised(tally(['the schedule']))).toBe('The schedule 1');
		expect(whoOf(row(1, 'MyPaisa', 'schedule'))).toBe('the schedule');
	});

	it('names a folded day’s files in Files', async () => {
		const days = (await admin().files('household', ALL)).days;
		expect(days.map(filesLine)).toContain('CAS-Oct-2026.pdf');
		expect(namesLine(['a.pdf', 'b.png', 'c.xlsx'])).toBe('a.pdf and 2 more');
		expect(namesLine([])).toBe('');
	});

	it('folds the Admin center’s security log the same way: today open, every day before it one line', async () => {
		const log = (await new StubAdminSource({ me: ADMIN.id, scenarios: [] }).people()).log;
		expect(log[0]?.day).toBe('Today');
		const opened = log.map((d) =>
			isOpen(
				undefined,
				d.day === 'Today',
				d.rows.some((r) => r.fresh)
			)
		);
		expect(opened).toEqual([true, ...log.slice(1).map(() => false)]);
	});
});

describe('MA-381 AC2: an opened group shows at most eight rows (five under 600 px), then the rest as one line and “Show all”', () => {
	it('shows eight on a page of 600 px or more, and five under it', () => {
		expect(capOf(1440)).toBe(OPEN_ROWS);
		expect(capOf(600)).toBe(8);
		expect(capOf(599)).toBe(OPEN_ROWS_PHONE);
		expect(capOf(390)).toBe(5);
	});

	it('shows the first of a group and counts the rest, and all of them once the member asks', () => {
		const all = Array.from({ length: 24 }, (_, i) => i);
		expect(capped(all, 8, false)).toEqual({ shown: all.slice(0, 8), rest: 16 });
		expect(capped(all, 8, true)).toEqual({ shown: all, rest: 0 });
		expect(capped(all.slice(0, 8), 8, false)).toEqual({ shown: all.slice(0, 8), rest: 0 });
		expect(moreWords(16, '24 rows')).toBe('16 more · 24 rows in all');
	});

	it('groups a long list of plans by the year each starts, in order, and folds nothing at twelve or fewer', () => {
		const plans = buildPlans(new StubHousehold(), 20, 'nominal', 'GBP').timeline.rows;
		expect(plans.length).toBeLessThanOrEqual(FOLD_OVER);
		expect(plans.every((r) => r.year !== undefined && Number(r.year) >= 2026)).toBe(true);
		const years = groupsOf([{ y: '2026' }, { y: '2029' }, { y: '2026' }, { y: '2031' }], (p) => p.y);
		expect(years.map((g) => `${g.key}:${String(g.items.length)}`)).toEqual(['2026:2', '2029:1', '2031:1']);
	});

	it('keeps the newest alert and any that asks something of the admin open, and folds the rest to one line', () => {
		expect([0, 1, 2, 3].map((i) => alertOpen(i, i === 1))).toEqual([true, true, false, false]);
	});
});

describe('MA-381 AC1: no list scrolls inside its own box at any width; the page scrolls', () => {
	const css = (name: string) => readFileSync(fileURLToPath(new URL(`../../styles/${name}`, import.meta.url)), 'utf8');
	/** Every rule that sets an overflow of auto or scroll, by its selector. */
	function scrollers(text: string): string[] {
		const found: string[] = [];
		const rule = /([^{}]+)\{([^{}]*)\}/g;
		for (const m of text.matchAll(rule)) {
			const [, selector = '', body = ''] = m;
			if (/(^|[\s;])overflow(-x|-y)?\s*:\s*(auto|scroll)/.test(body))
				found.push(selector.replace(/\/\*[\s\S]*?\*\//g, '').trim());
		}
		return found;
	}
	// Dialogs, the file viewer and the chat's own card keep their own scroll: they are not lists in a card.
	const ALLOWED = ['.au-viewer.stack', '.au-vstage', '.au-vside', '.plv-dlg', '.pk .pk-chips', '.ad-dlg-b'];

	it('reads every overflow rule, so a check that sees nothing fails', () => {
		expect(scrollers(css('audit.css')).length).toBeGreaterThan(0);
		expect(scrollers('.a { overflow-y: auto; }')).toEqual(['.a']);
		expect(scrollers('.a { overflow-wrap: anywhere; }')).toEqual([]);
	});

	it('leaves only dialogs, the file viewer and the chat’s card scrolling on their own', () => {
		for (const name of ['audit.css', 'plans.css', 'admin.css']) {
			for (const selector of scrollers(css(name))) expect(ALLOWED, `${name}: ${selector}`).toContain(selector);
		}
	});

	it('lets neither Audit’s detail column nor the Record filter’s list hold a height of its own', () => {
		const audit = css('audit.css');
		const body = (selector: string) =>
			[...audit.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
				.filter((m) => (m[1] ?? '').trim() === selector)
				.map((m) => m[2] ?? '')
				.join('');
		expect(body('.au-detcol')).not.toMatch(/max-height|overflow|sticky/);
		expect(body('.au-rcl')).not.toMatch(/max-height|overflow/);
		expect(audit).not.toMatch(/\.au-detcol\s*\{[^}]*overflow/);
	});
});
