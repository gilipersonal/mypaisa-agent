// MA-497: every Home the backend writes, drawn as the turning islands: what is said of it, what a hidden amount and a
// viewer's copy leave, and what the picture is told at a month.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { homeSeam } from '#lib/api/wealth-api.ts';
import type { HomeLoan, HomeMonths } from '#lib/wealth/home.ts';
import { Glide, GLIDE_MS } from './glide.svelte.ts';
import HomeIslesCase from './HomeIslesCase.svelte';
import HomeWait from './HomeWait.svelte';
import { islesFrom } from './made-up.ts';
import {
	endsOf,
	loansTold,
	namesOf,
	nextEnd,
	oweTitle,
	partId,
	partOf,
	poseAt,
	restOf,
	tellOf,
	wayOf,
	yearsOf
} from './sky.ts';
import { platesOf } from './stones.ts';

const GOLDEN = fileURLToPath(new URL('../../../../../../backend/tests/golden/home-page/', import.meta.url));
const ROUTES = fileURLToPath(new URL('../../../../routes/', import.meta.url));
const pages = readdirSync(GOLDEN)
	.filter((f) => f.endsWith('.json'))
	.flatMap((f) => {
		const read = homeSeam(JSON.parse(readFileSync(`${GOLDEN}${f}`, 'utf8')) as components['schemas']['Home']);
		return read.page ? [{ name: f.slice(0, -5), page: read.page, masked: read.masked === true }] : [];
	});
const pageOf = (name: string): HomeMonths => {
	const page = pages.find((p) => p.name === name)?.page;
	if (!page) throw new Error(`no golden ${name}`);
	return page;
};
const v5 = pageOf('v5.akash.household.GBP');
const isles = islesFrom(v5);

type Case = Partial<{ month: number; part: string; hidden: boolean; show: string; width: number; masked: boolean }>;
const draw = (page: HomeMonths, { masked = false, ...props }: Case = {}): string =>
	render(HomeIslesCase, { props: { page, isles: islesFrom(page, masked), ...props } }).body;
const wide = (page: HomeMonths, props: Case = {}): string => {
	vi.stubGlobal('window', { innerWidth: 1440 });
	const h = draw(page, props);
	vi.unstubAllGlobals();
	return h;
};
const words = (h: string) =>
	h
		.split(/<[^<>]*>/)
		.join(' ')
		.replace(/\s+/g, ' ');
