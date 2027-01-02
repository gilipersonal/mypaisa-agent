// MA-477: Home's navy panel over every document in `backend/tests/golden/home-page/`, which the backend writes from made-up
// households (docs/backend/home-month-design.md §6): the total in four currencies, the line, each month as it is drawn and
// as it is heard, and the small bar that follows.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { formatMoney } from '#lib/formatting/money.ts';
import type { Home, HomeMonths } from '#lib/wealth/home.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import PanelCase from './PanelCase.svelte';
import {
	acrossAt,
	areaOf,
	brief,
	clearing,
	datesThatFit,
	downAt,
	lineOf,
	monthSaid,
	oursSaid,
	shareSaid
} from './panel.ts';

const GOLDEN = fileURLToPath(new URL('../../../../../../backend/tests/golden/home-page/', import.meta.url));
const pages = readdirSync(GOLDEN)
	.filter((f) => f.endsWith('.json'))
	.flatMap((f) => {
		const { page } = JSON.parse(readFileSync(`${GOLDEN}${f}`, 'utf8')) as Home;
		return page ? [{ name: f.slice(0, -5), page }] : [];
	});
const pageOf = (name: string): HomeMonths => {
	const found = pages.find((p) => p.name === name);
	if (!found) throw new Error(`no ${name}`);
	return found.page;
};
const falling = pages.flatMap(({ name, page }) => (page.line ? [{ name, page, line: page.line }] : []));

const written = (fig: Fig) => formatMoney(fig.amount, fig.currency, { whole: true });
const at = (page: HomeMonths, props: { month?: number; reading?: number; hidden?: boolean } = {}) =>
	render(PanelCase, { props: { page, ...props } })
		.body.split(/<!--[^>]*-->/)
		.join('');
/** What an element with this test id holds, as it is read. */
const all = (h: string, id: string) =>
	[...h.matchAll(new RegExp(`<(\\w+)[^>]*data-testid="mp\\.home\\.${id}"[^>]*>([\\s\\S]*?)</\\1>`, 'g'))].map((m) => ({
		tag: m[0].slice(0, m[0].indexOf('>') + 1),
		text: (m[2] ?? '')
			.replace(/<[^>]+>/g, ' ')
			.replace(/\s+/g, ' ')
			.trim()
	}));
const one = (h: string, id: string) => {
	const [found, ...more] = all(h, id);
	if (!found || more.length > 0) throw new Error(`${String(all(h, id).length)} of ${id}`);
	return found;
};
const attr = (tag: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1];

