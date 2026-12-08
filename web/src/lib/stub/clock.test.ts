/** MA-35 AC5: the household's clock: London's time, on the figure set's day, fixed when it is made. */
import { describe, expect, it } from 'vitest';
import { HouseholdClock, londonWall, shiftDay } from './clock.ts';

describe('MA-35 AC5: the household’s clock', () => {
	it('MA-35 AC5: London’s day and time, in winter and in summer, whatever zone the browser is in', () => {
		expect(londonWall(new Date('2026-12-02T21:10:00Z'))).toEqual({ date: '2026-12-02', time: '21:10' });
		expect(londonWall(new Date('2026-07-01T23:30:00Z'))).toEqual({ date: '2026-07-02', time: '00:30' });
		expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
		expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
	});

	it('MA-35 AC5: moved by whole days to the household’s day once, so later moments keep their order', () => {
		const clock = new HouseholdClock('2026-12-02', new Date('2026-12-09T23:50:00Z'));
		expect(clock.shift).toBe(-7);
		expect(clock.stamp(new Date('2026-12-09T23:50:00Z'))).toBe('Wed 2 Dec 23:50');
		expect(clock.stamp(new Date('2026-12-10T00:10:00Z'))).toBe('Thu 3 Dec 00:10');
		expect(clock.time(new Date('2026-12-10T00:10:00Z'))).toBe('00:10');
		expect(clock.when(new Date('2026-12-09T21:00:00Z'), new Date('2026-12-09T23:00:00Z'))).toBe('today');
		expect(clock.when(new Date('2026-12-08T21:00:00Z'), new Date('2026-12-09T08:00:00Z'))).toBe('on Tue 1 Dec');
		// with no day of its own, London's own clock
		expect(new HouseholdClock().shift).toBe(0);
	});
});
