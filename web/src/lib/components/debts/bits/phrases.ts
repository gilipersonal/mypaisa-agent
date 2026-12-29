/** The short lines of a sheet's head (MA-496), "Ends Jul 2030 · On its original plan": where they do not fit, they break
 * between their phrases and never inside one. Pure. */
import type { Bit } from '#lib/wealth/curve.ts';

const DOT = ' · ';

/** Each phrase of it, without the dots between them, which the sheet draws. */
export function phrasesOf(bits: readonly Bit[]): Bit[][] {
	const out: Bit[][] = [[]];
	for (const bit of bits) {
		if (bit.text === undefined) {
			out.at(-1)?.push(bit);
			continue;
		}
		bit.text.split(DOT).forEach((text, i) => {
			if (i > 0) out.push([]);
			if (text !== '') out.at(-1)?.push({ ...bit, text });
		});
	}
	return out.filter((phrase) => phrase.length > 0);
}

/** A name whose kind stays whole, with its dot: "Home loan ·" and the lender under it, never "Home" and "loan · HDFC". */
export function dotted(name: string): string {
	const at = name.indexOf(DOT);
	if (at < 0) return name;
	const kind = name.slice(0, at).replaceAll(' ', '\u00a0');
	return `${kind}\u00a0· ${name.slice(at + DOT.length)}`;
}