describe('MA-477: the headline', () => {
	it.each(pages)(
		'MA-477 AC1: $name offers its total in the three other currencies, each in full by name',
		({ page }) => {
			const h = at(page);
			const own = page.months[0]?.owed.currency;
			const others = page.total.figs.filter((f) => f.currency !== own);
			const buttons = all(h, 'currency');
			expect(buttons.map((b) => attr(b.tag, 'data-currency'))).toEqual(others.map((f) => f.currency));
			expect(buttons).toHaveLength(3);
			buttons.forEach((b, i) => {
				const fig = others[i]?.fig;
				if (!fig) throw new Error('no figure');
				expect(attr(b.tag, 'aria-label')).toContain(written(fig));
				expect(b.text).toContain('£1 = ');
			});
			expect(all(h, 'stat').map((s) => attr(s.tag, 'data-stat'))).toEqual(page.total.stats.map((s) => s.id));
		}
	);

	it.each(pages)('MA-477 AC1: $name opens Assets from its label and Debts from its foot', ({ page }) => {
		const h = at(page);
		const assets = one(h, 'assets');
		expect(attr(assets.tag, 'href')).toBe('/assets');
		expect(assets.text).toBe(page.total.label);
		expect(attr(assets.tag, 'aria-label')).toBe(`${page.total.label}, open Assets`);
		expect(attr(one(h, 'debts').tag, 'href')).toBe('/debts');
	});

	it('MA-477 AC1: a million and a crore are written with two places, and less as elsewhere', () => {
		expect(brief('1178527', 'GBP')).toBe('£1.18m');
		expect(brief('129850105', 'INR')).toBe('₹12.99 Cr');
		expect(brief('-1178527', 'USD')).toBe('-$1.18m');
		expect(brief('379326', 'GBP')).toBe(formatMoney('379326', 'GBP', { compact: true }));
		expect(brief('2500000000', 'GBP')).toBe(formatMoney('2500000000', 'GBP', { compact: true }));
	});
	it('MA-504 QA-h4: an amount just under a unit is in the unit below, never rounded up to a whole one', () => {
		const said = (amount: string, currency: 'GBP' | 'INR') => brief(amount, currency);
		expect([said('9519552', 'INR'), said('-9519552', 'INR'), said('9500000', 'INR')]).toEqual([
			'₹95.2 L',
			'-₹95.2 L',
			'₹95 L'
		]);
		expect([said('96000', 'INR'), said('956300', 'GBP'), said('960', 'GBP')]).toEqual(['₹96,000', '£956.3k', '£960']);
		// so near the unit that a tenth of the one below cannot tell them apart
		expect([said('9999900', 'INR'), said('999990', 'GBP'), said('10000000', 'INR')]).toEqual([
			'₹1 Cr',
			'£1m',
			'₹1.00 Cr'
		]);
	});

	it('MA-477 AC6: whose page it is, in what is ours and in what is owed', () => {
		const said = (name: string) => {
			const page = pageOf(name);
			const [today] = page.months;
			if (!today) throw new Error('no month');
			return [oursSaid(page), shareSaid(page, today)];
		};
		expect(said('board')).toEqual(['ours', '27% of what we own is owed']);
		expect(said('v5.akash.akash.GBP')[0]).toBe('mine');
		expect(said('v5.akash.akash.GBP')[1]).toMatch(/^\d+% of what I own is owed$/);
		expect(said('v5.akash.mashu.GBP')[0]).toBe('Mashu’s');
		expect(said('v5.akash.mashu.GBP')[1]).toMatch(/^\d+% of what Mashu owns is owed$/);
		const page = pageOf('board');
		expect(shareSaid({ ...page, picks: [] }, page.months[0] ?? expect.fail())).toBe('');
		expect(oursSaid({ ...page, picks: [] })).toBe('ours');
	});
});

describe('MA-477: the line', () => {
	it.each(falling)('MA-477 AC2: $name joins every month by a straight line, inside the plot', ({ page, line }) => {
		const points = lineOf(page.months)
			.slice(1)
			.split('L')
			.map((p) => p.split(' ').map(Number));
		expect(points).toHaveLength(page.months.length);
		expect([points[0]?.[0], points.at(-1)?.[0]]).toEqual([0, 100]);
		expect(points.flat().every((n) => n >= 0 && n <= 100)).toBe(true);
		const base = Math.round(downAt(line.flatUp) * 100) / 100;
		expect(areaOf(page.months, line.flatUp)).toBe(`${lineOf(page.months)}L100 ${String(base)}L0 ${String(base)}Z`);
	});

	it('MA-477 AC2: one month alone stands at the start', () => {
		expect(acrossAt(0, 0)).toBe(0);
		expect(downAt(1)).toBe(0);
	});

	it('MA-477 AC2: a flat part has its band and its words; with none there is neither', () => {
		const board = pageOf('board');
		expect(board.line?.flat).toBeDefined();
		expect(at(board)).toMatch(/class="hm-band"/);
		expect(at(board)).toContain(board.line?.flatText);
		expect(at(pageOf('v5.akash.household.GBP'))).not.toMatch(/hm-band|hm-stays/);
	});

	it('MA-477 AC2: a flat part too thin for its words has them just over it', () => {
		const board = pageOf('board');
		if (!board.line) throw new Error('no line');
		const stays = (flatUp: number) => {
			const h = at({ ...board, line: { ...board.line, flatUp } as NonNullable<HomeMonths['line']> });
			const tag = /<span class="hm-stays[^>]*>/.exec(h)?.[0] ?? '';
			return [attr(tag, 'class'), attr(tag, 'style')];
		};
		expect(stays(0.2)).toEqual([expect.not.stringContaining('low'), expect.stringMatching(/^height: ?20%/)]);
		expect(stays(0.05)).toEqual([expect.stringContaining('low'), expect.stringMatching(/^bottom: ?5%/)]);
	});

	it.each(falling)('MA-477 AC7: $name prints no date over another, from 200 to 1200 px of line', ({ line }) => {
		for (let width = 200; width <= 1200; width += 25) {
			const dates = datesThatFit(line.xs, width);
			expect(dates[0]?.label).toBe(line.xs[0]?.label);
			expect(dates.map((d) => d.label)).toContain(line.xs.at(-1)?.label);
			expect(new Set(dates.map((d) => d.label)).size).toBe(dates.length);
			let end = 0;
			for (const d of dates) {
				const from = Math.min((d.at / 100) * width, width - d.width);
				expect(from, `${d.label} at ${String(width)}`).toBeGreaterThanOrEqual(end);
				end = from + d.width;
			}
			expect(end).toBeLessThanOrEqual(width + 0.001);
		}
	});

	it('MA-477 AC7: no dates to print prints none', () => {
		expect(datesThatFit([], 300)).toEqual([]);
	});
});

