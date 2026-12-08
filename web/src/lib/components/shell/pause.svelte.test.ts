/** MA-35 AC5: the pause as the door shows it: the chat's line and the page's banner, from the stream's frames. */
import { describe, expect, it } from 'vitest';
import { PauseState, bannerWords, chatLine, pauseOf } from './pause.svelte.ts';

const at = new Date(2026, 11, 2, 21, 10).toISOString();
const flag = { by: 'a', byName: 'A', at, prices: 'Tue 1 Dec close' };

describe('MA-35 AC5: the pause on every page and in the chat', () => {
	it('MA-35 AC5: reads a frame: paused, resumed, or something it leaves alone', () => {
		expect(pauseOf({ paused: true, by: 'a', by_name: 'A', at, prices: 'Tue 1 Dec close' })).toEqual(flag);
		expect(pauseOf({ paused: true, by: 'a', at })).toEqual({ by: 'a', byName: 'a', at, prices: 'last close' });
		expect(pauseOf({ paused: false })).toBeNull();
		expect(pauseOf({ paused: true })).toBeUndefined();
		expect(pauseOf({})).toBeUndefined();
	});

	it('MA-35 AC5: the chat’s line: an admin’s, and a member’s, who is told an admin can resume it', () => {
		expect(chatLine(flag, true)).toEqual({ head: 'Paused by A at 21:10.', rest: 'Nothing scheduled runs.' });
		expect(chatLine(flag, false).rest).toBe('Nothing scheduled runs. An admin can resume it.');
	});

	it('MA-35 AC5: the banner says who, when, what stops and at which close the prices stay', () => {
		expect(bannerWords(flag, new Date(2026, 11, 2, 22)).text).toBe(
			'A paused it at 21:10 today. No check-ins, alerts or digest, and prices stay at the Tue 1 Dec close, until it is resumed. Any admin can resume it.'
		);
		expect(bannerWords(flag, new Date(2026, 11, 3, 8)).text).toMatch(/^A paused it at 21:10 on Wed 2 Dec\./);
		expect(bannerWords(flag).title).toBe('MyPaisa is paused for the household');
	});

	it('MA-35 AC5: the state follows the frames until it is resumed', () => {
		let resumed = 0;
		const s = new PauseState(true, () => (resumed += 1));
		s.apply({ paused: true, by: 'a', by_name: 'A', at, prices: 'Tue 1 Dec close' });
		expect(s.flag).toEqual(flag);
		s.apply({ nonsense: 1 });
		expect(s.flag).toEqual(flag);
		s.apply({ paused: false });
		expect(s.flag).toBeUndefined();
		s.resume();
		expect(resumed).toBe(1);
	});
});
