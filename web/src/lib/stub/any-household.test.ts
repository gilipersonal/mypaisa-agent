/** MA-378 AC3: the stub runs on any household. Every record read the wealth seam answers (Home's overview and its two
 * chart cards, Assets, Debts and each record's sheet) runs on household-v5, the default since MA-380, and on household-v5
 * with a v5 set laid over it as `pnpm dev:local` lays the owner's, with nothing thrown. On v5 each view, the household's and each member's, in
 * pounds and in rupees, adds up to v5's own `totals`: shares followed, a joint holder weighing 0, thirds as thirds and
 * stale records left out. Each check is a function that returns what it misses, run on v5 (nothing) and on a mutated
 * copy (the miss it names), so a check that sees nothing fails (lessons 3 and 16). */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { NO_FILTERS } from '#lib/wealth/records.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import {
	ASSET_KINDS_V5,
	DEBT_KINDS_V5,
	StubHousehold,
	assertV5,
	linkedIds,
	overlayRecords,
	v5Figures,
	type FigureSet,
	type HouseholdV5
} from './household.ts';
import { V5, expectAt, v5Copy as freshCopy } from './oracle.ts';
import { KIND_WORD, kindWord } from './record-parts.ts';
import { StubWealthSource } from './source.ts';
import { HOUSEHOLD, liquidityOf, totals, weight } from './sums.ts';

const CURRENCIES: readonly DisplayCurrency[] = ['GBP', 'INR'];

/** A copy of household-v5 to mutate, read as v5 again. */
const v5Copy = (change: (raw: HouseholdV5) => void): HouseholdV5 => {
	const raw = freshCopy();
	change(raw);
	return assertV5(raw);
};

const asset = (set: HouseholdV5, id: string) => {
	const found = set.assets.find((a) => a.id === id);
	if (!found) throw new Error(`No asset ${id} in the set.`);
	return found;
};

const debt = (set: HouseholdV5, id: string) => {
	const found = set.debts.find((d) => d.id === id);
	if (!found) throw new Error(`No debt ${id} in the set.`);
	return found;
};

/** The fields every record must hold; the rest a household's own file may leave out. */
const ASSET_NEEDS = ['id', 'kind', 'name', 'country', 'ccy', 'owners', 'value', 'liquidity'] as const;
const DEBT_NEEDS = ['id', 'kind', 'name', 'country', 'ccy', 'owners', 'balance', 'autopay'] as const;

/** A record with only the named fields. */
function pick<T extends object>(record: T, keys: readonly string[]): T {
	return Object.fromEntries(Object.entries(record).filter(([k]) => keys.includes(k))) as T;
}

/** The two ways the stub must run. */
const WAYS: readonly [string, () => FigureSet][] = [
	['household-v5', () => v5Figures(V5)],
	['household-v5 with a v5 set laid over it', () => overlayRecords(v5Figures(V5), V5)]
];

/** Runs every record read on a figure set, every view in both currencies and every record's sheet, and returns what
 * threw or opened as Not found. */
async function readsThatFail(set: FigureSet): Promise<string[]> {
	const h = new StubHousehold({ figures: set });
	const source = new StubWealthSource(h);
	const fails: string[] = [];
	const run = async (what: string, read: () => Promise<unknown>) => {
		try {
			await read();
		} catch (e) {
			fails.push(`${what}: ${e instanceof Error ? e.message : String(e)}`);
		}
	};
	for (const view of [HOUSEHOLD, ...h.members.map((m) => m.id)]) {
		for (const c of CURRENCIES) {
			await run(`overview ${view} ${c}`, () => source.overview(view, c));
			await run(`ownOwe ${view} ${c}`, () => source.ownOwe(view, c));
			await run(`investedOwed ${view} ${c}`, () => source.investedOwed(view, c));
			await run(`assets ${view} ${c}`, () => source.assets(view, c, NO_FILTERS));
			await run(`debts ${view} ${c}`, () => source.debts(view, c));
		}
	}
	for (const a of set.assets) {
		for (const c of CURRENCIES) {
			await run(`asset ${a.id} ${c}`, async () => {
				const sheet = await source.asset(a.id, c);
				if (sheet.missing) throw new Error('opened as Not found');
			});
		}
	}
	for (const d of set.debts) {
		for (const c of CURRENCIES) {
			await run(`debt ${d.id} ${c}`, async () => {
				const sheet = await source.debt(d.id, c);
				if (sheet.missing) throw new Error('opened as Not found');
			});
		}
	}
	return fails;
}

