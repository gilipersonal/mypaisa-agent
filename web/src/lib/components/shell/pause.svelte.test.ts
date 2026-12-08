/** MA-35 AC5: the pause as the door shows it: the chat's line and the page's banner, from the stream's frames. */
import { describe, expect, it } from 'vitest';
import { HouseholdClock } from '#lib/stub/clock.ts';
import { PauseState, RESUMED, RESUMED_MS, bannerWords, chatLine, pauseOf, type ResumeFrom } from './pause.svelte.ts';

// 21:10 in London (December: London keeps UTC), whatever zone the test runs in
const at = '2026-12-02T21:10:00.000Z';
const flag = { by: 'a', byName: 'A', at, prices: 'Tue 1 Dec close' };
const evening = new Date('2026-12-02T22:00:00Z');
const morning = new Date('2026-12-03T08:00:00Z');

describe('MA-35 AC5: the pause on every page and in the chat', () => {
	it('MA-35 AC5: reads a frame: paused, resumed, or something it leaves alone', () => {
		expect(pauseOf({ paused: true, by: 'a', by_name: 'A', at, prices: 'Tue 1 Dec close' })).toEqual(flag);
		expect(pauseOf({ paused: true, by: 'a', at })).toEqual({ by: 'a', byName: 'a', at, prices: 'last close' });
		expect(pauseOf({ paused: false })).toBeNull();
		expect(pauseOf({ paused: true })).toBeUndefined();
		expect(pauseOf({})).toBeUndefined();
	});

	it('MA-35 AC5: the chat’s line: an admin’s, and a member’s, who is told an admin can resume it', () => {
		expect(chatLine(flag, true, evening)).toEqual({ head: 'Paused by A at 21:10.', rest: 'Nothing scheduled runs.' });
		expect(chatLine(flag, false, evening).rest).toBe('Nothing scheduled runs. An admin can resume it.');
	});

	it('MA-35 AC5: the chat’s line names the day the banner names, when it was paused on an earlier one', () => {
		expect(chatLine(flag, true, morning).head).toBe('Paused by A at 21:10 on Wed 2 Dec.');
		expect(bannerWords(flag, morning).text).toMatch(/^A paused it at 21:10 on Wed 2 Dec\./);
	});

	it('MA-35 AC5: the banner says who, when, what stops and at which close the prices stay', () => {
		expect(bannerWords(flag, evening).text).toBe(
			'A paused it at 21:10 today. No check-ins, alerts or digest, and prices stay at the Tue 1 Dec close, until it is resumed. Any admin can resume it.'
		);
		expect(bannerWords(flag, morning).text).toMatch(/^A paused it at 21:10 on Wed 2 Dec\./);
		expect(bannerWords(flag).title).toBe('MyPaisa is paused for the household');
	});

	it('MA-35 AC5: the line and the banner are on the household’s clock: its day, London’s time', () => {
		// the browser's real day is a week after the figure set's; a pause made the evening before reads as the day before
		const clock = new HouseholdClock('2026-12-02', new Date('2026-12-09T09:00:00Z'));
		const made = { ...flag, at: '2026-12-08T21:10:00.000Z' };
		const now = new Date('2026-12-09T09:00:00Z');
		expect(chatLine(made, true, now, clock).head).toBe('Paused by A at 21:10 on Tue 1 Dec.');
		expect(bannerWords(made, now, clock).text).toMatch(/^A paused it at 21:10 on Tue 1 Dec\./);
	});

	it('MA-35 AC5: the state follows the frames until it is resumed, and its status region says so', () => {
		const from: ResumeFrom[] = [];
		const s = new PauseState(true, (f) => from.push(f));
		expect(s.status(undefined)).toBe('');
		s.apply({ paused: true, by: 'a', by_name: 'A', at, prices: 'Tue 1 Dec close' });
		expect(s.flag).toEqual(flag);
		expect(s.status('Paused by A at 21:10.')).toBe('Paused by A at 21:10.');
		s.apply({ nonsense: 1 });
		expect(s.flag).toEqual(flag);
		s.apply({ paused: false });
		expect(s.flag).toBeUndefined();
		// the region stays and says the resume, though the line and its button leave
		expect(s.status(undefined)).toBe(RESUMED);
		expect(RESUMED).toBe('Resumed · Scheduled runs are back on');
		s.resume('page');
		s.resume('chat');
		expect(from).toEqual(['page', 'chat']);
		s.apply({ paused: true, by: 'a', at });
		expect(s.resumed).toBe(false);
	});

	it('MA-35 AC5: the resume is said, then cleared a few seconds later, so no page holds it until a reload (R2-f52)', () => {
		const jobs: { fn: () => void; ms: number; live: boolean }[] = [];
		const later = (fn: () => void, ms: number) => {
			const job = { fn, ms, live: true };
			jobs.push(job);
			return () => (job.live = false);
		};
		const s = new PauseState(true, () => undefined, new HouseholdClock(), later);
		s.apply({ paused: true, by: 'a', at });
		s.apply({ paused: false });
		expect(s.status(undefined)).toBe(RESUMED);
		expect(jobs.map((j) => j.ms)).toEqual([RESUMED_MS]);
		for (const j of jobs) {
			if (!j.live) continue;
			j.live = false;
			j.fn();
		}
		expect(s.resumed).toBe(false);
		expect(s.status(undefined)).toBe('');
		// paused again before the clear: the pending clear is cancelled, and the next resume is said afresh
		s.apply({ paused: true, by: 'a', at });
		s.apply({ paused: false });
		s.apply({ paused: true, by: 'a', at });
		expect(jobs.filter((j) => j.live)).toHaveLength(0);
		s.apply({ paused: false });
		expect(s.status(undefined)).toBe(RESUMED);
		expect(jobs.filter((j) => j.live)).toHaveLength(1);
	});

	it('MA-35 AC5: a resume with no pause standing says nothing', () => {
		const s = new PauseState(true, () => undefined);
		s.apply({ paused: false });
		expect(s.status(undefined)).toBe('');
	});
});
