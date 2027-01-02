// MA-497 (3a): the island in front, the record near and what the records are kept to, on the made-up household.
import { beforeEach, describe, expect, it } from 'vitest';
import { TagView } from '../tags/view.svelte.ts';
import { forget, Front } from './front.svelte.ts';
import { pageOf } from './made-up.ts';

const page = pageOf();
const open = (at?: 'deposits' | 'cash') => {
	const tags = new TagView(() => page);
	return { tags, front: new Front(() => page, tags, at) };
};
beforeEach(forget);

describe('MA-497: what Assets’ islands show', () => {
	it('MA-497: the first island is in front, or the one asked for', () => {
		expect(open().front.isle?.id).toBe('property');
		expect(open('cash').front.isle?.id).toBe('cash');
	});

	it('MA-502 R1-f707: what the search narrowed a kind to stays narrowed on its island, and a whole kind is all of it', () => {
		const { front } = open();
		const all = (page.isles.kinds.find((k) => k.id === 'deposits')?.things ?? []).map((t) => t.id);
		front.found(all.slice(0, 3));
		front.go('deposits');
		expect(front.things.map((t) => t.id).sort()).toEqual(all.slice(0, 3).sort());
		expect([front.on, front.count]).toEqual([true, 3]);
		front.found(all, true);
		expect([front.on, front.things.length]).toEqual([false, all.length]);
	});

	it('MA-497: the arrows go from island to island, and near to a record from record to record, round and round', () => {
		const { front } = open();
		expect(front.beside(-1)?.name).toBe('Cash');
		front.beside(1)?.go();
		expect([front.isle?.id, front.level]).toEqual(['pensions', 1]);
		front.near('pune');
		expect([front.isle?.id, front.level, front.rec?.thing.id]).toEqual(['property', 2, 'pune']);
		const names = front.things.map((t) => t.id);
		front.beside(1)?.go();
		expect(front.thing).toBe(names[(names.indexOf('pune') + 1) % names.length]);
		front.back();
		expect([front.isle?.id, front.level, front.thing]).toEqual(['property', 1, null]);
	});

	it('MA-497: as the picture has them from left to right, the arrows go the way a swipe does', () => {
		const { front } = open();
		front.near('pune');
		const flat = front.things.map((t) => t.id).find((id) => !['home', 'pune'].includes(id)) ?? '';
		const order = [flat, 'pune', ...front.things.map((t) => t.id).filter((id) => ![flat, 'pune'].includes(id))];
		expect([front.beside(1, order)?.id, front.beside(-1, order)?.id]).toEqual([order[2], flat]);
	});

	it('MA-497: a swipe that meets a record which does not fit goes on to the next that does, the way it was going', () => {
		const { front } = open('deposits');
		const all = front.things.map((t) => t.id);
		front.keep({ who: 'mani' });
		const fits = new Set(front.things.map((t) => t.id));
		const mine = [...fits].slice(0, 2);
		const others = all.filter((id) => !fits.has(id)).slice(0, 2);
		const [a = '', b = ''] = mine;
		const [x = '', y = ''] = others;
		const order = [a, x, y, b, ...all.filter((id) => ![a, b, x, y].includes(id))];
		front.near(a);
		front.met(x, order);
		expect(front.thing).toBe(b);
		front.met(y, order);
		expect(front.thing).toBe(a);
		// one that fits is met, and with no order known it is simply met
		front.met(b, order);
		expect(front.thing).toBe(b);
		front.met(x);
		expect(front.thing).toBe(x);
		front.met(null, order);
		expect(front.thing).toBeNull();
	});

	it('MA-497: a record that is not in this view is not gone to', () => {
		const { front } = open();
		front.near('nothing');
		expect([front.isle?.id, front.thing]).toEqual(['property', null]);
	});

	it('MA-497: kept to a member, the same press lets go, and clear lets go of all of it', () => {
		const { front, tags } = open('deposits');
		front.keep({ who: 'mani' });
		expect(front.on).toBe(true);
		expect(front.things.every((t) => t.who.includes('mani'))).toBe(true);
		expect(front.fig).toEqual(front.isle?.who.find((p) => p.id === 'mani')?.fig);
		front.keep({ who: 'mani' });
		expect(front.on).toBe(false);
		front.keep({ where: 'IN' });
		tags.pick('fixed_term');
		front.clear();
		expect([front.on, tags.chosen]).toEqual([false, undefined]);
	});

	it('MA-497: an island with none that fit gives way to the one with the most, and says where the others are', () => {
		const { front, tags } = open();
		tags.pick('marketable');
		front.settle();
		expect(front.isle?.id).toBe('investments');
		expect(front.count).toBe(tags.count('marketable'));
		expect(front.others.every((o) => o.count > 0 && o.isle.id !== 'investments')).toBe(true);
	});

	it('MA-497: a record that no longer fits is stepped back from', () => {
		const { front } = open();
		front.near('pune');
		front.keep({ where: 'GB' });
		expect([front.thing, front.isle?.id]).toEqual([null, 'property']);
	});

	it('MA-497: a step of the trail shows every record behind it, whatever else was asked', () => {
		const { front, tags } = open('deposits');
		tags.pick('fixed_term');
		front.keep({ who: 'mani' });
		front.keep({ step: { way: 'down' } });
		expect([front.who, tags.chosen]).toEqual([undefined, undefined]);
		expect(front.count).toBeGreaterThan(0);
	});

	it('MA-502: what the search found takes the place of whatever else was asked, until all are asked for', () => {
		const { front, tags } = open();
		tags.pick('illiquid');
		front.keep({ only: new Set(['pune']) });
		expect([tags.chosen, front.on, front.things.map((t) => t.id)]).toEqual([undefined, true, ['pune']]);
		front.clear();
		expect([front.only, front.on]).toEqual([undefined, false]);
	});

	it('MA-497: Assets come back to is as it was left, but an address that names a kind wins', () => {
		const first = open().front;
		first.near('pune');
		first.leave();
		const again = open().front;
		expect([again.isle?.id, again.thing, again.level]).toEqual(['property', 'pune', 2]);
		expect([open('cash').front.isle?.id, open('cash').front.thing]).toEqual(['cash', null]);
	});

	it('MA-497: with one island there is nowhere to turn', () => {
		const one = { ...page, isles: { ...page.isles, kinds: page.isles.kinds.slice(0, 1) } };
		const front = new Front(() => one, new TagView(() => one));
		expect(front.beside(1)).toBeUndefined();
		const none = { ...page, isles: { ...page.isles, kinds: [] } };
		expect(new Front(() => none, new TagView(() => none)).beside(1)).toBeUndefined();
	});
});
