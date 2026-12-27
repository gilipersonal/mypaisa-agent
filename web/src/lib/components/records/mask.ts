/** Amounts hidden as the Assets and Debts boards draw them (MA-217, "Amounts hidden"): each a block at its own width,
 * inside a sentence too, while a rate ("£1 = ₹112.50"), a share, a date and a count stay. An amount the api already
 * masked for a viewer ("£••••", MA-396) is one too, so it is heard as "hidden", never as its dots. Plain string work, so
 * it runs anywhere. */

/** A piece of a sentence: words as they are, or an amount (or a figure that gives one away) to hide. */
export interface Piece {
	text: string;
	hide: boolean;
}

/** A day's exchange rate, or a unit's price after its "×", which are not amounts anyone holds; then an amount: a sign,
 * a symbol, digits, a scale; or the dots in an amount's place, with its symbol or alone. */
const PATTERN =
	/([£$€]1 = [₹$€£][\d.,]+|× [£₹$€][\d.,]+)|((?:[−+-]?[£₹$€]\s?\d[\d,]*(?:\.\d+)?|(?:[−+-]?[£₹$€]\s?)?•{4})(?:\s?(?:k|m|bn|million|billion|L|Cr|lakh|crore)\b)?)/g;

/** Splits words into what stays and what is hidden; `secrets` are figures that give an amount away, as units do. */
export function pieces(text: string, hidden: boolean, secrets: readonly string[] = []): Piece[] {
	if (!hidden) return [{ text, hide: false }];
	const out: Piece[] = [];
	let at = 0;
	const marks: { from: number; to: number }[] = [];
	for (const m of text.matchAll(PATTERN)) {
		if (m[2] !== undefined) marks.push({ from: m.index, to: m.index + m[0].length });
	}
	for (const s of secrets) {
		if (!s) continue;
		let i = text.indexOf(s);
		while (i !== -1) {
			marks.push({ from: i, to: i + s.length });
			i = text.indexOf(s, i + s.length);
		}
	}
	marks.sort((a, b) => a.from - b.from);
	for (const m of marks) {
		if (m.from < at) continue;
		if (m.from > at) out.push({ text: text.slice(at, m.from), hide: false });
		out.push({ text: text.slice(m.from, m.to), hide: true });
		at = m.to;
	}
	if (at < text.length) out.push({ text: text.slice(at), hide: false });
	return out;
}

/** What a screen reader hears for words with their amounts hidden. */
export function spoken(text: string, hidden: boolean, secrets: readonly string[] = []): string {
	return pieces(text, hidden, secrets)
		.map((p) => (p.hide ? 'hidden' : p.text))
		.join('');
}