/** What each view of the household shows against v5's `totals`, in pounds and in rupees: Home's net worth, what is owned
 * and owed on its ring, and the Assets and Debts totals. A sum is rounded once, so each may be a unit off; Home's rupee
 * net worth is its pound figure converted, so it may be up to a pound off. */
async function missesTotals(v5: HouseholdV5, set: FigureSet): Promise<string[]> {
	const h = new StubHousehold({ figures: set });
	const source = new StubWealthSource(h);
	const rate = v5.fx.rates.GBPINR;
	const misses: string[] = [];
	const views = [HOUSEHOLD, ...v5.members.map((m) => m.id)];
	for (const view of views) {
		const t = view === HOUSEHOLD ? v5.totals.by_ccy : v5.totals.by_member[view];
		if (!t) {
			misses.push(`${view}: no totals`);
			continue;
		}
		for (const c of CURRENCIES) {
			const inC = (k: 'own' | 'owe' | 'net') => (c === 'GBP' ? t.GBP[k] + t.INR[k] / rate : t.GBP[k] * rate + t.INR[k]);
			const near = (what: string, got: string | undefined, want: number, within = 1) => {
				if (got === undefined || Math.abs(Number(got) - want) > within)
					misses.push(`${view} ${c} ${what}: shows ${String(got)}, the totals say ${want.toFixed(2)}`);
			};
			const overview = await source.overview(view, c);
			const ring = await source.ownOwe(view, c);
			const assets = await source.assets(view, c, NO_FILTERS);
			const debts = await source.debts(view, c);
			near('net worth', overview.hero.net?.amount, inC('net'), c === 'INR' ? rate : 1);
			near('own', ring.own.amount, inC('own'));
			near('owe', ring.owe.amount, inC('owe'));
			near('Assets total', assets.summary.hero.total.amount, inC('own'));
			near('Debts total', debts.summary.hero.total.amount, inC('owe'));
		}
	}
	return misses;
}

/** The kinds in a set with no word of their own for a record's sheet. */
function kindsWithoutWord(v5: HouseholdV5): string[] {
	const kinds = new Set([...v5.assets.map((a) => a.kind), ...v5.debts.map((d) => d.kind)]);
	return [...kinds].filter((k) => !(k in KIND_WORD));
}

/** Every id a `linked` names, anywhere in a set, that is no record of it. */
function linksThatMiss(v5: HouseholdV5): string[] {
	const ids = new Set([...v5.assets, ...v5.debts, ...v5.income, ...v5.plans].map((r) => r.id));
	const linked = [
		...v5.debts.map((d) => d.linked),
		...v5.income.map((i) => i.linked),
		...v5.plans.map((p) => p.linked),
		...v5.budget.months.flatMap((m) => m.lines.map((l) => l.linked))
	];
	return linked.flatMap((l) => linkedIds(l)).filter((id) => !ids.has(id));
}

