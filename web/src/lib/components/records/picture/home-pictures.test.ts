import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import type { LeavesEnv } from '#lib/components/home/month/leaves-motion.ts';
import Cases from './home-cases.svelte';
import {
	dayWords,
	factOf,
	partWord,
	saidShare,
	shareWords,
	slides,
	spokenFig,
	triedOf,
	whenSeen
} from './home-draw.ts';
import { flatSigns, loanBar, monthBoxes, polesOf, pressesOf, storeysOf, windowsOf } from './home-flat.ts';
import { frontOf, roofOf } from './home-front.ts';
import { beforeOf, levelsOf, signsOf, sizeOf } from './home-levels.ts';
import { BARE, FLAT, HOME, PLOT, SAVINGS, type Sampled } from './home-samples.ts';

type Draw = Sampled['picture']['draw'];
/** The record with some of its drawing changed; a key set to undefined is left out, as the api leaves it out. */
function having(sheet: Sampled, change: Partial<Record<string, unknown>>): Sampled {
	const draw = Object.fromEntries(
		Object.entries({ ...sheet.picture.draw, ...change }).filter(([, v]) => v !== undefined)
	);
	return { ...sheet, picture: { ...sheet.picture, draw: draw as unknown as Draw } };
}
/** Removes every match until none is left, so nothing a removal joins back together survives (CodeQL). */
function stripAll(s: string, pattern: RegExp): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, '');
	}
	return out;
}
const html = (sheet: Sampled, props: { lit?: string; tried?: number; masked?: boolean } = {}) =>
	stripAll(render(Cases, { props: { sheet, ...props } }).body, /<!--[^>]*-->/g);
/** What is read on it, tags gone. */
const words = (body: string) =>
	body
		.replace(/<[^>]*>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
const keys = (body: string) => [...body.matchAll(/data-key="([^"]+)"/g)].map((m) => m[1]);
const labels = (body: string) => [...body.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]);

describe('MA-489 1a: a finished home stands as high as its value', () => {
	it('names what is owned, owed and gained, whose it is, and each value it had', () => {
		const body = html(HOME);
		const read = words(body);
		for (const said of [
			'Owned 46.3%',
			'Mortgage 53.7%',
			'£84,000',
			'£328,000',
			'£371,000',
			'Akash',
			'Mashu',
			'Due again'
		])
			expect(read).toContain(said);
		expect(keys(body)).toEqual(['bought', 'value:1', 'owner:0', 'owner:1', 'own', 'loan']);
		expect(labels(body)).toContain('Akash’s half, £206,000');
	});

	it('reads a share in the api’s own words, never rounded the other way from its length', () => {
		const said = having(HOME, { owned: 0.4625, owed: 0.5375 });
		const told: Sampled = {
			...said,
			picture: { ...said.picture, says: [{ key: 'own', text: [{ text: ' is owned, 46.2% of the value.' }] }] }
		};
		expect(shareWords(0.4625)).toBe('46.3%');
		expect(words(html(told))).toContain('Owned 46.2%');
	});

	it('MA-489: says how much is owed when it is more than the home is worth, never 100% (R1-f303)', () => {
		const deep = (sheet: Sampled): Sampled => {
			const over = having(sheet, { owned: 0, owed: 1 });
			const says = [{ key: 'loan', text: [{ text: ' is owed, 148.7% of the value.' }], apart: true }];
			return { ...over, picture: { ...over.picture, says } };
		};
		expect(words(html(deep(HOME)))).toContain('Mortgage 148.7%');
		expect(labels(html(deep(HOME)))).toContain('The mortgage on it, 148.7% of the value');
		expect(words(html(deep(FLAT)))).toContain('Loan 148.7%');
		expect(labels(html(deep(FLAT)))).toContain('The loan on it, 148.7% of the value');
	});

	it('MA-489: two long names go to the foot of the house, clear of the words about its loan (R1-f308)', () => {
		const named = (...names: string[]) =>
			html(
				having(HOME, { owners: names.map((name) => ({ name, share: 0.5, fig: { amount: '1', currency: 'GBP' } })) })
			);
		const foot = (body: string) => [...body.matchAll(/hom-who[^>]*bottom: ([\d.]+)px/g)].map((m) => Number(m[1]));
		expect(foot(named('Venkatanarasimharajuvaripeta', 'Mashu'))).toEqual([6, 6]);
		for (const at of foot(named('Akash', 'Mashu'))) expect(at).toBeGreaterThan(40);
	});

	it('moves to the figure a What if tries, in amounts, and says a loss as one', () => {
		const low = words(html(HOME, { tried: 0 }));
		expect(low).toContain('Owned £90,600');
		expect(low).toContain('Mortgage £221,400');
		expect(low).toContain('▼ £16,000');
		expect(words(html(HOME, { tried: 4 }))).toContain('▲ £184,000');
	});

	it('says none of it is owned when the figure tried is under the loan', () => {
		const what = HOME.trail?.whatIf;
		if (!what) throw new Error('the sample has a What if');
		const under = {
			say: {},
			outs: [{ label: 'Owed above its value', fig: { amount: '9', currency: 'GBP' as const }, up: false, key: 'own' }],
			heights: [0.4, 0]
		};
		const sheet: Sampled = {
			...HOME,
			trail: { title: '', whatIf: { ...what, stops: [under, ...what.stops.slice(1)] } }
		};
		expect(words(html(sheet, { tried: 0 }))).toContain('Owned none of it');
	});

	it('calls what is owed what the figures round it call it', () => {
		const facts = [{ id: 'loan', label: 'Loan on it', lights: ['loan'] }];
		const body = html({ ...HOME, picture: { ...HOME.picture, facts } });
		expect(words(body)).toContain('Loan 53.7%');
		expect(body).not.toContain('ortgage');
	});

	it('draws one value and one owner with nothing invented beside them', () => {
		const body = html(PLOT);
		expect(words(body)).toBe('Akash Valued at ₹31,50,000 Valued 25 Nov 2026');
		expect(keys(body)).toEqual(['value']);
	});

	it.each(['own', 'loan', 'gain', 'bought', 'value', 'value:1', 'each', 'owner:1'])('changes when %s is lit', (lit) => {
		expect(html(HOME, { lit })).not.toBe(html(HOME));
	});
});