describe('MA-477: a month', () => {
	it.each(pages)(
		'MA-477 AC3: $name says every month in full, and none of its amounts while they are hidden',
		({ page }) => {
			for (const month of page.months) {
				const said = monthSaid(page, month, false);
				expect(said).toBe(`${month.label}: owed ${written(month.owed)}, net worth ${written(month.net)}`);
				expect(monthSaid(page, month, true)).toBe(`${month.label}. Amounts are hidden.`);
			}
		}
	);

	it.each(falling)('MA-477 AC3: $name shows a month read or kept in the figures and to a screen reader', ({ page }) => {
		const last = page.months.length - 1;
		for (const [props, i] of [
			[{}, 0],
			[{ month: 41 }, 41],
			[{ month: 12, reading: 60 }, 60],
			[{ month: last }, last]
		] as const) {
			const h = at(page, props);
			const month = page.months[i];
			if (!month) throw new Error('no month');
			expect(one(h, 'month').text).toBe(month.label);
			expect(one(h, 'owed').text).toBe(written(month.owed));
			expect(one(h, 'net').text).toBe(written(month.net));
			const slider = one(h, 'line').tag;
			expect(attr(slider, 'aria-valuenow')).toBe(String(i));
			expect(attr(slider, 'aria-valuemax')).toBe(String(last));
			expect(attr(slider, 'aria-valuetext')).toBe(monthSaid(page, month, false));
		}
	});

	it('MA-477 AC3: Back to today is there once a month ahead is kept, not while one is only read', () => {
		const board = pageOf('board');
		expect(all(at(board), 'today')).toHaveLength(0);
		expect(all(at(board, { reading: 60 }), 'today')).toHaveLength(0);
		expect(one(at(board, { month: 60 }), 'today').text).toBe('Back to today');
	});

	it('MA-477 AC3: at either end the year button that goes no further says so, and can still hold the focus', () => {
		const board = pageOf('board');
		const off = (month: number) =>
			['earlier', 'later'].map((id) => attr(one(at(board, { month }), id).tag, 'aria-disabled'));
		expect(off(0)).toEqual(['true', 'false']);
		expect(off(60)).toEqual(['false', 'false']);
		expect(off(226)).toEqual(['false', 'true']);
		expect(one(at(board), 'earlier').tag).not.toMatch(/ disabled/);
	});

	it.each(falling)(
		'MA-477 AC3: $name has a button for each loan that ends, the soonest first, by its full name',
		({ page }) => {
			const ends = clearing(page.loans);
			expect(ends.map((l) => l.atMonth)).toEqual(ends.map((l) => l.atMonth).sort((a, b) => a - b));
			expect(ends).toHaveLength(page.loans.filter((l) => l.atMonth !== undefined).length);
			const buttons = all(at(page), 'loanEnd');
			expect(buttons.map((b) => attr(b.tag, 'data-month'))).toEqual(ends.map((l) => String(l.atMonth)));
			buttons.forEach((b, i) => {
				expect(attr(b.tag, 'aria-label')).toBe(
					`${ends[i]?.short ?? ''} paid off in ${ends[i]?.endLabel ?? ''}. See the page then.`
				);
			});
		}
	);

	it('MA-477 AC3: a loan’s button is lit in its own month and marked once it is paid off', () => {
		const classes = (month: number) =>
			all(at(pageOf('board'), { month }), 'loanEnd').map((b) =>
				['done', 'on'].filter((c) => (attr(b.tag, 'class') ?? '').split(' ').includes(c)).join(' ')
			);
		expect(classes(0)).toEqual(['', '', '', '']);
		expect(classes(26)).toEqual(['done', 'done on', '', '']);
		expect(classes(226)).toEqual(['done', 'done', 'done', 'done on']);
		const pressed = (month: number) =>
			all(at(pageOf('board'), { month }), 'loanEnd').map((b) => attr(b.tag, 'aria-pressed'));
		expect(pressed(0)).toEqual(['false', 'false', 'false', 'false']);
		expect(pressed(26)).toEqual(['false', 'true', 'false', 'false']);
	});

	it('MA-477 AC7: the buttons wrap by how many there are and how long their names run', () => {
		const layout = (page: HomeMonths) =>
			/class="(hm-ends[^"]*)"/
				.exec(at(page))?.[1]
				?.split(' ')
				.filter((c) => ['two', 'three'].includes(c));
		const board = pageOf('board');
		expect(layout(board)).toEqual([]);
		expect(layout(pageOf('long-names'))).toEqual(['two']);
		expect(layout({ ...board, loans: board.loans.slice(1) })).toEqual(['three']);
	});
});

