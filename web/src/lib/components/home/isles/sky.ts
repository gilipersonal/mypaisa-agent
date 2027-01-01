/** When each loan goes, and what is owed is called (MA-497; MA-504): words only, from the document's own. */
import type { HomeLoan, HomeMonths } from '#lib/wealth/home.ts';

/** A month in which one loan or more is paid off. */
export interface End {
	at: number;
	label: string;
	loans: HomeLoan[];
}

/** Every month a loan goes, the soonest first. */
export function endsOf(loans: readonly HomeLoan[]): End[] {
	const ends = new Map<number, End>();
	for (const loan of loans) {
		if (loan.atMonth === undefined) continue;
		const end = ends.get(loan.atMonth);
		if (end) end.loans.push(loan);
		else ends.set(loan.atMonth, { at: loan.atMonth, label: loan.endLabel ?? '', loans: [loan] });
	}
	return [...ends.values()].sort((a, b) => a.at - b.at);
}

export const nextEnd = (ends: readonly End[], at: number): End | undefined => ends.find((end) => end.at > at);

/** "Car loan", "Car loan and Mortgage", "Car loan, Mortgage and 2 more". */
export function namesOf(loans: readonly HomeLoan[]): string {
	const names = loans.map((loan) => loan.short);
	return names.length > 2
		? `${names.slice(0, 2).join(', ')} and ${String(names.length - 2)} more`
		: names.join(' and ');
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