describe('MA-489 1a: a flat being built is solid as far as it is owned', () => {
	it('says what is owned and lent, what is drawn of the loan, and when it is handed over', () => {
		const body = html(FLAT);
		const read = words(body);
		for (const said of [
			'Owned 77.5%',
			'Loan 22.5%',
			'Sanctioned ₹63,00,000',
			'₹44,10,000 not drawn',
			'30% drawn',
			'29 months',
			'May 2029'
		])
			expect(read).toContain(said);
		expect(keys(body)).toEqual(
			expect.arrayContaining(['handover', 'owner:0', 'owner:1', 'owner:2', 'own', 'loan', 'drawn'])
		);
	});

	it('leaves out what is not on record', () => {
		const bare = words(
			html(
				having(FLAT, {
					owed: undefined,
					owned: undefined,
					drawn: undefined,
					handover: undefined,
					months: undefined,
					done: undefined
				})
			)
		);
		expect(bare).toBe('Akash Mashu Mani');
		expect(words(html(having(FLAT, { handover: '2029', months: undefined })))).not.toContain('months');
		expect(words(html(having(FLAT, { drawn: 1 })))).not.toContain('not drawn');
	});

	it('MA-489: counts the months to the handover in words that agree, and none once it is here (R1-f305)', () => {
		const away = (months: number) => labels(html(having(FLAT, { months }))).find((l) => l?.startsWith('Handover'));
		expect(away(2)).toBe('Handover May 2029, 2 months away');
		expect(away(1)).toBe('Handover May 2029, 1 month away');
		expect(away(0)).toBe('Handover May 2029');
	});

	it('moves what is owned to the figure tried, and the loan keeps its amount', () => {
		const read = words(html(FLAT, { tried: 4 }));
		expect(read).toContain('Owned ₹86,10,000');
		expect(read).toContain('Loan ₹18,90,000');
	});

	it.each(['own', 'loan', 'drawn', 'handover', 'done', 'value', 'each', 'owner:0'])('changes when %s is lit', (lit) => {
		expect(html(FLAT, { lit })).not.toBe(html(FLAT));
	});
});

