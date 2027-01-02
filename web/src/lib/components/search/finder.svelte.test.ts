// MA-502: what the search is asked, and what of it stays.
import { describe, expect, it } from 'vitest';
import { Finder } from './finder.svelte.ts';
import { source } from './made-up.ts';

const open = (hidden = false) =>
	new Finder(
		() => source({ hidden }),
		() => hidden
	);

describe('MA-502: the question', () => {
	it('MA-502: the first answer is aimed at, but nothing on the wall', () => {
		const f = open();
		expect([f.aimed, f.count, f.asks]).toEqual([null, '', false]);
		f.type('fund');
		expect([f.aimed, f.count, f.option?.form]).toEqual(['S:mutual_fund', '2 found', 'card']);
		f.step(1);
		expect(f.aimed).toBe('S:oeic');
		f.type('funds');
		expect(f.aimed).toBe('S:mutual_fund');
		f.aim('R:world');
		expect(f.aimed).toBe('R:world');
		f.aim(null);
		expect(f.aimed).toBeNull();
	});

	it('MA-502: with nothing found the nearest type is aimed at, and a way to start again is not', () => {
		const f = open();
		f.type('annuity');
		expect([f.aimed, f.count]).toEqual(['T:pensions', 'Nothing found']);
		f.type('zzz');
		expect(f.aimed).toBeNull();
	});

	it('MA-502 R1-c1: a record it opened leaves the page behind as it was, and one pressed on the picture is gone to', () => {
		const f = open();
		expect([f.follows('world'), f.follows(undefined)]).toEqual([true, false]);
		f.type('world');
		f.open = true;
		f.leave();
		expect([f.open, f.text, f.follows('world')]).toEqual([false, 'world', false]);
		f.away = false; // the page has been come back to
		expect(f.follows('world')).toBe(true);
	});

	it('MA-502 QA2-s6: coming to the record it opened is not the way back from it, which is said once', () => {
		const f = open();
		expect(f.cameBack(undefined)).toBe(false);
		f.leave();
		expect([f.cameBack('world'), f.follows('world')]).toEqual([false, false]);
		expect([f.cameBack(undefined), f.cameBack(undefined)]).toEqual([true, false]);
		expect(f.follows('world')).toBe(true);
	});

	it('MA-502 R1-f711: how many is said with the one the keys are at, and with nothing found what to try', () => {
		const f = open();
		expect(f.said).toBe('');
		f.type('world');
		expect(f.said).toBe('1 found. World fund');
		f.type('annuity');
		expect(f.said).toBe('Nothing found. The nearest type is Pensions.');
		f.type('zzz');
		expect(f.said).toMatch(/^Nothing found\. \w+/);
	});

	it('MA-502 R2-f702: the word a slip was taken for is said with how many', () => {
		const f = open();
		f.type('bulliom');
		expect(f.said).toBe('1 found for “bullion”. Silver bees');
		f.type('bullion');
		expect(f.said).toBe('1 found. Silver bees');
	});

	it('MA-502 R1-f713: where the keys stand is shown once an arrow is pressed, and not for a finger or another word', () => {
		const f = open();
		f.type('deposit');
		expect(f.keyed).toBe(false);
		f.step(1);
		expect(f.keyed).toBe(true);
		f.aim(f.layout.all[0]?.key ?? null); // the mouse
		expect(f.keyed).toBe(false);
		f.step(1);
		f.type('deposits');
		expect(f.keyed).toBe(false);
	});

	it('MA-502: a type pressed takes the place of the words, which come back when it is let go', () => {
		const f = open();
		f.type('fund');
		f.put({ f: 'sub', v: 'oeic' });
		expect([f.text, f.marks]).toEqual(['', [{ f: 'sub', v: 'oeic' }]]);
		f.drop('sub');
		expect([f.text, f.marks]).toEqual(['fund', []]);
	});

	it('MA-502: a chip leaves the words, one of a way takes the other’s place, and a kind takes its finer type with it', () => {
		const f = open();
		f.type('lotus');
		f.put({ f: 'year', v: '2027' });
		f.put({ f: 'year', v: '2028' });
		expect([f.text, f.named.map((m) => m.label)]).toEqual(['lotus', ['2028']]);
		f.put({ f: 'type', v: 'deposits' }, true);
		f.put({ f: 'sub', v: 'ppf' }, true);
		expect(f.text).toBe('lotus');
		f.put({ f: 'type', v: 'cash' }, true);
		expect(f.marks.map((m) => m.v)).toEqual(['2028', 'cash']);
		f.drop('type');
		expect([f.text, f.marks.map((m) => m.v)]).toEqual(['lotus', ['2028']]);
		f.dropLast();
		f.dropLast();
		expect(f.marks).toEqual([]);
	});

	it('MA-502: the order goes round, and another question begins again with the largest', () => {
		const f = open();
		f.put({ f: 'type', v: 'deposits' });
		expect([f.sort, f.turn()]).toEqual(['big', 'soon']);
		f.order('soon');
		expect([f.sort, f.turn(), f.layout.groups[0]?.options[0]?.key]).toEqual(['soon', 'name', 'R:old']);
		f.put({ f: 'who', v: 'Mani' });
		expect([f.sort, f.narrowing.map((n) => n.id)]).toEqual(['big', ['year']]);
		f.clear();
		expect([f.text, f.marks, f.turn()]).toEqual(['', [], 'name']);
	});

	it('MA-502: with amounts hidden the order is by name, and the largest is not offered', () => {
		const f = open(true);
		f.put({ f: 'type', v: 'deposits' });
		expect([f.sort, f.sorts]).toEqual(['name', ['soon', 'name']]);
	});

	it('MA-502: what was looked at lately stands on the wall', () => {
		const f = open();
		f.lately = ['ppf'];
		expect(f.layout.groups[0]?.options.map((o) => o.key)).toEqual(['R:ppf']);
	});
});