describe('MA-378 AC3: every record read runs on any household', () => {
	for (const [name, set] of WAYS) {
		it(`MA-378 AC3: on ${name}, Home, Assets, Debts and every record's sheet read, in every view and both currencies`, async () => {
			expect(await readsThatFail(set())).toEqual([]);
		});
	}

	it('MA-378 AC3: the check bites on a read that throws', async () => {
		const set = v5Figures(V5);
		const broken = {
			...asset(V5, 'cash_1'),
			id: 'no_owners',
			owners: undefined
		} as unknown as (typeof set.assets)[number];
		const fails = await readsThatFail({ ...set, assets: [...set.assets, broken] });
		expect(fails.some((f) => f.startsWith('overview household GBP:'))).toBe(true);
		expect(fails.some((f) => f.startsWith('asset no_owners GBP:'))).toBe(true);
	});

	it('MA-378 AC3: a household whose records hold only the fields every record must have reads too', async () => {
		// The owner's own file (dev:local) may leave out any figure a record does not need: a bare record still reads.
		const bare = v5Copy((raw) => {
			raw.assets = raw.assets.map((a) => pick(a, ASSET_NEEDS));
			raw.debts = raw.debts.map((d) => pick(d, DEBT_NEEDS));
		});
		expect(bare.assets.every((a) => Object.keys(a).length <= ASSET_NEEDS.length)).toBe(true);
		expect(await readsThatFail(v5Figures(bare))).toEqual([]);
	});

	it('MA-380 AC1: household-v5 is the default, and Home reads the scenes’ net worth before the first record', async () => {
		const h = new StubHousehold();
		expect(h.figures).toEqual(v5Figures(V5));
		expect((await new StubWealthSource(h).overview(HOUSEHOLD, 'GBP')).hero.net?.amount).toBe(
			String(expectAt('start').net_gbp)
		);
		expect(h.staleAssets.map((a) => a.id)).toEqual(V5.assets.filter((a) => a.stale === true).map((a) => a.id));
	});
});

