/** What is typed, as words that are only ever compared, letter by letter (MA-502): small letters, no accents, no plural.
 * No pattern is ever made from it. Pure. */

/** Words that say nothing of what is looked for, and that no other word is ever taken to have meant. */
export const STOP: ReadonlySet<string> = new Set(
	(
		'a an in the my our of and at to on for with by that which can be is are ends end ending mature maturing due held ' +
		'who whose from s'
	).split(' ')
);

export interface Word {
	w: string;
	/** Where it stands in the text, and how long it is there. */
	at: number;
	n: number;
}

/** A word as it is compared: "Policies" and "policy" are the same one. */
export function plain(word: string): string {
	const s = word
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '');
	if (s.length > 4 && s.endsWith('ies')) return `${s.slice(0, -3)}y`;
	return s.length > 3 && /[^su]s$/.test(s) ? s.slice(0, -1) : s;
}

/** A text's words, each with where it stands. "Akash’s" is Akash. */
export function cut(text: string): Word[] {
	const whole = text.replace(/[\u2019'](?=s\b)/g, ' ');
	return [...whole.matchAll(/[\p{L}\p{N}]+(?:\.\d+)?/gu)].map((m) => ({
		w: plain(m[0]),
		at: m.index,
		n: m[0].length
	}));
}
export const wordsIn = (text: string): string[] => cut(text).map((x) => x.w);

/** A word as it is compared, and as it is written. */
export interface Said {
	w: string;
	said: string;
}
export const saidIn = (text: string): Said[] =>
	cut(text).map(({ w, at, n }) => ({ w, said: text.slice(at, at + n).toLowerCase() }));

const lone = (w: string): boolean => /^\p{L}$/u.test(w);

/** A name of words joined by an "and": "Larsen & Toubro" is "l&t" by its first letters, and "AT&T" is "a&t" and "at&t". Each
 * stands over the whole of it. */
export function joined(text: string): Word[] {
	return [...text.matchAll(/[\p{L}\p{N}]+(?:(?:\s*[&+]\s*|\s+and\s+)[\p{L}\p{N}]+)+/giu)].flatMap((m) => {
		const parts = wordsIn(m[0].replace(/\sand\s/gi, '&'));
		const names = [parts.map((w) => w.charAt(0)).join('&'), ...(parts.some(lone) ? [parts.join('&')] : [])];
		return [...new Set(names)].map((w) => ({ w, at: m.index, n: m[0].length }));
	});
}

/** What was typed, as words. A letter that only a sign parted from the next ("l&t", "at&t", "s.b.i.") is the beginning of no
 * word: beside a longer part it says nothing, and letters alone are one name by its first letters. */
function typedWords(text: string): Said[] {
	const close = text.replace(/(?<![\p{L}\p{N}])(\p{L})\s*(?:[&+]|\band\b)\s*(?=\p{L}(?![\p{L}\p{N}]))/giu, '$1&');
	const runs: Word[][] = [];
	let end = 0;
	for (const word of cut(close)) {
		const run = runs.at(-1);
		if (run && !/\s/.test(close.slice(end, word.at))) run.push(word);
		else runs.push([word]);
		end = word.at + word.n;
	}
	const said = ({ w, at, n }: Word): Said => ({ w, said: close.slice(at, at + n).toLowerCase() });
	return runs.flatMap((run) => {
		const [first] = run;
		// "l&" is on its way to "l&t"
		if (first && lone(first.w) && /^\s*[&+]\s*$/.test(close.slice(first.at + first.n)))
			return [{ w: `${first.w}&`, said: `${first.w}&` }];
		if (!first || run.length === 1 || !run.some(({ w }) => lone(w))) return run.map(said);
		const long = run.filter(({ w }) => !lone(w) && !STOP.has(w));
		if (long.length > 0) return long.map(said);
		const last = run.at(-1) ?? first;
		const whole = close.slice(first.at, last.at + last.n).toLowerCase();
		const w = run.map((x) => x.w).join(/[&+]/.test(whole) ? '&' : '');
		return [{ w, said: whole }];
	});
}

/** What was asked, without the words that say nothing; those alone are taken as they are. "This year" is its number. */
export function askedWords(text: string, year: number): Said[] {
	const all: Said[] = [];
	const said = typedWords(text);
	for (let i = 0; i < said.length; i++) {
		const word = said[i];
		if (!word) continue;
		// "this" has lost its s with the plurals
		const on = word.w === 'thi' ? 0 : word.w === 'next' ? 1 : undefined;
		if (on !== undefined && said[i + 1]?.w === 'year') {
			const w = String(year + on);
			all.push({ w, said: w });
			i++;
		} else all.push(word);
	}
	const kept = all.filter(({ w }) => !STOP.has(w));
	return kept.length > 0 ? kept : all;
}

/** One letter wrong, missing or too many, or two the wrong way round. */
function near(a: string, b: string): boolean {
	if (Math.abs(a.length - b.length) > 1) return false;
	let i = 0;
	while (i < a.length && a[i] === b[i]) i++;
	if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
	if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
	if (a.slice(i + 1) === b.slice(i + 1)) return true;
	return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}

/** Whether a word is another with one slip in it, or the beginning of one. */
export function slipped(typed: string, word: string): boolean {
	return (
		near(typed, word) ||
		(word.length > typed.length && near(typed, word.slice(0, typed.length))) ||
		(word.length > typed.length + 1 && near(typed, word.slice(0, typed.length + 1)))
	);
}

/** A word that was asked for: every word that begins with it, or with no such word the ones it may have been meant as. */
export interface Query {
	w: string;
	like?: readonly string[] | undefined;
}

/** The words there are: those to be found, those a slip may have been meant as, and every word the app knows, on record or
 * not. A word spelt right is what it says, and is never taken for a slip of another. */
export interface Vocab {
	here: readonly string[];
	meant: readonly string[];
	known: readonly string[];
}

/** In four letters one wrong letter makes another word of most, so there the first has to be right, or the two changed over. */
const sameStart = (typed: string, word: string): boolean =>
	typed.length > 4 || typed.startsWith(word.charAt(0)) || word.startsWith(typed.charAt(1) + typed.charAt(0));

/** So short a word is a slip of a whole word only: "bill" is as near to the beginning of "bullion" as a slip of it is. */
const slip = (typed: string, word: string): boolean => (typed.length > 4 ? slipped : near)(typed, word);

export function queryOf(w: string, { here, meant, known }: Vocab): Query {
	const begins = (v: string) => v.startsWith(w);
	if (w.length < 4 || /^\d|&/.test(w) || here.some(begins) || known.some(begins)) return { w };
	const like = meant.filter((v) => v.length > 2 && sameStart(w, v) && slip(w, v));
	return like.length > 0 ? { w, like } : { w };
}

/** A name by its first letters answers only to letters typed as such: "l" alone begins Larsen, and is not all of "l&t". */
export const fits = (q: Query, word: string): boolean =>
	q.like ? q.like.includes(word) : word.startsWith(q.w) && word.includes('&') === q.w.includes('&');

/** The word it was taken for: the nearest in length. */
export const takenFor = ({ w, like }: Query): string =>
	like?.toSorted((a, b) => Math.abs(a.length - w.length) - Math.abs(b.length - w.length))[0] ?? w;

/** A text in pieces, the letters that answer apart, so that they can be made heavier and underlined. */
export function pieces(text: string, asked: readonly Query[]): { text: string; hit: boolean }[] {
	const out: { text: string; hit: boolean }[] = [];
	let from = 0;
	// a name found by its first letters is marked whole
	for (const word of [...joined(text), ...cut(text)].sort((a, b) => a.at - b.at)) {
		const q = asked.find((x) => fits(x, word.w));
		if (!q || word.at < from) continue;
		const to = word.at + (q.like || word.w.includes('&') ? word.n : Math.min(word.n, q.w.length));
		if (word.at > from) out.push({ text: text.slice(from, word.at), hit: false });
		out.push({ text: text.slice(word.at, to), hit: true });
		from = to;
	}
	if (from < text.length) out.push({ text: text.slice(from), hit: false });
	return out;
}
