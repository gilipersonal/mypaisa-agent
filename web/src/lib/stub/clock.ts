/** The household's clock (MA-35): every schedule runs in Europe/London (ARCHITECTURE §5.3), so a run's time, and the
 * day and time a pause or a resume is written down at, are London's, whatever zone the viewer's browser is in. The stub
 * household lives on its figure set's day (household-v5: Wed 2 Dec), so the clock is the real one moved by whole days to
 * that day, once, when it is made: a pause at 23:50 and a resume at 00:10 then read in that order, on one day and the
 * next, and the day and the time always come from the same clock. The web door's own, so it may use Intl. */
import { dayLabel } from './dates.ts';

const LONDON = new Intl.DateTimeFormat('en-GB', {
	timeZone: 'Europe/London',
	year: 'numeric',
	month: '2-digit',
	day: '2-digit',
	hour: '2-digit',
	minute: '2-digit',
	hourCycle: 'h23'
});

/** A moment on a wall clock: its ISO day and its 24-hour time. */
export interface Wall {
	date: string;
	time: string;
}

/** The day and the time in London at `at`. */
export function londonWall(at: Date): Wall {
	const p: Record<string, string> = {};
	for (const part of LONDON.formatToParts(at)) p[part.type] = part.value;
	return { date: `${p.year ?? ''}-${p.month ?? ''}-${p.day ?? ''}`, time: `${p.hour ?? ''}:${p.minute ?? ''}` };
}

const utc = (iso: string): number => {
	const [y = 0, m = 1, d = 1] = iso.slice(0, 10).split('-').map(Number);
	return Date.UTC(y, m - 1, d);
};

/** An ISO day `days` on (or back). */
export function shiftDay(iso: string, days: number): string {
	return new Date(utc(iso) + days * 86_400_000).toISOString().slice(0, 10);
}

export class HouseholdClock {
	/** Whole days from the real London day to the household's, fixed when the clock is made. */
	readonly shift: number;

	/** `today`: the household's day (the figure set's), as it is at `now`; with none, London's own clock. */
	constructor(today?: string, now: Date = new Date()) {
		this.shift = today ? Math.round((utc(today) - utc(londonWall(now).date)) / 86_400_000) : 0;
	}

	/** The household's day and time at `at`. */
	wall(at: Date): Wall {
		const w = londonWall(at);
		return { date: shiftDay(w.date, this.shift), time: w.time };
	}

	/** "21:10". */
	time(at: Date): string {
		return this.wall(at).time;
	}

	/** "Wed 2 Dec 21:10": the day and the time an audit line is written at. */
	stamp(at: Date): string {
		const w = this.wall(at);
		return `${dayLabel(w.date)} ${w.time}`;
	}

	/** "today", or "on Tue 1 Dec" for a moment on an earlier day than `now`. */
	when(at: Date, now: Date): string {
		const day = this.wall(at).date;
		return day === this.wall(now).date ? 'today' : `on ${dayLabel(day)}`;
	}
}