describe('MA-378 AC3: the sums follow household-v5’s own totals', () => {
	it('MA-378 AC3: each view, the household’s and each member’s, in pounds and rupees, adds up to v5’s totals', async () => {
		expect(await missesTotals(V5, v5Figures(V5))).toEqual([]);
		expect(await missesTotals(V5, overlayRecords(v5Figures(V5), V5))).toEqual([]);
	});

	it('MA-378 AC3: the default owner of v5 is its admin, and v5 takes its own clock and rate', () => {
		const h = new StubHousehold({ figures: v5Figures(V5) });
		expect(h.me).toBe(V5.members.find((m) => m.admin)?.id);
		expect(h.today).toBe(V5.clock.today);
		expect(h.fx).toBe(V5.fx.rates.GBPINR);
		expect(h.rates.perPound.INR).toBe(String(V5.fx.rates.GBPINR));
	});

	it('MA-378 AC3: a joint holder weighs 0: none of the record counts in their view, all of it in the owner’s', async () => {
		const joint = V5.assets.filter((a) => (a.joint_holders ?? []).length > 0);
		expect(joint.length).toBeGreaterThan(0);
		const h = new StubHousehold({ figures: v5Figures(V5) });
		const rowsOf = async (view: string) =>
			(await new StubWealthSource(h).assets(view, 'GBP', NO_FILTERS)).groups.flatMap((g) => g.rows.map((r) => r.id));
		for (const a of joint) {
			for (const holder of a.joint_holders ?? []) {
				expect(weight(a.owners, holder)).toBe(0);
				expect(await rowsOf(holder)).not.toContain(a.id);
			}
			expect(await rowsOf(a.owners[0]?.[0] ?? '')).toContain(a.id);
		}
	});

	it('MA-378 AC3: the check bites when a joint holder is counted as an owner', async () => {
		const counted = v5Copy((raw) => {
			const a = asset(raw, 'savings_account_3');
			(a as { owners: unknown }).owners = [
				['mani', 50],
				['akash', 50]
			];
		});
		const misses = await missesTotals(counted, v5Figures(counted));
		expect(misses.some((m) => m.startsWith('akash GBP own'))).toBe(true);
		expect(misses.some((m) => m.startsWith('mani GBP own'))).toBe(true);
	});

	it('MA-378 AC3: thirds are thirds: each owner’s share of the two Indian properties, and they add up to the whole', async () => {
		const h = new StubHousehold({ figures: v5Figures(V5) });
		for (const id of ['property_1', 'property_under_construction_1']) {
			const a = asset(V5, id);
			expect(a.owners.map(([m]) => m)).toEqual(['akash', 'mashu', 'mani']);
			expect(weight(a.owners, 'akash')).toBeCloseTo(0.3334, 10);
			expect(weight(a.owners, 'mashu')).toBeCloseTo(0.3333, 10);
			expect(weight(a.owners, 'mani')).toBeCloseTo(0.3333, 10);
			expect(a.owners.reduce((s, [, pc]) => s + pc, 0)).toBeCloseTo(100, 10);
		}
		// Mani owns no pounds, so her own view is her rupees alone, and her thirds are in it.
		const mine = await new StubWealthSource(h).ownOwe('mani', 'INR');
		expect(Number(mine.own.amount)).toBeCloseTo(V5.totals.by_member.mani?.INR.own ?? NaN, -1);
	});

	it('MA-378 AC3: the check bites when a third is read as a half', async () => {
		const halves = v5Copy((raw) => {
			(asset(raw, 'property_1') as { owners: unknown }).owners = [
				['akash', 50],
				['mashu', 50]
			];
		});
		const misses = await missesTotals(halves, v5Figures(halves));
		expect(misses.some((m) => m.startsWith('mani INR own'))).toBe(true);
	});

	it('MA-378 AC3: stale records are left out of every list and total, and their sheets still open', async () => {
		const h = new StubHousehold({ figures: v5Figures(V5) });
		const stale = V5.totals.stale_ids;
		expect(stale.length).toBeGreaterThan(0);
		expect([...h.staleAssets, ...h.staleDebts].map((r) => r.id).sort()).toEqual([...stale].sort());
		expect([...h.assets, ...h.debts].map((r) => r.id).sort()).toEqual([...V5.totals.counted_ids].sort());
		const source = new StubWealthSource(h);
		const rows = (await source.assets(HOUSEHOLD, 'GBP', NO_FILTERS)).groups.flatMap((g) => g.rows.map((r) => r.id));
		for (const id of stale) {
			expect(rows).not.toContain(id);
			const sheet = await source.asset(id, 'GBP');
			expect(sheet.missing).toBeUndefined();
			expect(sheet.title).toBe(asset(V5, id).name);
		}
	});

	it('MA-378 AC3: a stale debt is left out too, and its sheet still opens', async () => {
		const set = v5Copy((raw) => {
			debt(raw, 'bnpl_1').stale = true;
		});
		const h = new StubHousehold({ figures: v5Figures(set) });
		expect(h.debts.map((d) => d.id)).not.toContain('bnpl_1');
		expect(h.staleDebts.map((d) => d.id)).toEqual(['bnpl_1']);
		expect((await new StubWealthSource(h).debt('bnpl_1', 'INR')).missing).toBeUndefined();
	});

	it('MA-378 AC3: the check bites when a stale record is counted', async () => {
		const counted = v5Copy((raw) => {
			asset(raw, 'fixed_deposit_10').stale = false;
		});
		const misses = await missesTotals(counted, v5Figures(counted));
		expect(misses.some((m) => m.startsWith('household INR own'))).toBe(true);
	});
});

