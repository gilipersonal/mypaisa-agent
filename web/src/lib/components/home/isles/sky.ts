/** When each loan goes, and what is owed is called (MA-497; MA-504): words only, from the document's own. */
import type { HomeLoan, HomeMonths } from '#lib/wealth/home.ts';

/** A month in which one loan or more is paid off. */
export interface End {
	at: number;
	label: string;
	loans: HomeLoan[];
}

/** The soonest to end first, then by name. The api sends the largest first, which is an amount told while amounts are
 * hidden; this order says nothing of one. */
export const bySoonest = (loans: readonly HomeLoan[]): HomeLoan[] =>
	loans.toSorted(
		(a, b) =>
			(a.atMonth ?? Infinity) - (b.atMonth ?? Infinity) ||
			a.short.localeCompare(b.short, 'en-GB') ||
			a.id.localeCompare(b.id, 'en-GB')
	);

/** Every month a loan goes, the soonest first. */
export function endsOf(loans: readonly HomeLoan[]): End[] {
	const ends = new Map<number, End>();
	for (const loan of bySoonest(loans)) {
		if (loan.atMonth === undefined) continue;
		const end = ends.get(loan.atMonth);
		if (end) end.loans.push(loan);
		else ends.set(loan.atMonth, { at: loan.atMonth, label: loan.endLabel ?? '', loans: [loan] });
	}
	return [...ends.values()];
}

export const nextEnd = (ends: readonly End[], at: number): End | undefined => ends.find((end) => end.at > at);

/** "Car loan", "Car loan and Mortgage", "Car loan, Mortgage and 2 more". */
export function namesOf(loans: readonly HomeLoan[]): string {
	const names = loans.map((loan) => loan.short);
	return names.length > 2
		? `${names.slice(0, 2).join(', ')} and ${String(names.length - 2)} more`
		: names.join(' and ');
}

/** The same where there is less room, a phone's most of all: several whose names are too long are how many they are. */
export function shortNames(loans: readonly HomeLoan[], low: boolean): string {
	const names = namesOf(loans);
	return loans.length > 1 && names.length > (low ? 24 : 46) ? `${String(loans.length)} loans` : names;
}

/** When nothing more goes: everything is paid off, or what is left stays as it is, or nothing is owed. */
export function restOf(page: HomeMonths): string {
	if (page.debt === 'none') return page.noneText ?? 'Nothing is owed';
	if (page.debt === 'stays') return page.staysText ?? page.line?.flatText ?? 'No end worked out yet';
	return page.line?.clearText ?? '';
}

/** "What we owe", from the page's own "What we own"; "What Mani owes" from "What Mani owns". */
export function oweTitle(page: HomeMonths): string {
	const [, who, s] = /^What (.+) own(s?)$/.exec(page.picks[0]?.own.title ?? '') ?? [];
	return who === undefined ? 'What is owed' : `What ${who} owe${s ?? ''}`;
}