describe('MA-489 1a: a record with one figure is its slice of what it belongs to', () => {
	it('draws its share, the others, each owner’s part and how old the figure is', () => {
		const body = html(SAVINGS);
		const read = words(body);
		for (const said of [
			'₹2,14,250',
			'30%',
			'₹1,50,000 in 3 others',
			'Mani’s half',
			'₹32,125',
			'Balance as of',
			'8 months ago',
			'Today'
		])
			expect(read).toContain(said);
		expect(keys(body)).toEqual(expect.arrayContaining(['share', 'rest', 'owner:0', 'owner:1', 'age']));
	});

	it('asks for each missing piece, with one button that opens the chat', () => {
		const body = html(BARE);
		expect(words(body)).toContain('Say what was put in, and when');
		expect(body.match(/Opens the chat/g)).toHaveLength(2);
		expect(keys(body)).toEqual(expect.arrayContaining(['from', 'ask:0', 'ask:1']));
	});

	it('MA-489: with a piece missing, a shared record is never called one owner’s (R1-f301)', () => {
		const { valueNote: _, ...bare } = BARE;
		const owners = ['Akash', 'Mashu'].map((name) => ({
			name,
			share: 0.5,
			fig: { amount: '98000', currency: 'INR' as const }
		}));
		const shared = having(bare, { owners });
		const facts = [
			{
				id: 'whose',
				label: 'Whose',
				text: 'Akash and Mashu, half each',
				lights: ['each', 'owner:0', 'owner:1', 'whose']
			}
		];
		const sheet = { ...shared, picture: { ...shared.picture, facts } };
		expect(words(html(sheet))).toContain('₹1,96,000 Akash and Mashu, half each');
		expect(words(html(sheet))).not.toContain('all of it');
		expect(html(sheet, { lit: 'each' }), 'the fact about whose it is lights the block').not.toBe(html(sheet));
		expect(words(html(bare))).toContain('all of it Mashu’s');
	});

	it('says so when nothing else is in the whole', () => {
		const read = words(html(having(SAVINGS, { share: 1, count: 1, others: undefined })));
		expect(read).toContain('100%');
		expect(read).not.toContain('others');
	});

	it.each(['share', 'rest', 'each', 'owner:1', 'age'])('changes when %s is lit', (lit) => {
		expect(html(SAVINGS, { lit })).not.toBe(html(SAVINGS));
	});
	it.each(['from', 'ask:1'])('changes when %s is lit', (lit) => {
		expect(html(BARE, { lit })).not.toBe(html(BARE));
	});
});

describe('MA-489 1a: with amounts hidden no picture gives one away', () => {
	it.each([
		['home', HOME, { owned: 0.1, owed: 0.9 }],
		['flat', FLAT, { owned: 0.1, owed: 0.9, drawn: 0.8 }],
		['slice', SAVINGS, { share: 0.9, count: 9 }],
		['slice with pieces', BARE, { share: 0.9, count: 9 }]
	] as const)('a %s shows and says no figure, and is drawn the same whatever its lengths are', (_, sheet, other) => {
		const body = html(sheet, { masked: true });
		const told = `${words(body)} ${labels(body).join(' ')}`;
		expect(told).not.toMatch(/[£₹]\s?\d|\d\s?%|\d others/);
		expect(html(having(sheet, other), { masked: true })).toBe(body);
	});

	it('draws a home the same height at every value it had, and tries nothing', () => {
		if (HOME.picture.draw.kind !== 'home') throw new Error('the sample is a home');
		const values = HOME.picture.draw.values.map((v, i) => ({ ...v, y: i === 0 ? 0.2 : v.y }));
		expect(html(having(HOME, { values }), { masked: true })).toBe(html(HOME, { masked: true }));
		expect(html(HOME, { masked: true, tried: 0 })).toBe(html(HOME, { masked: true }));
	});

	it('keeps the days', () => {
		expect(words(html(HOME, { masked: true }))).toContain('18 Jun 2021');
		expect(words(html(FLAT, { masked: true }))).toContain('29 months');
		expect(words(html(SAVINGS, { masked: true }))).toContain('8 months ago');
	});
});

