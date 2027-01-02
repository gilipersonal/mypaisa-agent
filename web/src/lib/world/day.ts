/** The household's day (MA-501). What is said of a day, that it is today or near, is said by the household's own clock,
 * which is London's (ARCHITECTURE 5.3), and not by the zone a phone happens to be in. */

const LONDON = new Intl.DateTimeFormat('en-GB', {
	timeZone: 'Europe/London',
	year: 'numeric',
	month: '2-digit',
	day: '2-digit'
});

/** The day it is in London: "2027-06-01". */
export function londonDay(at = new Date()): string {
	const part = Object.fromEntries(LONDON.formatToParts(at).map(({ type, value }) => [type, value]));
	return [part.year, part.month, part.day].join('-');
}

const dayNo = (day: string): number => Date.parse(`${day.slice(0, 10)}T00:00:00Z`) / 864e5;
/** Whether a day is today or within a month from it: a deposit that pays then flies its flag. */
export function soon(pays: string | undefined, today: string): boolean {
	if (pays === undefined) return false;
	const days = dayNo(pays) - dayNo(today);
	return days >= 0 && days <= 31;
}
