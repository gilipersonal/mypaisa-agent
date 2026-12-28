/** The picture of a flat being built, laid out (MA-489, 1a): how many storeys each owner has, the poles of the borrowed
 * end, the loan's own bar under the ground, the months to go, and where the words stand. No figure is worked out: the
 * shares are the api's, laid on the drawing's own width. */
import { within } from './home-draw.ts';

/** The storeys of one owner's floor: six for the whole flat, and never fewer than one each. */
export const storeysOf = (share: number): number => Math.max(1, Math.round(within(share) * 6));

/** Where each floor is pressed, from the top: its own place, but never less than `least` of the flat, which a thin one
 * takes from the floors beside it. */
export function pressesOf(parts: readonly number[], least: number): { from: number; part: number }[] {
	let from = 0;
	let end = 0;
	return parts.map((own, i) => {
		const start = from;
		end += own;
		from = i === parts.length - 1 ? 1 : within(end, start + least, 1 - (parts.length - 1 - i) * least);
		return { from: start, part: from - start };
	});
}

export interface Window {
	x: number;
	y: number;
	w: number;
	h: number;
}

/** A floor's windows on a box 300 wide and 100 high, thirty along and one row a storey. */
export function windowsOf(storeys: number): Window[] {
	const row = 100 / storeys;
	return Array.from({ length: storeys * 30 }, (_, i) => ({
		x: (i % 30) * 10 + 3,
		y: (Math.floor(i / 30) + 0.26) * row,
		w: 4,
		h: row * 0.52
	}));
}

/** The scaffolding on the same box, from the right end back over `owed` of it, so it is there for as far as a What if
 * may uncover it. The poles stand up over the top floor, and the lowest storey of the last floor is open. */
export function polesOf(storeys: number, owed: number, first: boolean, last: boolean): { thick: string; thin: string } {
	const bays = Math.max(3, Math.round((owed * 300) / 45));
	const step = Math.max((owed * 300 - 2) / bays, 8);
	const row = 100 / storeys;
	const thick: string[] = [];
	const thin: string[] = [];
	for (let i = 0; 299 - i * step > -step; i++) {
		const x = Math.round((299 - i * step) * 100) / 100;
		thick.push(`M${String(x)} ${first ? '-40' : '0'}V104`);
		for (let s = 0; s < storeys; s++) {
			if (last && s === storeys - 1) continue;
			const [a, b] = (i + s) % 2 === 0 ? [s + 1, s] : [s, s + 1];
			thin.push(`M${String(x)} ${String(3 + a * row)}L${String(x - step)} ${String(3 + b * row)}`);
		}
	}
	for (let s = 0; s < storeys; s++) thick.push(`M0 ${String(3 + s * row)}H300`);
	return { thick: thick.join(''), thin: thin.join('') };
}

/** The loan's own bar: how wide what is sanctioned is, and what is drawn of it, against the flat. It stands under the
 * borrowed end when it fits there, and takes the whole width when more is sanctioned than the flat is worth. */
export function loanBar(owed: number, drawn: number): { sanctioned: number; drawn: number } {
	if (drawn <= 0) return { sanctioned: 1, drawn: 0 };
	const sanctioned = owed / drawn;
	return sanctioned > 1 ? { sanctioned: 1, drawn: within(drawn) } : { sanctioned, drawn: owed };
}

/** The boxes along the days to go: a month each, or a year each when the months would be too thin to see. */
export function monthBoxes(months: number): { year: boolean }[] {
	return months > 60
		? Array.from({ length: Math.ceil(months / 12) }, () => ({ year: false }))
		: Array.from({ length: Math.max(months, 0) }, (_, i) => ({ year: (i + 1) % 12 === 0 && i + 1 < months }));
}

/** Where "Owned" and "Loan" stand, in pixels from the left: each in its own part, clear of the owners' names, which go
 * to the wider part, and of one another. `half` is half the width of the words. */
export function flatSigns(
	width: number,
	owned: number,
	{ tags, half }: { tags: number; half: number }
): { own: number; loan: number; tagsLeft: boolean } {
	const at = width * owned;
	const tagsLeft = owned >= 0.5;
	const most = width - half - 2;
	const loan = within(tagsLeft ? (at + width) / 2 : (at + width - tags) / 2, half * 3 + 8, most);
	const own = tagsLeft
		? Math.min(Math.max(width / 2 < at - half ? width / 2 : (tags + at) / 2, tags + half), loan - half * 2 - 6)
		: within(at / 2, half + 2, loan - half * 2 - 6);
	return { own, loan, tagsLeft };
}