describe('the words and openings the pictures share', () => {
	it('writes a share, a part and a day', () => {
		expect([0.3, 0.0002, 0, 1, 0.9996].map(shareWords)).toEqual(['30%', 'under 0.1%', '0%', '100%', 'over 99.9%']);
		expect([0.5, 0.3334, 0.25, 0.4].map(partWord)).toEqual(['half', 'third', 'quarter', 'part']);
		expect(dayWords('Fri 18 Jun 2021')).toBe('18 Jun 2021');
		expect(dayWords('Fri 18 Jun 2021', true)).toBe('Jun 2021');
		expect(dayWords('2029', true)).toBe('2029');
		expect(spokenFig({ amount: '12.50', currency: 'GBP' }, false)).toBe('£12.50');
		expect(spokenFig({ amount: '12.50', currency: 'GBP' }, true)).toBe('hidden');
	});

	it('takes the api’s percentage only when it is this part’s', () => {
		expect(saidShare(HOME, 'own', 0.463)).toBe('46.3%');
		const sheet: Sampled = {
			...HOME,
			picture: { ...HOME.picture, says: [{ key: 'own', text: [{ text: 'up 12% this year' }] }] }
		};
		expect(saidShare(sheet, 'own', 0.463)).toBe('46.3%');
		const { picture: _, ...none } = HOME;
		expect(saidShare(none, 'own', 0.463)).toBe('46.3%');
	});

	it('MA-489: keeps the api’s “under” and “over”, so a little owed is never none (R1-f109)', () => {
		const text = [{ text: '414900 GBP is owned, over 99.9% of the value.' }];
		const sheet: Sampled = { ...HOME, picture: { ...HOME.picture, says: [{ key: 'own', text }] } };
		expect(saidShare(sheet, 'own', 0.99976)).toBe('over 99.9%');
	});

	it('slides an opening whose three moves add up to nothing', () => {
		const sum = (at: string[]) => at.reduce((n, t) => n + parseFloat(t.slice(t.indexOf('(') + 1)), 0);
		for (const up of [true, false])
			for (const [a, b] of [
				[0, 1],
				[0.2, 0.7],
				[0.9, 0.4],
				[-1, 2]
			] as const)
				expect(sum(slides(a, b, up))).toBeCloseTo(0);
		expect(slides(0.2, 0.7, false)).toEqual(['translateX(20%)', 'translateX(-50%)', 'translateX(30%)']);
		expect(slides(0, 0.7, true)[0]).toBe('translateY(30%)');
	});

	it('finds the fact that is first about a part, and what is tried by its key or its way', () => {
		expect(factOf(FLAT, 'drawn')?.id).toBe('sanctioned');
		expect(factOf(FLAT, 'nothing')).toBeUndefined();
		const fig = { amount: '1', currency: 'GBP' as const };
		const stop = {
			say: {},
			outs: [
				{ label: 'Equity', fig },
				{ label: 'Loss', fig, up: false }
			]
		};
		expect(triedOf(stop, 'own')?.label).toBe('Equity');
		expect(triedOf(stop, 'gain')?.label).toBe('Loss');
		expect(triedOf(undefined, 'own')).toBeUndefined();
	});
});

describe('a drawing arrives once, when it is seen', () => {
	const env = (over: Partial<LeavesEnv>): LeavesEnv =>
		({
			reduced: () => false,
			curtained: () => false,
			onLift: () => () => undefined,
			seen: () => () => undefined,
			...over
		}) as LeavesEnv;
	const node = {} as Element;

	it('never under Reduce Motion', () => {
		const seen = vi.fn(() => () => undefined);
		whenSeen(env({ reduced: () => true, seen }), node, () => undefined)();
		expect(seen).not.toHaveBeenCalled();
	});
	it('once it is on the screen, and stops watching when told', () => {
		const stop = vi.fn();
		const play = vi.fn();
		const off = whenSeen(env({ seen: (_, go) => (go(), stop) }), node, play);
		off();
		expect(play).toHaveBeenCalledOnce();
		expect(stop).toHaveBeenCalledOnce();
	});
	it('after what covers the page has gone', () => {
		let lift = (): void => undefined;
		const seen = vi.fn(() => () => undefined);
		whenSeen(
			env({ curtained: () => true, onLift: (go) => ((lift = go), () => undefined), seen }),
			node,
			() => undefined
		);
		expect(seen).not.toHaveBeenCalled();
		lift();
		expect(seen).toHaveBeenCalledOnce();
	});
});