describe('MA-378 AC3: household-v5’s records read as their kinds', () => {
	it('MA-378 AC3: a matured deposit counts as liquid, and its sheet says it has matured', async () => {
		const matured = V5.assets.filter((a) => a.liquidity === 'matured');
		expect(matured.length).toBeGreaterThan(0);
		for (const a of matured) expect(liquidityOf(a)).toBe('liquid');
		const sheet = await new StubWealthSource(new StubHousehold({ figures: v5Figures(V5) })).asset(
			matured[0]?.id ?? '',
			'GBP'
		);
		expect(sheet.chips).toContainEqual({ tone: 'liquid', icon: 'droplet', text: 'Matured' });
	});

	it('MA-378 AC3: a matured deposit, once counted, adds to what is liquid, and a locked one does not', () => {
		const liquidWith = (liquidity: string) => {
			const set = v5Copy((raw) => {
				const a = asset(raw, 'fixed_deposit_10');
				a.stale = false;
				a.liquidity = liquidity;
			});
			return totals(new StubHousehold({ figures: v5Figures(set) }), HOUSEHOLD);
		};
		const before = totals(new StubHousehold({ figures: v5Figures(V5) }), HOUSEHOLD);
		const value = asset(V5, 'fixed_deposit_10').value / V5.fx.rates.GBPINR;
		const matured = liquidWith('matured');
		expect(matured.nLiquid).toBe(before.nLiquid + 1);
		expect(Math.abs(matured.liquid - before.liquid - value)).toBeLessThanOrEqual(1);
		const locked = liquidWith('locked');
		expect(locked.nLiquid).toBe(before.nLiquid);
		expect(Math.abs(locked.liquid - before.liquid)).toBeLessThanOrEqual(1);
	});

	it('MA-378 AC3: every kind in household-v5 has its own word on a record’s sheet', () => {
		expect(kindsWithoutWord(V5)).toEqual([]);
		for (const kind of [...ASSET_KINDS_V5, ...DEBT_KINDS_V5]) expect(KIND_WORD[kind]).toBeTruthy();
		expect(kindWord('property_under_construction')).toBe('Flat being built');
		expect(kindWord('bnpl')).toBe('Buy now, pay later');
	});

	it('MA-378 AC3: the check bites on a kind with no word', () => {
		const odd = v5Copy((raw) => {
			asset(raw, 'cash_1').kind = 'gold_bond';
		});
		expect(kindsWithoutWord(odd)).toEqual(['gold_bond']);
	});

	it('MA-378 AC3: a linked naming several records, separated by commas, resolves to each of them', () => {
		expect(linkedIds('personal_loan_1, personal_loan_2')).toEqual(['personal_loan_1', 'personal_loan_2']);
		expect(linkedIds('property_1')).toEqual(['property_1']);
		expect(linkedIds(undefined)).toEqual([]);
		expect(linkedIds(' , ')).toEqual([]);
		const several = [
			...V5.plans.map((p) => p.linked),
			...V5.budget.months.flatMap((m) => m.lines.map((l) => l.linked))
		];
		expect(several.some((l) => (l ?? '').includes(','))).toBe(true);
		expect(linksThatMiss(V5)).toEqual([]);
	});

	it('MA-378 AC3: the check bites on a linked id that is no record', () => {
		const broken = v5Copy((raw) => {
			const line = raw.budget.months[0]?.lines.find((l) => (l.linked ?? '').includes(','));
			if (!line) throw new Error('No line links several records.');
			(line as { linked: string }).linked = 'personal_loan_1, personal_loan_9';
		});
		expect(linksThatMiss(broken)).toEqual(['personal_loan_9']);
	});

	it('MA-378 AC3: a loan linked to several properties shows on each of their sheets', async () => {
		const set = v5Copy((raw) => {
			debt(raw, 'home_loan_1').linked = 'property_2, property_1';
		});
		const source = new StubWealthSource(new StubHousehold({ figures: v5Figures(set) }));
		const owed = async (id: string) =>
			(await source.asset(id, 'INR')).sections
				.flatMap((s) => (s.kind === 'stats' ? s.stats : []))
				.find((s) => s.id === 'mortgage')?.fig?.amount;
		const balance = String(debt(V5, 'home_loan_1').balance);
		expect(await owed('property_1')).toBe(balance);
		expect(await owed('property_2')).toBe(balance);
		expect((await source.debt('home_loan_1', 'INR')).sub).toMatch(/^On /);
	});
});

describe('MA-378 AC3: the stub’s copy of household-v5', () => {
	it('MA-378 AC3: is byte for byte the design figure set', () => {
		const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)));
		expect(read('./household-v5.json').equals(read('../../../../docs/design/figures/household-v5.json'))).toBe(true);
	});
});