const BROKEN = /undefined|NaN|\[object|Infinity/;

describe('MA-497: with the islands the api sent', () => {
	it.each(pages.flatMap(({ name, page }) => (page.isles ? [{ name, page, own: page.isles }] : [])))(
		'MA-497: $name says every island and what part of it all it is, whole, and no amount when hidden',
		({ page, own }) => {
			const drawIt = (props: Case = {}) => render(HomeIslesCase, { props: { page, isles: own, ...props } }).body;
			const said = words(drawIt());
			expect(said).not.toMatch(BROKEN);
			for (const isle of own.kinds) expect(said).toContain(isle.label);
			// it leads with total wealth, then what is owed of it, as Home did before the islands (MA-477 AC1)
			expect(said.indexOf(page.total.label)).toBeGreaterThanOrEqual(0);
			if (page.debt !== 'none') expect(said.indexOf(page.total.label)).toBeLessThan(said.indexOf('Owed'));
			for (const s of page.total.stats) expect(said).toContain(s.label);
			expect(words(drawIt({ hidden: true }))).not.toMatch(/[£₹$€]\s?\d/);
		}
	);
	it('MA-497: every household with something on record has them, but for a viewer nobody shares with', () => {
		expect(pages.filter((p) => p.page.picks.length > 0 && !p.page.isles).map((p) => p.name)).toEqual(['viewer']);
	});
});

describe('MA-497: every made-up Home, drawn as islands', () => {
	it('MA-497: there are households to draw, a viewer’s among them', () => {
		expect(pages.length).toBeGreaterThan(8);
		expect(pages.some((p) => p.masked)).toBe(true);
	});

	it.each(pages.filter((p) => p.page.picks.length > 0))(
		'MA-497: $name on a phone and on a wide page, whole and hidden',
		({ page, masked }) => {
			for (const h of [
				draw(page, { masked }),
				wide(page, { masked }),
				draw(page, { month: page.months.length - 1, masked })
			])
				expect(words(h)).not.toMatch(BROKEN);
			const hidden = draw(page, { hidden: true, masked: true });
			expect(hidden.replace(/£1 = [₹$€][\d.,]+/g, '')).not.toMatch(/[£₹$€]\s?\d/);
		}
	);

	it('MA-497: the total, what is ours and what is owed, the sums and the tabs are all there', () => {
		const h = words(draw(v5));
		for (const said of [
			'Total wealth',
			'Ours 73%',
			'Owed 27%',
			'Ready to spend',
			'At maturity',
			'Still to come',
			'What we owe'
		])
			expect(h).toContain(said);
		expect(h).toContain('9 loans, the last gone Oct 2045');
		expect([...draw(v5).matchAll(/role="tab"/g)]).toHaveLength(5);
	});

	it('MA-497: the total leads in the currency picked, with another beside it', () => {
		const rupees = draw(pageOf('v5.akash.household.INR'));
		const total = /data-testid="mp\.home\.total"[\s\S]*?<\/div>/.exec(rupees)?.[0] ?? '';
		expect(words(total)).toContain('₹12,98,50,155');
		expect(words(rupees)).toContain('£1.18m');
		expect(words(draw(v5))).toContain('₹12.99 Cr');
	});

	it('MA-497: what pays out keeps its calendar leaves (MA-481), on a phone in the sheet and on a wide page below', () => {
		expect(draw(v5)).toContain('hm-days');
		expect(wide(v5)).toContain('hm-days');
		expect(wide(v5)).toContain('hi-below');
		expect(draw(v5)).not.toContain('hi-below');
	});

	it('MA-497: a member picked is their own part everywhere, with a way back to the whole', () => {
		const h = draw(v5, { part: 'member:mashu' });
		expect(words(h)).toContain('What Mashu owns');
		expect(words(h)).toContain('of what Mashu owns');
		expect(h).toContain('aria-label="Show all that is owned"');
		expect(h).toMatch(/aria-pressed="true"[^>]*>(?:<!--[^>]*-->)*\s*<span class="hi-nm">Mashu/);
		// a loan is nobody's part, so no stone wears its name
		expect(h).not.toContain('data-plate="mortgage"');
		expect(words(draw(v5, { part: 'country:IN' }))).toContain('of what');
	});

	it('MA-497: with amounts hidden no bar is drawn, for a length gives an amount away', () => {
		expect(draw(v5)).toContain('hi-bar');
		expect(draw(v5, { hidden: true })).not.toContain('hi-bar');
		expect(draw(v5, { masked: true })).not.toContain('hi-bar');
	});

	it('MA-497: every link on it leads to a page there is', () => {
		const hrefs = [...wide(v5).matchAll(/ href="([^"]*)"/g)].map((m) => m[1] ?? '');
		expect(hrefs).toContain('/assets/kind/property');
		expect(existsSync(`${ROUTES}assets/kind`) || existsSync(`${ROUTES}(app)/assets/kind`)).toBe(true);
	});
});

describe('MA-497: the sun’s way', () => {
	it('MA-497: it is a slider over the months, that says the month in words', () => {
		const h = draw(v5, { show: 'sun', month: 3 });
		expect(h).toContain('role="slider"');
		expect(h).toContain('aria-valuemax="226"');
		expect(h).toContain('aria-valuenow="3"');
		expect(h).toMatch(/aria-valuetext="Mar 2027: owed £[\d,]+, net worth £[\d,]+"/);
		expect(h).toContain('aria-label="Back to today"');
		expect([...h.matchAll(/hi-nick/g)]).toHaveLength(endsOf(v5.loans).length);
		expect(draw(v5, { show: 'sun', month: 3, hidden: true })).toContain(
			'aria-valuetext="Mar 2027. Amounts are hidden."'
		);
	});

	it('MA-497: at today there is no way back, and at the last month nowhere to go on to', () => {
		expect(draw(v5, { show: 'sun' })).not.toContain('Back to today');
		const last = draw(v5, { show: 'sun', month: 226 });
		expect(last).toContain('aria-disabled="true"');
		expect(last).toContain('is paid off');
	});

	it('MA-497: it rises and sets inside the picture, highest in the middle, and wide it names the years', () => {
		const way = wayOf(390, false);
		expect([way.at(0).x, way.at(1).x]).toEqual([36, 354]);
		expect(way.at(0.5).y).toBeLessThan(way.at(0).y);
		expect(way.nick(0)).toMatch(/^M[-\d.]+ [-\d.]+L[-\d.]+ [-\d.]+$/);
		expect(wayOf(20, false).x1).toBeGreaterThan(wayOf(20, false).x0);
		expect(yearsOf(v5, wayOf(900, true)).map((y) => y.label)).toContain('2030');
		expect(yearsOf(v5, wayOf(300, true))).toEqual([]);
		expect(yearsOf({ ...v5, line: undefined } as unknown as HomeMonths, way)).toEqual([]);
		expect(words(draw(v5, { show: 'sun', width: 800 }))).toContain('2030');
	});
});

describe('MA-497: what goes when', () => {
	const ends = endsOf(v5.loans);
	it('MA-497: the months a loan goes, soonest first, two in one month together', () => {
		expect(ends.map((e) => e.at)).toEqual([...new Set(ends.map((e) => e.at))].sort((a, b) => a - b));
		expect(ends.find((e) => e.at === 9)?.loans).toHaveLength(2);
		expect(nextEnd(ends, 3)?.at).toBe(9);
		expect(nextEnd(ends, 226)).toBeUndefined();
	});
	it('MA-497: the names of one, two and more', () => {
		const of = (...names: string[]) => names.map((short) => ({ short }) as HomeLoan);
		expect(namesOf(of('Car'))).toBe('Car');
		expect(namesOf(of('Car', 'Home'))).toBe('Car and Home');
		expect(namesOf(of('Car', 'Home', 'Card', 'Phone'))).toBe('Car, Home and 2 more');
	});
	it('MA-497: the capsule tells what goes next, what has just gone, and that all is paid', () => {
		expect(tellOf(v5, ends, 0).words).toBe('Monzo Flex goes Mar 2027');
		expect(tellOf(v5, ends, 3)).toMatchObject({ words: 'Monzo Flex is paid off', next: { at: 9 } });
		expect(tellOf(v5, ends, 5).full).toMatch(/ and .* go Sep 2027$/);
		expect(tellOf(v5, ends, 9).full).toMatch(/ are paid off$/);
		expect(tellOf(v5, [], 0).words).toBe(v5.line?.clearText);
	});
	it('MA-497: names too long for the capsule are counted there, and all of them are still heard', () => {
		const two = (...names: string[]) => [
			{ at: 9, label: 'Sep 2027', loans: names.map((short) => ({ short }) as HomeLoan) }
		];
		expect(tellOf(v5, two('Lake View', 'Park Road'), 0).words).toBe('Lake View and Park Road go Sep 2027');
		const long = tellOf(v5, two('Lake View home loan', 'Park Road home loan'), 9);
		expect(long.words).toBe('2 loans are paid off');
		expect(long.full).toBe('Lake View home loan and Park Road home loan are paid off');
	});
	it('MA-497: with nothing owed, or no end worked out, it says so', () => {
		const bare = { ...v5, noneText: undefined, staysText: undefined, line: undefined } as unknown as HomeMonths;
		expect(restOf({ ...bare, debt: 'none' })).toBe('Nothing is owed');
		expect(restOf({ ...bare, debt: 'stays' })).toBe('No end worked out yet');
		expect(restOf(bare)).toBe('');
		expect(words(draw(pageOf('nothing-owed')))).toContain(restOf(pageOf('nothing-owed')));
	});
	it('MA-497: how many loans are left, and when the last goes', () => {
		expect(loansTold(v5.loans, 0)).toBe('9 loans, the last gone Oct 2045');
		expect(loansTold(v5.loans, 100)).toBe('1 loan, gone Oct 2045');
		expect(loansTold(v5.loans, 226)).toBe('every loan is paid off');
		expect(loansTold(v5.loans.slice(0, 1), 226)).toBe('it is paid off');
		const open = v5.loans.map((loan, i): HomeLoan => {
			if (i > 0) return loan;
			const { atMonth: _gone, ...stays } = loan;
			return stays;
		});
		expect(loansTold(open, 0)).toBe('9 loans');
	});
	it('MA-497: what is owed is called as what is owned is', () => {
		expect(oweTitle(v5)).toBe('What we owe');
		const [all, ...rest] = v5.picks;
		const called = (title: string) =>
			oweTitle({ ...v5, picks: all ? [{ ...all, own: { ...all.own, title } }, ...rest] : [] });
		expect(called('What Mani owns')).toBe('What Mani owes');
		expect(called('Everything')).toBe('What is owed');
	});
});

describe('MA-497: a month in the picture', () => {
	it('MA-497: today every stone is whole and no island rides higher', () => {
		const pose = poseAt(v5, isles, 0, false);
		expect(pose.at).toBe(0);
		expect(pose.lift?.property).toBe(0);
		for (const stone of isles.stones ?? []) expect(pose.stones[stone.id]).toBeCloseTo(stone.part);
	});
	it('MA-497: a stone shrinks by what is left of its loan and is gone on its day, and its island rises', () => {
		const pose = poseAt(v5, isles, 40, false);
		const left = v5.loans.find((l) => l.id === 'mortgage')?.left[40]?.share ?? 0;
		expect(pose.stones.mortgage).toBeCloseTo((isles.stones?.find((s) => s.id === 'mortgage')?.part ?? 0) * left);
		expect(pose.stones.home_loan_1).toBe(0);
		expect(pose.lift?.property).toBeGreaterThan(0);
		expect(poseAt(v5, isles, 226, false)).toMatchObject({ at: 1, lift: { property: 1 } });
	});
	it('MA-497: between two months it stands between them', () => {
		const [a, b, c] = [40, 40.5, 41].map((m) => poseAt(v5, isles, m, false).stones.mortgage ?? 0);
		expect(b).toBeCloseTo(((a ?? 0) + (c ?? 0)) / 2);
	});
	it('MA-497: hidden, a stone is whole until its day, then gone, so its size says nothing', () => {
		const even = islesFrom(v5, true);
		expect(poseAt(v5, even, 25, true).stones.mortgage).toBe(1);
		expect(poseAt(v5, even, 226, true).stones.mortgage).toBe(0);
	});
	it('MA-497: a stone with no loan of its own stays whole, and a page of one month stands at today', () => {
		const odd = { ...isles, stones: [{ ...(isles.stones?.[0] ?? {}), id: 'odd', part: 0.5 }] } as typeof isles;
		expect(poseAt({ ...v5, months: v5.months.slice(0, 1) }, odd, 0, false)).toMatchObject({
			at: 0,
			stones: { odd: 0.5 }
		});
	});
});

describe('MA-497: which stones wear their names', () => {
	const now = {
		page: v5,
		isles,
		ends: endsOf(v5.loans),
		at: 0,
		front: 'property' as const,
		wide: false,
		folded: false,
		part: false
	};
	const ids = (more: Partial<typeof now>) => platesOf({ ...now, ...more }).map((p) => p.loan.id);
	it('MA-497: the largest under the island in front and the next to go, and two more where there is room', () => {
		expect(ids({})).toEqual(['mortgage', 'bnpl_1']);
		expect(ids({ wide: true })).toHaveLength(4);
		expect(ids({ folded: true })).toEqual(['mortgage']);
	});
	it('MA-497: with another island in front only the next to go, and none for a member’s part or once all are paid', () => {
		expect(platesOf({ ...now, front: 'cash' }).map((p) => p.loan.id)).toEqual(['bnpl_1']);
		expect(ids({ part: true })).toEqual([]);
		expect(ids({ at: 226 })).toEqual([]);
	});
});

describe('MA-497: whose part', () => {
	it('MA-497: a pick’s id is the islands’ own without its kind', () => {
		expect([partId('member:akash'), partId('country:GB'), partId('kind:cash'), partId('all')]).toEqual([
			'akash',
			'GB',
			null,
			null
		]);
		expect(partOf(isles, 'akash')?.label).toBe('Akash');
		expect(partOf(isles, 'GB')?.label).toBe('United Kingdom');
		expect(partOf(isles, null)).toBeUndefined();
		expect(partOf(isles, 'nobody')).toBeUndefined();
	});
});

describe('MA-497: the loans over the page', () => {
	it('MA-497: every loan with what is left, its payment and its end, which leads to its month', () => {
		const h = draw(v5, { show: 'loans' });
		expect([...h.matchAll(/data-testid="mp\.home\.loan"/g)]).toHaveLength(v5.loans.length);
		expect(words(h)).toContain('a month');
		expect(words(h)).toContain('Ends Oct 2045');
		expect(h).toContain('send each piece to its loan');
		expect(words(draw(v5, { show: 'loans', month: 30 }))).toContain('Paid off');
	});
	it('MA-497: hidden, the bar of pieces is not drawn and no amount is left', () => {
		const h = draw(v5, { show: 'loans', hidden: true });
		expect(h).not.toContain('send each piece');
		expect(h).not.toMatch(/£\d/);
	});
	it('MA-497: one loan: what is left, its payment, its end, its part and what is repaid', () => {
		const h = words(draw(v5, { show: 'mortgage' }));
		for (const said of [
			'left to pay today',
			'£1,456',
			'Oct 2045',
			'69.9%',
			'Repaid so far',
			'13.0%',
			'It hangs under Property',
			'All 9 loans'
		])
			expect(h).toContain(said);
		expect(words(draw(v5, { show: 'mortgage', month: 40 }))).toContain('left in Apr 2030');
		const paid = words(draw(v5, { show: 'bnpl_1', month: 10 }));
		expect(paid).toContain('Paid off');
		expect(paid).not.toContain('hangs under');
		expect(words(draw(v5, { show: 'home_loan_1' }))).toContain('No payment on record');
	});
});

describe('MA-497: the month on its way', () => {
	function stage(reduced = false) {
		let step: ((t: number) => void) | undefined;
		const cancel = vi.fn(() => {
			step = undefined;
		});
		const glide = new Glide(0, () => ({
			reduced: () => reduced,
			frame: (s) => {
				step = s;
				return 1;
			},
			cancel
		}));
		return { glide, cancel, at: (t: number) => step?.(t) };
	}
	it('MA-497: it glides to a month pressed for, slow at both ends, and lands on it', () => {
		const { glide, at } = stage();
		glide.to(100, false);
		at(0);
		expect(glide.at).toBe(0);
		at(GLIDE_MS / 2);
		expect(glide.at).toBeCloseTo(50);
		at(GLIDE_MS * 0.9);
		expect(glide.at).toBeLessThan(100);
		at(GLIDE_MS);
		expect(glide.at).toBe(100);
	});
	it('MA-497: under a hand, one month along and under Reduce Motion it is there at once', () => {
		const { glide } = stage();
		glide.to(60, true);
		expect(glide.at).toBe(60);
		glide.to(61, false);
		expect(glide.at).toBe(61);
		const calm = stage(true).glide;
		calm.to(200, false);
		expect(calm.at).toBe(200);
	});
	it('MA-497: another month asked for on the way starts from where it is, and the same one does not start again', () => {
		const { glide, at, cancel } = stage();
		glide.to(100, false);
		at(0);
		at(GLIDE_MS / 2);
		glide.to(100, false);
		expect(cancel).not.toHaveBeenCalled();
		glide.to(0, false);
		expect(cancel).toHaveBeenCalledOnce();
		at(0);
		expect(glide.at).toBeCloseTo(50);
	});
});

describe('while the figures are read', () => {
	it('MA-497: the waiting sky says nothing, to an eye or a screen reader', () => {
		const { body } = render(HomeWait);
		expect(body).toContain('aria-hidden="true"');
		expect(words(body).trim()).toBe('');
	});
});