describe('where a home stands', () => {
	const draw = HOME.picture.draw;
	if (draw.kind !== 'home') throw new Error('the sample is a home');
	const what = HOME.trail?.whatIf;
	const size = sizeOf(
		draw.values.map((v) => v.y),
		what,
		170,
		200
	);

	it('leaves room for the largest value drawn or tried', () => {
		expect(size.height).toBeLessThanOrEqual(200);
		expect(size.tall / size.height).toBeCloseTo(412 / 512, 1);
		expect(sizeOf([], undefined, 170, 200)).toEqual({ height: 170, tall: 170 });
		expect(sizeOf([0.5, 1], undefined, 170, 200)).toEqual({ height: 170, tall: 170 });
	});

	it('lays what is owed, owned and gained on one scale, at rest and tried', () => {
		const rest = levelsOf(draw, what, undefined, size);
		expect(rest.owed / rest.top).toBeCloseTo(0.537);
		expect(rest.paid / rest.top).toBeCloseTo(0.796);
		const most = levelsOf(draw, what, what?.stops[4], size);
		expect(most.top).toBeCloseTo(1, 1);
		expect(most.owed).toBeCloseTo(rest.owed, 2);
		const least = levelsOf(draw, what, what?.stops[0], size);
		expect(least.paid).toBe(least.top);
		// a slider that does not start from the record has no place on the drawing
		expect(levelsOf(draw, what && { ...what, real: false }, what?.stops[0], size)).toEqual(rest);
		expect(levelsOf({ ...draw, values: [] }, undefined, undefined, size).paid).toBeCloseTo(rest.top);
	});

	it('MA-489: draws the gain above all that was put in, where that is more than the price (R1-f105)', () => {
		const more = levelsOf({ ...draw, putY: 0.892 }, what, undefined, size);
		expect(more.paid / more.top).toBeCloseTo(0.892);
		expect(more.owed).toBe(levelsOf(draw, what, undefined, size).owed);
	});

	it('keeps the words off one another', () => {
		for (const [top, owed, paid] of [
			[1, 0.5, 0.8],
			[1, 0.95, 0.97],
			[1, 0, 0.6],
			[0.6, 0.55, 0.6],
			[1, 0.05, 0.9]
		] as const) {
			const at = signsOf({ top, owed, paid }, { height: 200, tall: 200 }, { roof: 34, tags: 43, lift: 4 });
			expect(at.gain - at.own).toBeGreaterThanOrEqual(27);
			if (owed > 0) expect(at.own).toBeGreaterThan(at.loan);
		}
	});

	it('keeps the first value and the latest ones that there is room for', () => {
		const five = [1, 2, 3, 4, 5].map((n) => ({
			day: String(n),
			label: String(n),
			fig: { amount: '1', currency: 'GBP' as const },
			y: 1
		}));
		expect(beforeOf(five, 4).map((b) => b.index)).toEqual([0, 1, 2, 3]);
		expect(beforeOf(five, 2).map((b) => b.index)).toEqual([0, 3]);
		expect(beforeOf(five.slice(0, 1), 2)).toEqual([]);
	});
});

describe('the front of a house', () => {
	const plan = { width: 300, height: 170, tall: 170, small: false, flat: false, door: 'side' } as const;
	const count = (front: ReturnType<typeof frontOf>, cls: string) => front.shapes.filter((s) => s.cls === cls).length;

	it('has a door where it is asked for, and no window on it or behind the words', () => {
		expect(count(frontOf(plan), 'door')).toBe(1);
		expect(count(frontOf({ ...plan, door: 'none' }), 'door')).toBe(0);
		const front = frontOf({ ...plan, flat: true, door: 'middle', near: 46, quiet: [0, 60, false] });
		const ground = front.shapes.filter((s) => s.cls === 'win' && s.y > 120);
		expect(ground.length).toBeGreaterThan(0);
		for (const w of ground) expect(w.x >= 46 && (w.x + w.w <= 135 || w.x >= 165)).toBe(true);
	});
	it('has fewer windows on a phone, none with a bare ground, and none over the height of an earlier value', () => {
		const all = count(frontOf(plan), 'win');
		expect(count(frontOf({ ...plan, bare: true }), 'win')).toBeLessThan(all);
		expect(count(frontOf({ ...plan, limit: 60 }), 'win')).toBeLessThan(all);
		expect(count(frontOf({ ...plan, width: 110, small: true, quiet: [35, 58, true] }), 'win')).toBeLessThan(all);
	});
	it('has a sloping roof with a chimney, or a flat one with a water tank, and neither on an earlier value', () => {
		const roof = { width: 300, height: 34, index: 0, count: 2, small: false, flat: false };
		expect(roofOf(roof).paths.map((p) => p.cls)).toEqual(['slate', 'pots', 'slate', 'tiles']);
		expect(roofOf({ ...roof, index: 1 }).paths).toHaveLength(4);
		expect(roofOf({ ...roof, count: 1, small: true }).paths).toHaveLength(4);
		expect(roofOf({ ...roof, index: 1, small: true }).paths).toHaveLength(4);
		expect(roofOf({ ...roof, plain: true }).paths).toHaveLength(1);
		expect(roofOf({ ...roof, flat: true }).paths.map((p) => p.cls)).toEqual(['slate', 'legs']);
		expect(roofOf({ ...roof, flat: true, small: true, plain: true }).paths.map((p) => p.cls)).toEqual(['slate']);
	});
});

