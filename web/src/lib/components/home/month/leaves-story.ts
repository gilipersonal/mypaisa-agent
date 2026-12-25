/** What a pressed payout says under its row (MA-483, the pick 1a "Turn the leaf over"): the other side of its leaf, how it
 * came to its amount, and its time from the day it opened. Every figure is the api's own: a day's payouts are never
 * added together here. The api sends their sum when there is one, and without it each has its own line. A piece the api
 * leaves out is not there. */
import type { PaidTogether, Payout } from '#lib/wealth/home.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { PayDay } from './leaves.ts';

/** What is open: one payout, or with no `id` every payout of its day. */
export interface Opened {
	on: string;
	id?: string | undefined;
}

export const isSame = (a: Opened | undefined, b: Opened | undefined): boolean =>
	a !== undefined && a.on === b?.on && a.id === b.id;

/** What a leaf opens: its one payout, or all of them together. */
export const openedBy = (day: PayDay): Opened => ({ on: day.on, id: day.rows.length > 1 ? undefined : day.rows[0].id });

/** The other side of a leaf: its day, and how far off that is. */
export function backOf(day: PayDay): { top: string; big: string; small: string } {
	const top = `${day.leaf.day} ${day.leaf.month}`;
	if (day.days === 0) return { top, big: 'Today', small: '' };
	const many = Math.abs(day.days);
	return { top, big: String(many), small: `day${many === 1 ? '' : 's'}${day.days < 0 ? ' ago' : ''}` };
}

const dateOf = (day: PayDay): string => day.words.replace(/^was due /i, '');

/** When it pays, in a sentence of its own; `paid` is by the month shown. */
export function whenSaid(day: PayDay, paid: boolean): string {
	const date = dateOf(day);
	if (paid) return `Paid out on ${date}`;
	if (day.days === 0) return `Pays out today, ${date}`;
	if (day.days === 1) return `Pays out tomorrow, ${date}`;
	const { big, small } = backOf(day);
	return day.days < 0 ? `Was due ${date}, ${big} ${small}` : `Pays out on ${date}, in ${big} ${small}`;
}

export interface Term {
	sign?: '+' | '=';
	fig: Fig;
	label: string;
}

export interface Time {
	opened: string;
	to: string;
	label: string;
	/** Today's place along the line; with none there is no line, only its ends. */
	gone: number | undefined;
}

export interface Part {
	id: string;
	/** Which of the day's payouts it is, when there are several. */
	name?: string | undefined;
	about?: string | undefined;
	/** In place of the sum. */
	says?: string | undefined;
	terms: Term[];
	time?: Time | undefined;
}

export interface Story {
	/** What it is and when, over the parts; what every part would say alike is said once, here and in `time`. */
	lead: string;
	parts: Part[];
	time?: Time | undefined;
}

export const nameOf = (p: Payout): string => (p.digits ? `${p.place} ${p.digits}` : p.place);

/** "1 yr deposit at 6.6%"; with no rate the row has said it already. */
function aboutRate({ what, story }: Payout): string | undefined {
	if (!story?.rate) return undefined;
	return what ? `${what} at ${story.rate}` : `At ${story.rate}`;
}

function termsOf({ gets, story }: Pick<Payout, 'gets' | 'story'>, words: { earned: string; pays: string }): Term[] {
	const { put, earned } = story ?? {};
	const last = { fig: gets, label: words.pays };
	if (put && earned)
		return [
			{ fig: put, label: 'put in' },
			{ sign: '+', fig: earned, label: words.earned },
			{ sign: '=', ...last }
		];
	// half a sum is no sum: the two figures stand side by side
	if (put) return [{ fig: put, label: 'put in' }, last];
	return earned ? [{ fig: earned, label: words.earned }, last] : [];
}

const alike = (all: readonly unknown[]): boolean => all.every((x) => JSON.stringify(x) === JSON.stringify(all[0]));

/** `together` is the day's payouts added up; it stands for them when they are all one thing, opened on one day. */
export function storyOf(day: PayDay, id: string | undefined, paid: boolean, together?: PaidTogether): Story {
	const rows = id === undefined ? day.rows : day.rows.filter((p) => p.id === id);
	const pays = paid ? 'paid out' : day.days < 0 ? 'was due' : 'pays out';
	const words = { earned: paid || day.days <= 0 ? 'earned' : 'earned by then', pays };
	const parts = rows.map((p): Part => {
		const { story } = p;
		return {
			id: p.id,
			name: rows.length > 1 ? nameOf(p) : undefined,
			about: aboutRate(p),
			says: story?.says,
			terms: termsOf(p, words),
			time: story?.opened
				? {
						opened: story.opened,
						to: dateOf(day),
						label: pays,
						gone: story.gone === undefined ? undefined : Math.max(0, Math.min(1, story.gone))
					}
				: undefined
		};
	});
	const lead: string[] = [];
	const about = parts[0]?.about;
	const oneKind = alike(parts.map((p) => p.about));
	if (about && oneKind) {
		lead.push(parts.length < 2 ? about : `${parts.length === 2 ? 'Both' : `All ${String(parts.length)}`}: ${about}`);
		for (const p of parts) p.about = undefined;
	}
	const time = parts[0]?.time;
	const once = time !== undefined && alike(parts.map((p) => p.time));
	if (once) for (const p of parts) p.time = undefined;
	if (paid || day.days <= 0 || !once) lead.push(whenSaid(day, paid));
	if (parts.length > 1 && once && oneKind && together)
		return { lead: lead.join(' · '), parts: [{ id: together.on, terms: termsOf(together, words) }], time };
	return {
		lead: lead.join(' · '),
		// a payout that is only named has nothing the row above has not said
		parts: parts.filter((p) => p.about ?? p.says ?? p.time ?? (p.terms.length > 0 || undefined)),
		time: once ? time : undefined
	};
}

/** What a screen reader hears as it opens: which, and when, never an amount. */
export function openSaid(day: PayDay, id: string | undefined, paid: boolean): string {
	const one = day.rows.find((p) => p.id === id);
	return `${one ? nameOf(one) : `${String(day.rows.length)} payouts`}. ${whenSaid(day, paid)}.`;
}
