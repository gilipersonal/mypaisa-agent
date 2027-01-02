import { render } from 'svelte/server';
import { createRawSnippet } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import type { Isle, Isles } from '#lib/wealth/isles.ts';
import type { World } from '#lib/world/types.ts';
import Islands from './Islands.svelte';
import { PAD_MS, padMs, partsOf, steer, worldOf, type Pose, thingOf } from './islands.ts';

const kind = (id: Isle['id'], tone: Isle['tone'], part: number, things: Isle['things']): Isle => ({
	id,
	tone,
	label: id,
	count: '',
	fig: { amount: '1000', currency: 'GBP' },
	brief: '£1k',
	pct: '',
	part,
	changes: [],
	who: [],
	where: [],
	soon: [],
	href: '',
	things
});
const thing = (id: string, more: object = {}): Isle['things'][number] =>
	({ id, name: 'A name', part: 1, href: '', where: 'GB', ...more }) as Isle['things'][number];
const ISLES = {
	kinds: [
		kind('property', 'c1', 1, [thing('home', { what: 'flat', up: 0.2, down: 0.1, built: false })]),
		kind('deposits', 'c4', 0.2, [
			thing('jar', { where: 'IN', what: 'fixed_deposit', form: 'silver', pays: '2028-04-09', gone: 0.4, locked: true }),
			thing('pot')
		]),
		kind('cash', 'c5', 0.1, [])
	],
	stones: [
		{ id: 'mortgage', part: 0.3, on: 'property' },
		{ id: 'card', part: 0.01 }
	],
	members: [{ id: 'akash', label: 'Akash', kinds: [{ id: 'property', ofIsle: 0.5 }] }],
	places: [{ id: 'GB', label: 'United Kingdom', kinds: [{ id: 'cash', ofIsle: 1 }] }]
} as unknown as Isles;

describe('what the world is given', () => {
	const given = worldOf(ISLES);
	it('MA-497: lengths and days, and never a name or an amount', () => {
		expect(given.isles[0]).toEqual({
			id: 'property',
			tone: 'c1',
			label: 'property',
			part: 1,
			things: [{ id: 'home', part: 1, where: 'GB', what: 'flat', up: 0.2, down: 0.1, built: false }]
		});
		expect(given.isles[1]?.things).toEqual([
			{
				id: 'jar',
				part: 1,
				where: 'IN',
				what: 'fixed_deposit',
				form: 'silver',
				pays: '2028-04-09',
				gone: 0.4,
				locked: true
			},
			{ id: 'pot', part: 1, where: 'GB' }
		]);
		expect(given.stones).toEqual([
			{ id: 'mortgage', part: 0.3, on: 'property' },
			{ id: 'card', part: 0.01 }
		]);
		expect(JSON.stringify(given)).not.toMatch(/A name|1000|£/);
	});
	it('MA-503 R1-f404: a home being built is given how much of its loan is drawn, and nothing where nobody says', () => {
		const site = { what: 'building', built: false } as const;
		expect(thingOf(thing('site', { ...site, drawn: 0.6 }))).toMatchObject({ ...site, drawn: 0.6 });
		expect(thingOf(thing('site', { ...site, drawn: 0 }))).toHaveProperty('drawn', 0);
		expect(thingOf(thing('site', site))).not.toHaveProperty('drawn');
	});
	it('MA-503 R2-f403: the day the document was made for is the day its flags go by, and none is made up', () => {
		expect(worldOf({ ...ISLES, today: '2026-12-02' })).toHaveProperty('today', '2026-12-02');
		const { today: _today, ...older } = { ...ISLES, today: '2026-12-02' };
		expect(worldOf(older as Isles)).not.toHaveProperty('today');
	});
	it('MA-497: a household that owes nothing has no stones', () => {
		const { stones: _stones, ...rest } = ISLES;
		expect(worldOf(rest as Isles).stones).toEqual([]);
	});
	it('MA-497: a member or a country is a part of each island, none of it where they have nothing', () => {
		expect(partsOf(ISLES, 'akash')).toEqual({ property: 0.5, deposits: 0, cash: 0 });
		expect(partsOf(ISLES, 'GB')).toEqual({ property: 0, deposits: 0, cash: 1 });
		for (const nobody of [null, undefined, '', 'someone']) expect(partsOf(ISLES, nobody)).toBeNull();
	});
});

describe('what a changed prop asks of it', () => {
	const { isles } = worldOf(ISLES);
	const at = (front: Pose['front'], level: Pose['level'], one: string | null = null): Pose => ({
		front,
		level,
		thing: one
	});
	/** What is asked of a world standing at `from` when the page now says `to`. */
	const asked = (from: Pose, to: Pose, told = from): unknown[][] => {
		const calls: unknown[][] = [];
		const w = {
			front: from.front ?? null,
			level: from.level,
			thing: from.thing,
			near: vi.fn((x: unknown) => calls.push(['near', x])),
			go: vi.fn((x: unknown) => calls.push(['go', x]))
		} as unknown as World;
		const moved = steer(w, told, to, isles);
		expect(moved || calls.length === 0).toBe(true);
		return calls;
	};
	it('MA-497: what it was just told, or has just said, asks for nothing', () => {
		expect(asked(at('cash', 1), at('cash', 1))).toEqual([]);
		expect(asked(at('cash', 0), at(undefined, 0))).toEqual([]);
	});
	it('MA-497: another island is turned to, or gone near to', () => {
		expect(asked(at('property', 0), at('cash', 0))).toEqual([['go', 'cash']]);
		expect(asked(at('property', 0), at('cash', 1))).toEqual([['near', 'cash']]);
		expect(asked(at('property', 1), at('property', 0))).toEqual([['near', null]]);
		expect(asked(at('property', 1), at('cash', 0))).toEqual([
			['near', null],
			['go', 'cash']
		]);
	});
	it('MA-497: a thing is gone to on the island that has it, and left for its island', () => {
		expect(asked(at('property', 1), at('property', 1, 'pot'))).toEqual([['near', { kind: 'deposits', record: 'pot' }]]);
		expect(asked(at('deposits', 2, 'pot'), at('deposits', 2))).toEqual([['near', 'deposits']]);
		expect(asked(at('deposits', 2, 'pot'), at('deposits', 1, 'pot'))).toEqual([['near', 'deposits']]);
		expect(asked(at('property', 0), at('property', 2, 'nobody'))).toEqual([]);
	});
	it('MA-497: a sheet under a finger takes the picture with it, one that jumps lets it glide', () => {
		expect(padMs({ bottom: 100 }, { bottom: 112 })).toBe(0);
		expect(padMs({ bottom: 100 }, { bottom: 400 })).toBe(PAD_MS);
		expect(padMs({}, {})).toBe(0);
	});
});

describe('before anything is drawn', () => {
	it('MA-497: the picture is a named group with the page’s own marks in it, and no figure it can leak', () => {
		const marks = createRawSnippet<[{ at: (id: string) => unknown; arc: (t: number) => object; real: boolean }]>(
			(view) => ({
				render: () => `<p>${JSON.stringify([view().at('home'), view().arc(0.5), view().real])}</p>`
			})
		);
		const { body } = render(Islands, {
			props: { isles: ISLES, hidden: false, label: 'Five islands', children: marks }
		});
		expect(body).toContain('role="group"');
		expect(body).toContain('aria-label="Five islands"');
		expect(body).toContain('[null,{"x":0,"y":0},false]');
		expect(body).not.toContain('1000');
	});
});