describe('a flat’s floors, poles, loan and months', () => {
	it('gives each owner storeys by their share, and never none', () => {
		expect([1, 0.5, 0.333, 0.01].map(storeysOf)).toEqual([6, 3, 2, 1]);
		expect(windowsOf(2)).toHaveLength(60);
	});
	it('stands the poles over the top floor only, and leaves the lowest storey open', () => {
		expect(polesOf(2, 0.4, true, false).thick).toContain(' -40V');
		expect(polesOf(2, 0.4, false, true).thick).not.toContain(' -40V');
		expect(polesOf(2, 0.4, false, true).thin.length).toBeLessThan(polesOf(2, 0.4, false, false).thin.length);
		expect(polesOf(2, 0, true, false).thick).not.toContain('NaN');
	});
	it('MA-489: gives every owner 44 px to press, however little of it is theirs (R1-f307)', () => {
		for (const parts of [
			[6 / 7, 1 / 7],
			[1 / 7, 6 / 7],
			[1 / 7, 5 / 7, 1 / 7],
			[0.25, 0.25, 0.25, 0.25]
		]) {
			const tall = Math.max(126, parts.length * 44);
			const at = pressesOf(parts, 44 / tall);
			for (const { part } of at) expect(part * tall).toBeGreaterThan(43.99);
			at.slice(1).forEach(({ from }, i) => {
				expect(from).toBeCloseTo((at[i]?.from ?? 0) + (at[i]?.part ?? 0));
			});
			expect((at.at(-1)?.from ?? 0) + (at.at(-1)?.part ?? 0)).toBeCloseTo(1);
		}
		expect(pressesOf([0.5, 0.5], 0.3)).toEqual([
			{ from: 0, part: 0.5 },
			{ from: 0.5, part: 0.5 }
		]);
		const thin = html(
			having(FLAT, {
				owners: [
					{ name: 'Akash', share: 0.98, fig: { amount: '98', currency: 'INR' } },
					{ name: 'Mashu', share: 0.02, fig: { amount: '2', currency: 'INR' } }
				]
			})
		);
		const tall = Number(/--fl-h: ?([\d.]+)px/.exec(thin)?.[1]);
		const high = [...thin.matchAll(/\* ([\d.]+) \+ 2px\);z-index:5"[^>]*data-key="owner:/g)].map(
			(m) => Number(m[1]) * tall
		);
		expect(high).toHaveLength(2);
		for (const h of high) expect(h).toBeGreaterThan(43.99);
	});
	it('puts the loan under what it paid for, or across the whole width when it is larger than that', () => {
		expect(loanBar(0.225, 0.3).drawn).toBe(0.225);
		expect(loanBar(0.225, 0.3).sanctioned).toBeCloseTo(0.75);
		expect(loanBar(0.677, 0.324)).toEqual({ sanctioned: 1, drawn: 0.324 });
		expect(loanBar(0.5, 0)).toEqual({ sanctioned: 1, drawn: 0 });
	});
	it('counts the months, by year when they are many', () => {
		expect(monthBoxes(29)).toHaveLength(29);
		expect(monthBoxes(29).filter((b) => b.year)).toHaveLength(2);
		expect(monthBoxes(61)).toHaveLength(6);
		expect(monthBoxes(-1)).toEqual([]);
	});
	it('keeps both on a phone when the least value is tried', () => {
		const at = flatSigns(326, 0.0968, { tags: 83, half: 50 });
		expect(at.own - 50).toBeGreaterThanOrEqual(0);
		expect(at.loan - at.own).toBeGreaterThanOrEqual(100);
		expect(at.loan + 50).toBeLessThanOrEqual(326 - 83);
	});
	it.each([0.323, 0.775, 0.95, 0.5, 0.05])('keeps Owned and Loan apart with %s owned', (owned) => {
		for (const width of [326, 440, 700]) {
			const at = flatSigns(width, owned, { tags: 75, half: 37 });
			expect(at.loan - at.own).toBeGreaterThanOrEqual(74);
			expect(at.loan + 37).toBeLessThanOrEqual(width);
			expect(at.own - 37).toBeGreaterThanOrEqual(0);
		}
	});
});
