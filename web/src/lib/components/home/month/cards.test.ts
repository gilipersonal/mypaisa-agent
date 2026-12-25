// MA-477: Home's five cards, drawn on the documents the backend writes (`backend/tests/golden/home-page/`), and the few
// places they work out for themselves. The page's own test draws every document; this one reads what each card says.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { homeSeam } from '#lib/api/wealth-api.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import type { HomeLoan, HomeMonths, HomePick, Payouts } from '#lib/wealth/home.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import { ROUND, arcsOf, beside, leftAt, paidBy, partName, slid } from './cards.ts';
import CardsCase from './CardsCase.svelte';

const GOLDEN = fileURLToPath(new URL('../../../../../../backend/tests/golden/home-page/', import.meta.url));
function golden(name: string): HomeMonths {
	const doc: unknown = JSON.parse(readFileSync(`${GOLDEN}${name}.json`, 'utf8'));
	const { page } = homeSeam(doc as components['schemas']['Home']);
	if (!page) throw new Error(`${name} has no page`);
	return page;
}
const board = golden('board');

/** Svelte's own marks taken out, until none is left. */
function clean(html: string): string {
	let out = html;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(/<!--[^>]*-->/g, '');
	}
	return out;
}
const text = (html: string) =>
	html
		.replace(/<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ')
		.replace(/ ([.,])/g, '$1')
		.trim();
interface Asked {
	month?: number;
	reading?: number;
	part?: string;
	hidden?: boolean;
}
const draw = (page: HomeMonths, asked: Asked = {}) => clean(render(CardsCase, { props: { page, ...asked } }).body);
/** One card, by its class. */
function card(html: string, name: string): string {
	const from = html.indexOf(`<section class="mp-card hm-c hm-${name}`);
	return from < 0 ? '' : html.slice(from, html.indexOf('</section>', from));
}
const money = (f: Fig) => `${f.pre ?? ''}${formatMoney(f.amount, f.currency, { whole: true })}${f.post ?? ''}`;
const count = (html: string, what: string) => html.split(what).length - 1;
function need<T>(x: T | undefined): T {
	if (x === undefined) throw new Error('the document has none');
	return x;
}
const whole = need(board.picks[0]);
const pay = need(board.payouts);
const pickOf = (id: string): HomePick => need(board.picks.find((p) => p.id === id));

describe('MA-477: what is left on each loan', () => {
	it('MA-477 AC3: today says what is owed and each loan’s own figure, payment and end', () => {
		const loans = card(draw(board), 'loans');
		const said = text(loans);
		expect(said).toContain(`${money(need(board.months[0]).owed)} today. A bar empties as its loan is paid.`);
		for (const l of board.loans) {
			expect(said).toContain(l.name);
			expect(said).toContain(money(need(l.left[0]).fig));
			expect(said).toContain(l.payment ? money(l.payment) : need(l.stays));
			expect(said).toContain(l.ends);
		}
		expect(loans).toContain('hm-bar thin');
	});

	it('MA-477 AC3: a loan is paid off from its own month on, not the month before', () => {
		const at = need(board.loans.find((l) => l.atMonth !== undefined && l.atMonth > 1)?.atMonth);
		const paid = (m: number) => count(text(card(draw(board, { month: m }), 'loans')), 'Paid off');
		const by = (m: number) => board.loans.filter((l) => l.atMonth !== undefined && l.atMonth <= m).length;
		expect([paid(at - 1), paid(at)]).toEqual([by(at - 1), by(at)]);
		expect(paid(at)).toBeGreaterThan(paid(at - 1));
		const month = need(board.months[at]);
		expect(text(card(draw(board, { month: at }), 'loans'))).toContain(
			`${money(month.owed)} left in ${month.label}, if every payment is made`
		);
	});

	it('MA-477 AC3: an end is a way to its month, pressed while the page is there; one with no month is words', () => {
		const loan = need(board.loans.find((l) => l.atMonth !== undefined));
		const words = `aria-label="${loan.ends}: see the page in ${need(board.months[need(loan.atMonth)]).label}"`;
		expect(card(draw(board), 'loans')).toContain(`${words} aria-pressed="false"`);
		expect(card(draw(board, { month: need(loan.atMonth) }), 'loans')).toContain(`${words} aria-pressed="true"`);
		const stays = need(board.loans.find((l) => l.atMonth === undefined));
		expect(card(draw(board), 'loans')).toContain(`<span class="hm-date">${stays.ends}</span>`);
	});

	it('MA-477 AC3: the bars follow a month being read directly, and settle on one kept', () => {
		expect(draw(board, { reading: 9 })).toContain('hm-direct');
		expect(draw(board, { month: 9 })).not.toContain('hm-direct');
		const a = draw(board, { reading: 9 }).replaceAll(' hm-direct', '');
		expect(text(card(a, 'loans'))).toBe(text(card(draw(board, { month: 9 }), 'loans')));
	});

	it('MA-477 AC6: past five loans, the first three and a way to the rest', () => {
		const loans = board.loans.flatMap((l): HomeLoan[] => [l, { ...l, id: `${l.id}-b` }]);
		const said = card(draw({ ...board, loans }), 'loans');
		expect(count(said, 'data-testid="mp.home.loan"')).toBe(3);
		expect(text(said)).toContain(`Show all ${String(loans.length)} loans`);
		expect(card(draw(board), 'loans')).not.toContain('Show all');
	});

	it('MA-477 AC6: when nothing ends, no bar is said to empty', () => {
		const page = golden('nothing-ends');
		const said = text(card(draw(page), 'loans'));
		expect(said).toContain(`${money(need(page.months[0]).owed)} owed today`);
		expect(said).not.toContain('empties');
	});

	it('MA-477 AC6: nothing owed leaves no loans card, and the grid closes up', () => {
		const html = draw(golden('nothing-owed'));
		expect(card(html, 'loans')).toBe('');
		expect(html).toContain('hm-g0');
		expect(draw(board)).not.toContain('hm-g0');
	});
});

describe('MA-477: what pays out', () => {
	const said = (page: HomeMonths, month = 0) => text(card(draw(page, { month }), 'pay'));
	const nth = (i: number) => need(pay.items[i]);

	it('MA-477 AC3: today is the five together, and each one’s own words', () => {
		const now = said(board);
		expect(now).toContain(`Paying out next Deposits ${money(pay.total)} from the next ${String(pay.items.length)} `);
		for (const p of pay.items) for (const w of [p.name, money(p.gets), p.whose, p.day]) expect(now).toContain(w);
		expect(now).not.toContain('paid out');
	});

	it('MA-477 AC3: a month ahead ticks what has paid, adds it up as the api does, and says what is next', () => {
		const at = need(nth(1).atMonth);
		const by = paidBy(pay, at);
		const now = said(board, at);
		expect(now).toContain(`Paying out by ${need(board.months[at]).label}`);
		expect(now).toContain(`${String(by.count)} paid, ${money(need(by.last).soFar)}. Next is ${need(by.next).day}`);
		expect(count(now, 'paid out')).toBe(by.count);
	});

	it('MA-477 AC3: before the first pays, it says when that is', () => {
		const later = { ...pay, items: pay.items.map((p) => ({ ...p, atMonth: 40 })) };
		expect(said({ ...board, payouts: later }, 3)).toContain(`Nothing yet. The first is ${nth(0).day}`);
	});

	it('MA-477 AC3: all paid says no others are listed only when none are', () => {
		const end = board.months.length - 1;
		const all = `${money(pay.total)}.`;
		const none = said({ ...board, payouts: { ...pay, more: 0 } }, end);
		expect(none).toContain(`All ${String(pay.items.length)} paid, ${all} No others listed yet`);
		const two = said({ ...board, payouts: { ...pay, more: 2 } }, end);
		expect(two).toContain(`These ${String(pay.items.length)} paid, ${all} 2 more in Assets`);
		expect(two).not.toContain('No others');
		expect(said({ ...board, payouts: { ...pay, more: 1 } }, end)).toContain('1 more in Assets');
	});

	it('MA-477 AC3: one is one, and a sum assured is no deposit', () => {
		const one: Payouts = { items: [nth(0)], total: nth(0).gets, more: 0 };
		expect(said({ ...board, payouts: one })).toContain('from the next deposit ');
		expect(said({ ...board, payouts: one }, board.months.length - 1)).toContain(`Paid, ${money(nth(0).soFar)}.`);
		const policy = { ...one, items: [{ ...nth(0), note: 'sum assured' }] };
		expect(said({ ...board, payouts: policy })).toContain('from the next payout ');
		expect(said({ ...board, payouts: policy })).toContain('· sum assured');
	});

	it('MA-477 AC3: a day with no month on the line is plain words', () => {
		const items = pay.items.map((p) => ({ ...p, atMonth: undefined })) as unknown as Payouts['items'];
		const html = card(draw({ ...board, payouts: { ...pay, items } }), 'pay');
		expect(html).not.toContain('hm-pill');
		expect(count(html, 'hm-date')).toBe(items.length);
	});
});

describe('MA-477: what is owned', () => {
	it('MA-477 AC4: the whole: every kind, member, country and the largest, with no Show all', () => {
		const html = draw(board);
		expect(text(card(html, 'own'))).toContain(`${whole.own.title} Assets ${money(whole.own.fig)} ${whole.own.note}`);
		for (const s of whole.own.kinds) expect(text(card(html, 'own'))).toContain(`${s.label} ${money(s.fig)} ${s.pct}`);
		for (const b of [...whole.whose.members, ...whole.whose.countries])
			expect(text(card(html, 'who'))).toContain(`${b.label} ${money(b.fig)} ${b.pct}`);
		for (const r of whole.largest.rows) {
			expect(card(html, 'top')).toContain(`href="${r.href}"`);
			expect(text(card(html, 'top'))).toContain(`${r.name} ${r.note} ${money(r.fig)}`);
		}
		expect(html).not.toContain('mp.home.showAll');
		expect(html).not.toContain('aria-pressed="true"');
	});

	it.each(board.picks.slice(1).map((p) => p.id))('MA-477 AC4: %s shows only that part, in all three cards', (id) => {
		const p = pickOf(id);
		const html = draw(board, { part: id });
		expect(text(card(html, 'own'))).toContain(p.own.title);
		expect(text(card(html, 'own'))).toContain(money(p.own.fig));
		expect(text(card(html, 'who'))).toContain(p.whose.sub);
		expect(text(card(html, 'top'))).toContain(p.largest.title);
		expect(count(card(html, 'top'), 'mp.home.largest')).toBe(p.largest.rows.length);
		expect(count(html, 'mp.home.showAll')).toBe(3);
		expect(count(html, 'aria-pressed="true"')).toBe(1);
		expect(count(card(html, 'own'), 'mp.home.kind')).toBe(whole.own.kinds.length);
		for (const s of p.own.kinds.filter((k) => k.share > 0))
			expect(text(card(html, 'own'))).toContain(`${s.label} ${money(s.fig)} ${s.pct}`);
		const bars = [...p.whose.members, ...p.whose.countries].filter((b) => b.share > 0);
		for (const b of bars) expect(text(card(html, 'who'))).toContain(`${b.label} ${money(b.fig)} ${b.pct}`);
	});

	it('MA-477 AC4: the bar picked is lit and its own group is dimmed, the other is not', () => {
		const id = need(whole.whose.members[0]).id;
		const html = card(draw(board, { part: id }), 'who');
		expect(count(html, 'hm-wr on')).toBe(1);
		expect(count(html, 'hm-wr dim')).toBe(whole.whose.members.length - 1);
	});

	it('MA-477 AC4: a member whose page the reader may not open has a plain bar: its share, and nothing to press', () => {
		const [me, other] = [need(whole.whose.members[0]), need(whole.whose.members[1])];
		const page = { ...board, picks: board.picks.filter((p) => p.id !== other.id) };
		const html = card(draw(page), 'who');
		expect(text(html)).toContain(`${other.label} ${money(other.fig)} ${other.pct}`);
		const bars = [...html.matchAll(/<(button|div)[^>]* class="hm-wr[^"]*"[^>]*>/g)];
		expect(bars.map((b) => b[1])).toEqual([
			...whole.whose.members.map((m) => (m.id === other.id ? 'div' : 'button')),
			...whole.whose.countries.map(() => 'button')
		]);
		// picked by a neighbour, it dims with its group; asked for by its id, the page stays whole
		expect(count(card(draw(page, { part: me.id }), 'who'), 'hm-wr dim')).toBe(whole.whose.members.length - 1);
		expect(draw(page, { part: other.id })).toBe(draw(page));
	});

	it('MA-477 AC4: a slice of the ring and its row are the same kind, so either picks it', () => {
		const own = card(draw(board), 'own');
		expect(count(own, 'mp.home.slice')).toBe(whole.own.kinds.length);
		expect(count(own, 'mp.home.kind')).toBe(whole.own.kinds.length);
	});

	it('MA-477 AC4: a kind picked links to its own page', () => {
		const p = need(board.picks.find((x) => x.id.startsWith('kind:')));
		expect(card(draw(board, { part: p.id }), 'own')).toContain(`href="${p.own.href}"`);
	});

	it('MA-477 AC6: one member’s view has no members, so the card says where it is', () => {
		const picks = [{ ...whole, whose: { ...whole.whose, members: [] } }];
		const said = text(card(draw({ ...board, picks }), 'who'));
		expect(said).toContain('Where it is');
		expect(said).not.toContain('By member');
		expect(draw({ ...board, picks })).toContain('hm-who solo');
		expect(draw(board)).not.toContain('hm-who solo');
	});

	it('MA-477 AC6: nothing owned leaves the loans alone', () => {
		const { payouts: _none, ...rest } = board;
		const html = draw({ ...rest, picks: [] });
		expect(['own', 'who', 'top', 'pay'].map((c) => card(html, c))).toEqual(['', '', '', '']);
		expect(html).toContain('hm-g1');
	});
});

describe('MA-477: every document and every way to look at it', () => {
	const NAMES = ['board', 'long-names', 'nothing-ends', 'nothing-owed', 'owes-more', 'viewer'];

	it.each(NAMES)('MA-477 AC5: %s leaves no amount with amounts hidden, at any month or part', (name) => {
		const page = golden(name);
		const last = page.months.length - 1;
		for (const month of [0, Math.min(6, last), last])
			for (const part of page.picks.map((p) => p.id)) {
				const html = draw(page, { month, part, hidden: true });
				expect(html).not.toMatch(/[£₹$€]\s?\d/);
				expect(html).toContain('aria-label="hidden"');
				expect(draw(page, { month, part })).not.toMatch(/NaN|undefined|Infinity|\[object/);
			}
	});

	it('MA-477 AC8: every loan, payout and row is named by a link to its record, long names whole in its title', () => {
		const page = golden('long-names');
		const html = draw(page);
		const rows = page.picks[0]?.largest.rows ?? [];
		for (const r of [...page.loans.slice(0, 3), ...(page.payouts?.items ?? []), ...rows]) {
			expect(html).toContain(`href="${r.href}"`);
			expect(html).toContain(`title="${r.name.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"`);
		}
	});

	it('MA-477 AC6: rupees are drawn with their lakhs and crores grouped', () => {
		const rupees = JSON.parse(JSON.stringify(board).replaceAll('"currency":"GBP"', '"currency":"INR"')) as HomeMonths;
		const f = need(rupees.picks[0]).own.fig;
		expect(text(card(draw(rupees), 'own'))).toContain(formatMoney(f.amount, 'INR', { whole: true }));
	});
});

describe('MA-477: what the cards work out', () => {
	const loan = need(board.loans.find((l) => l.atMonth !== undefined));

	it('MA-477 AC3: a loan has a figure up to its end, and one that stays has one at any month', () => {
		const end = need(loan.atMonth);
		expect(leftAt(loan, end - 1)).toBe(loan.left[end - 1]);
		expect(leftAt(loan, end)).toBeUndefined();
		const stays = need(board.loans.find((l) => l.atMonth === undefined));
		expect(leftAt(stays, 9999)).toBe(stays.left.at(-1));
	});

	it('MA-477 AC4: arcs follow one another round, a sliver still shows, and one kind alone closes the ring', () => {
		const arcs = arcsOf([
			{ id: 'a', share: 0.6 },
			{ id: 'b', share: 0 },
			{ id: 'c', share: 0.399 },
			{ id: 'd', share: 0.001 }
		]);
		expect(arcs.map((a) => Math.round(a.from))).toEqual([3, 603, 603, 1002]);
		expect(arcs.map((a) => Math.round(a.long))).toEqual([595, 0, 394, 3]);
		expect(arcsOf([{ id: 'a', share: 1 }])).toEqual([{ id: 'a', long: ROUND, from: 0 }]);
	});

	it('MA-477 AC3: a bar slides by its share, and an empty one is clear of its track', () => {
		expect([slid(1), slid(0.25), slid(0)]).toEqual(['translateX(0%)', 'translateX(-75%)', 'translateX(-102%)']);
	});

	it('MA-477 AC4: a part keeps every row of the whole, in the whole’s order', () => {
		const two = [
			{ id: 'a', share: 0.5 },
			{ id: 'b', share: 0.5 }
		];
		expect(beside(two, [{ id: 'b', share: 1 }]).map((x) => x.now?.share)).toEqual([undefined, 1]);
	});

	it('MA-477 AC4: a pick is named for a screen reader, and the whole has no name', () => {
		expect(partName(whole, need(whole.own.kinds[0]).id)).toBe(whole.own.kinds[0]?.label);
		expect(partName(whole, 'all')).toBeUndefined();
	});
});