describe('MA-477: with amounts hidden, and with no line', () => {
	it.each(pages)('MA-477 AC5: $name holds no amount, in print or in what is heard', ({ page }) => {
		for (const month of [0, Math.min(41, page.months.length - 1)]) {
			const h = at(page, { month, hidden: true }).replace(/£1 = [₹$€][\d.,]+/g, '');
			expect(h).not.toMatch(/[£₹$€]\s?-?\d/);
			// nor how long one is, which would say how large
			const lengths = [...h.matchAll(/--n: ?(\d+)/g)].map((m) => Number(m[1]));
			expect(lengths).toEqual(['£••••', '£••••'.repeat(3), '£••••'.repeat(2)].map((dots) => dots.length));
			if (page.line) expect(attr(one(h, 'line').tag, 'aria-valuetext')).toMatch(/\. Amounts are hidden\.$/);
		}
	});

	it('MA-477 AC6: nothing that ends, and nothing owed, say so in words with the way to Debts, and no month to pick', () => {
		for (const [name, words] of [
			['nothing-ends', pageOf('nothing-ends').staysText],
			['nothing-owed', pageOf('nothing-owed').noneText]
		] as const) {
			const h = at(pageOf(name));
			expect(h).toContain(words);
			expect(h).toContain('href="/debts"');
			for (const id of ['line', 'month', 'earlier', 'later', 'loanEnd', 'today']) expect(all(h, id)).toHaveLength(0);
			expect(one(h, 'owed').text).toBe(written(pageOf(name).months[0]?.owed ?? expect.fail()));
		}
		expect(at(pageOf('nothing-owed'))).not.toMatch(/hm-split|hm-share/);
	});
});

describe('MA-477: the small bar', () => {
	it('MA-477 AC3: it is not shown until the panel has scrolled away, whatever month is kept', () => {
		for (const month of [0, 41]) {
			const tag = /<div class="hm-dock[^>]*>/.exec(at(pageOf('board'), { month }))?.[0] ?? '';
			expect(attr(tag, 'data-testid')).toBe('mp.home.dock');
			expect((attr(tag, 'class') ?? '').split(' ')).not.toContain('on');
		}
	});
});
