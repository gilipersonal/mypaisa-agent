/** What the scripted chat registers (MA-197; board Web v4 · Register in the chat 1a): each record the board draws, as a
 * small kind spec over the design figure set. A spec says which words start it, the questions it still has to ask (one
 * at a time, with chips), and the card's lines with where each came from: the member's message, the engine (worked
 * out), a price source (looked up) or an answer. Every figure is the figure set's own, or code's arithmetic on it at the
 * day's rates; nothing here guesses one. The draft tools (MA-197's backend) replace this behind the chat api; the cards
 * do not change. Every name, balance and account is illustrative. */
import type { DraftChip, DraftLine, Mark, TechRow } from '#lib/cards/draft.ts';
import type { CheckFail, CheckGroup } from '#lib/cards/kind-approval.ts';
import { convert, rateText } from '#lib/formatting/fx.ts';
import { formatMoney, type Currency } from '#lib/formatting/money.ts';
import { heard } from '#lib/chat/heard.ts';
import { dayLabel, dayParts } from './dates.ts';
import type { Share, StubAsset, StubHousehold } from './household.ts';
import figures from './household-v5.json';

/** What the member has answered so far, by field: stored forms such as a member's id, `joint`, `half`, `60`, `added`,
 * `amount:1000`. */
export type Answers = Readonly<Record<string, string>>;

/** What a spec reads besides the answers: the household and the clock. */
export interface Ctx {
	h: StubHousehold;
	now: Date;
}

/** A chip that asks for words next: its own question, hint and prompt. */
export interface Follow {
	q: string;
	hint: string;
	prompt: string;
}

/** What reading a typed answer gives: its stored form, a reason to ask again (never rounded or guessed), or nothing. */
export type Read = string | { again: string } | undefined;

export interface Slot {
	key: string;
	/** The line the question is drawn under. */
	after: string;
	q: string;
	chips: DraftChip[];
	hint: string;
	prompt: string;
	optional?: boolean;
	follow?: Readonly<Record<string, Follow>>;
	/** Reads typed words; `pending` is the chip that asked for them. */
	read(text: string, pending?: string): Read;
}

export interface RecordSpec {
	id: string;
	/** The words that start it; a spec that only the script starts matches nothing. */
	match: RegExp;
	/** "New savings"; "New mutual fund · for Mashu", the owner's name from the household. */
	over(c: Ctx): string;
	title(a: Answers): string;
	/** Answers the sentence itself gives: the balance in "£5,000 in Monzo savings". */
	start(words: string): Answers;
	/** Every question it can ask, in order, for these answers: Joint adds the shares. */
	slots(a: Answers, c: Ctx): Slot[];
	lines(a: Answers, c: Ctx): DraftLine[];
	saved(a: Answers, c: Ctx): DraftLine[];
	hint(a: Answers, c: Ctx): string;
	/** The plain line's middle: "instant access savings at Monzo, £5,000, as of today". */
	plain(a: Answers): string;
	tech(a: Answers, c: Ctx): TechRow[];
	asset(a: Answers, c: Ctx): StubAsset;
	legend?: Mark[];
	/** A line on the saved card besides the net worth. */
	savedNote?(a: Answers, c: Ctx): string;
	/** Lines the message gave that Edit may reopen, each as its own question. */
	edits?(a: Answers, c: Ctx): Slot[];
}

const DAY_MS = 86_400_000;

/** A record of the figure set, with the fields its spec reads (the set is held equal to the design figures by a test). */
function figure(id: string): unknown {
	const f = figures.assets.find((a) => a.id === id);
	if (!f) throw new Error(`the figure set has no ${id}`);
	return f;
}

const inr = (n: number): string => formatMoney(String(n), 'INR', { whole: true });
const gbp = (n: number | string): string => formatMoney(String(n), 'GBP', { whole: true });
const money = (n: number | string, ccy: Currency): string =>
	formatMoney(String(n), ccy, { whole: !String(n).includes('.') });
const monthOf = (iso: string): string => {
	const p = dayParts(iso);
	return `${p.month} ${p.year}`;
};
/** The day's rate as a card's note: "at ₹110.18 per £, ECB, Tue 1 Dec", on the household's own rate day. */
export const rateNote = (ccy: Currency, c: Ctx): string =>
	`at ${rateText(ccy, c.h.rates)} per £, ECB, ${dayLabel(c.h.rates.day)}`;
const inPounds = (n: number, ccy: Currency, c: Ctx): string => gbp(convert(String(n), ccy, 'GBP', c.h.rates));
const todayLine = (c: Ctx): string => `today, ${dayLabel(c.h.today)}`;
const plusDays = (iso: string, days: number): string =>
	new Date(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** The next day of the month on or after today, as an ISO date. */
export function nextOnDay(today: string, day: number): string {
	const [y = 0, m = 1, d = 1] = today.split('-').map(Number);
	const month = d <= day ? m : m + 1;
	const date = new Date(Date.UTC(y, month - 1, day));
	return date.toISOString().slice(0, 10);
}

const SYMBOLS: Readonly<Record<string, Currency>> = { '£': 'GBP', '₹': 'INR', $: 'USD', '€': 'EUR' };

/** An amount typed in words: "£5,000", "2600", "₹1,20,000", "1.5k", "5 lakh". Undefined when there is none. */
export function amountIn(text: string): { n: number; ccy?: Currency } | undefined {
	const m = /([£₹$€])?\s?(\d[\d,]*(?:\.\d+)?)\s*(k|lakh|crore)?\b/i.exec(text);
	if (!m?.[2]) return undefined;
	heard(m[0].slice(m[0].indexOf(m[2]))); // MA-372 (R1-f2): the figure and its scale, hidden in the member's message
	const scale = { k: 1_000, lakh: 100_000, crore: 10_000_000 }[(m[3] ?? '').toLowerCase()] ?? 1;
	const n = Number(m[2].replaceAll(',', '')) * scale;
	const ccy = m[1] ? SYMBOLS[m[1]] : undefined;
	return ccy ? { n, ccy } : { n };
}

/** Who Joint is (MA-380): the members who hold the household's shared records together, the set of owners most of
 * them share, in the household's order; the first two members while nothing is shared. Never a name written here. */
export function jointIds(h: StubHousehold): string[] {
	const seen = new Map<string, number>();
	for (const r of [...h.assets, ...h.debts]) {
		if (r.owners.length < 2) continue;
		const key = r.owners
			.map(([id]) => id)
			.sort()
			.join(' ');
		seen.set(key, (seen.get(key) ?? 0) + 1);
	}
	const top = [...seen.entries()].sort((a, b) => b[1] - a[1])[0]?.[0].split(' ');
	const ids = h.members.map((m) => m.id);
	return top ? ids.filter((id) => top.includes(id)) : ids.slice(0, 2);
}

/** Who it is: the household's members, then Joint. */
function whoseChips(c: Ctx): DraftChip[] {
	return [...c.h.members.map((m) => ({ id: m.id, label: m.name })), { id: 'joint', label: 'Joint' }];
}

function whoseSlot(after: string, c: Ctx): Slot {
	return {
		key: 'whose',
		after,
		q: 'Whose is it?',
		chips: whoseChips(c),
		hint: 'Or type it below. Joint asks the shares next, half each unless you say.',
		prompt: 'Or type whose',
		read(text) {
			const t = text.toLowerCase();
			if (/\b(joint|both|half each|ours)\b/.test(t)) return 'joint';
			return (
				c.h.members.find((m) => t.includes(m.name.toLowerCase()))?.id ??
				(/\b(me|mine|my)\b/.test(t) ? c.h.me : undefined)
			);
		}
	};
}

function sharesSlot(c: Ctx): Slot {
	const [a, b] = jointIds(c.h).map((id) => c.h.member(id));
	const split = `like “${a?.name ?? ''} 60, ${b?.name ?? ''} 40”`;
	return {
		key: 'shares',
		after: 'whose',
		q: 'How is it shared?',
		chips: [
			{ id: 'half', label: 'Half each' },
			{ id: 'split', label: 'Another split' }
		],
		follow: {
			split: {
				q: 'How is it shared?',
				hint: `Type the shares, ${split}. They must add up to 100%.`,
				prompt: 'Type the shares'
			}
		},
		hint: `Or type the shares below, ${split}. They must add up to 100%.`,
		prompt: 'Or type the shares',
		read(text) {
			if (/\bhalf\b|50\s*\/\s*50/i.test(text)) return 'half';
			const nums = [...text.matchAll(/(\d+(?:\.\d+)?)\s*%?/g)].map((m) => Number(m[1]));
			if (nums.length !== 2) return undefined;
			const [x = 0, y = 0] = nums;
			const sum = x + y;
			if (sum !== 100) return { again: `Those add up to ${String(sum)}%. They must add up to 100%: type them again.` };
			// whoever is named first takes the first share
			const firstIsB = b !== undefined && text.toLowerCase().startsWith(b.name.toLowerCase());
			return String(firstIsB ? y : x);
		}
	};
}

/** The owners an answer gives: one member, or Joint's two with their shares. */
export function ownersOf(a: Answers, c: Ctx): Share[] {
	const [x, y] = jointIds(c.h);
	if (!x || !y) return [[c.h.me, 100]];
	if (a.whose !== 'joint') return [[a.whose ?? c.h.me, 100]];
	const first = a.shares === undefined || a.shares === 'half' ? 50 : Number(a.shares);
	return [
		[x, first],
		[y, 100 - first]
	];
}

/** The Whose line, each name the household's: "Akash, all of it", "Joint, Akash and Mashu" while the shares are asked,
 * "Akash 60% · Mashu 40%". */
export function whoseText(a: Answers, c: Ctx): string {
	const name = (id: string) => c.h.member(id)?.name ?? id;
	const owners = ownersOf(a, c);
	if (a.whose !== 'joint' || owners.length < 2)
		return `${name(a.whose === 'joint' ? c.h.me : (a.whose ?? c.h.me))}, all of it`;
	const names = owners.map(([m]) => name(m));
	if (a.shares === undefined) return `Joint, ${names.join(' and ')}`;
	if (a.shares === 'half') return `${names.join(' and ')}, half each`;
	return owners.map(([m, p]) => `${name(m)} ${String(p)}%`).join(' · ');
}

const ownerTech = (a: Answers, c: Ctx, how: string): string =>
	`${ownersOf(a, c)
		.map(([m, p]) => `${m} ${String(p)}%`)
		.join(' · ')} · ${how}`;

const whoseLines = (a: Answers, c: Ctx, mark: Mark = 'answer'): DraftLine[] =>
	a.whose ? [{ key: 'whose', label: 'Whose', value: whoseText(a, c), mark }] : [];

const whoseSlots = (a: Answers, c: Ctx, after: string): Slot[] =>
	a.whose === 'joint' ? [whoseSlot(after, c), sharesSlot(c)] : [whoseSlot(after, c)];

const READY = 'Nothing is saved until you tap Confirm. Confirm saves exactly these lines.';
const WAITS = 'Nothing is saved until you tap Confirm.';

/** "£5,000 in Monzo savings" (board section 1): the balance and the bank from the message, the day, the country and
 * the liquidity worked out, and one question: whose. */
const MONZO_WORDS = /([£₹$€]?\s?[\d,]+(?:\.\d+)?)\s+in\s+monzo/i;
const MONZO: RecordSpec = {
	id: 'monzo_savings',
	match: MONZO_WORDS,
	over: () => 'New savings',
	title: (a) => `Instant access savings · ${a.bank ?? 'Monzo'}`,
	start(words) {
		const m = MONZO_WORDS.exec(words);
		const said = (m?.[1] ?? '').trim();
		return { balance: String(amountIn(said)?.n ?? 0), said };
	},
	slots: (a, c) => whoseSlots(a, c, 'counts'),
	edits: () => [
		{
			key: 'balance',
			after: 'balance',
			q: 'How much is in it?',
			chips: [],
			hint: '',
			prompt: 'Type the balance',
			read(text) {
				const m = amountIn(text);
				if (!m) return undefined;
				return m.ccy && m.ccy !== 'GBP'
					? { again: 'It is held in pounds: type the balance in pounds, like “£5,000”.' }
					: String(m.n);
			}
		},
		{
			key: 'bank',
			after: 'bank',
			q: 'Which bank is it with?',
			chips: [],
			hint: '',
			prompt: 'Type the bank',
			read: (text) => text.trim() || undefined
		}
	],
	lines: (a, c) => [
		{
			key: 'balance',
			label: 'Balance',
			value: money(a.balance ?? '0', 'GBP'),
			mark: a.edited === 'balance' ? 'answer' : 'said'
		},
		{ key: 'bank', label: 'Bank', value: a.bank ?? 'Monzo', mark: a.bank ? 'answer' : 'said' },
		{ key: 'asof', label: 'As of', value: todayLine(c), mark: 'worked' },
		{ key: 'where', label: 'Where', value: 'UK, in pounds', mark: 'worked' },
		{ key: 'counts', label: 'Counts as', value: 'liquid: you can take it out any time', mark: 'worked' },
		...whoseLines(a, c)
	],
	saved: (a, c) => [
		{ key: 'balance', label: 'Balance', value: money(a.balance ?? '0', 'GBP'), mark: 'said' },
		{ key: 'bank', label: 'Bank', value: a.bank ?? 'Monzo', mark: 'said' },
		{ key: 'asof', label: 'As of', value: dayLabel(c.h.today), mark: 'said' },
		{ key: 'where', label: 'Where', value: 'UK, in pounds', mark: 'said' },
		{ key: 'counts', label: 'Counts as', value: 'liquid', mark: 'said' },
		...whoseLines(a, c, 'said')
	],
	hint: () => READY,
	plain: (a) => `instant access savings at ${a.bank ?? 'Monzo'}, ${money(a.balance ?? '0', 'GBP')}, as of today`,
	tech: (a, c) => [
		{ label: 'Kind', value: 'savings_account · v1' },
		{ label: 'Tool', value: 'draft_record' },
		{
			label: `“${a.said ?? ''}”`,
			value: `${Number(a.balance ?? 0).toFixed(2)} GBP · ${a.edited === 'balance' ? 'your answer' : 'parsed'}`
		},
		{
			label: '“Monzo”',
			value: `institution ${(a.bank ?? 'Monzo').toLowerCase()} · ${a.bank ? 'your answer' : 'parsed'}`
		},
		{ label: 'As of', value: `${c.h.today} · default: today` },
		{ label: 'Liquidity', value: 'liquid · from the kind' },
		{ label: 'Owner', value: a.whose ? ownerTech(a, c, 'your answer') : 'not given yet' }
	],
	asset: (a, c) => ({
		id: a.bank ? `savings_${a.bank.toLowerCase().replace(/[^a-z0-9]+/g, '_')}` : 'monzo_savings',
		kind: 'savings_account',
		name: `Instant access savings · ${a.bank ?? 'Monzo'}`,
		country: 'UK',
		ccy: 'GBP',
		owners: ownersOf(a, c),
		value: Number(a.balance ?? 0),
		liquidity: 'liquid'
	})
};

const PUNE_F = figure('pune') as StubAsset & {
	valued: string;
	valuation_due: string;
	bought: [string, number];
	rent_month: number;
};
const ordinal = (d: number): string =>
	`${String(d)}${[1, 21, 31].includes(d) ? 'st' : [2, 22].includes(d) ? 'nd' : [3, 23].includes(d) ? 'rd' : 'th'}`;

/** The Pune flat (board section 2): one sentence gives the owners, the value, the purchase and the rent; the pounds, the
 * country and the next valuation are worked out, and the rent day is the one optional line. */
const PUNE: RecordSpec = {
	id: 'pune',
	match: /\bflat in pune\b/i,
	over: () => 'New property',
	title: () => PUNE_F.name,
	start: () => ({}),
	slots: () => [
		{
			key: 'rentday',
			after: 'rentday',
			q: 'Which day of the month does the rent arrive?',
			chips: [{ id: 'skip', label: 'Skip for now' }],
			hint: 'Not needed to save: you can confirm without it, and the rent’s monthly check-in waits for it. Type the day below.',
			prompt: 'Or type the rent day',
			optional: true,
			read(text) {
				const d = Number(/(\d{1,2})/.exec(text)?.[1] ?? NaN);
				return d >= 1 && d <= 31 ? String(d) : undefined;
			}
		}
	],
	lines(a, c) {
		const v = PUNE_F.value;
		const [boughtOn, boughtFor] = PUNE_F.bought;
		const day = a.rentday && a.rentday !== 'skip' ? Number(a.rentday) : undefined;
		return [
			{ key: 'owners', label: 'Owners', value: whoseText({ whose: 'joint', shares: '50' }, c), mark: 'said' },
			{ key: 'valued', label: 'Valued', value: `${inr(v)}, ${monthOf(PUNE_F.valued)}`, mark: 'said' },
			{ key: 'bought', label: 'Bought', value: `${inr(boughtFor)}, ${monthOf(boughtOn)}`, mark: 'said' },
			{ key: 'rent', label: 'Rent in', value: `${inr(PUNE_F.rent_month)} a month, shared`, mark: 'said' },
			{ key: 'gbp', label: 'In pounds', value: inPounds(v, 'INR', c), mark: 'worked', note: rateNote('INR', c) },
			{ key: 'counts', label: 'Counts as', value: 'India, in rupees; locked', mark: 'worked' },
			{
				key: 'nextval',
				label: 'Next valuation',
				value: `was due ${monthOf(PUNE_F.valuation_due)}`,
				mark: 'worked',
				note: `six months on, so it asks you ${dayLabel(c.h.today)}`
			},
			day
				? { key: 'rentday', label: 'Rent day', value: `the ${ordinal(day)} of each month`, mark: 'answer' }
				: { key: 'rentday', label: 'Rent day', value: 'not given', mark: 'optional' }
		];
	},
	saved(a, c) {
		return PUNE.lines(a, c).map((l) => ({ ...l, mark: 'said' as const }));
	},
	hint: () => WAITS,
	plain: () => `the flat in Pune, half each, valued at ${inr(PUNE_F.value)}`,
	tech: (a, c) => [
		{ label: 'Kind', value: 'property · v1' },
		{ label: 'Tool', value: 'draft_record' },
		{ label: '“1.1 crore in January”', value: `${PUNE_F.value.toFixed(2)} INR · ${PUNE_F.valued} · parsed` },
		{ label: '“bought July 2015 for 65 lakh”', value: '6500000.00 INR · 2015-07-01 · parsed' },
		{ label: '“18k a month”', value: `${PUNE_F.rent_month.toFixed(2)} INR monthly · parsed` },
		{ label: 'Owners', value: ownerTech({ whose: 'joint', shares: 'half' }, c, 'from your message') },
		{
			label: 'Rent day',
			value: a.rentday && a.rentday !== 'skip' ? `${a.rentday} · your answer` : 'not given · optional'
		}
	],
	asset: (a, c) => ({
		...PUNE_F,
		owners: ownersOf({ whose: 'joint', shares: 'half' }, c),
		...(a.rentday && a.rentday !== 'skip' ? { rent_day: Number(a.rentday) } : {})
	})
};

const FD = figure('sbi_fd') as StubAsset & {
	principal: number;
	rate: number;
	opened: string;
	matures: string;
	at_maturity: number;
};
const INTEREST: Readonly<Record<string, string>> = {
	added: 'added to it, every quarter',
	paid: 'paid out, every quarter',
	maturity: 'all at maturity'
};

/** The SBI deposit (board section 3): whose first, then how the interest is paid, the last thing needed; what it is
 * worth today and at maturity follow from it, as the figure set has them. */
const SBI: RecordSpec = {
	id: 'sbi_fd',
	match: /\bsbi\b.*\b(fd|fixed deposit)\b/i,
	over: () => 'New fixed deposit',
	title: () => FD.name,
	start: () => ({}),
	slots: (a, c) => [
		...whoseSlots(a, c, 'matures'),
		{
			key: 'interest',
			after: 'interest',
			q: 'How is the interest paid?',
			chips: [
				{ id: 'added', label: 'Added to it, every quarter' },
				{ id: 'paid', label: 'Paid out, every quarter' },
				{ id: 'maturity', label: 'All at maturity' }
			],
			hint: 'Whose is answered. This is the last thing MyPaisa needs: what it is worth today follows from it.',
			prompt: 'Or type how the interest is paid',
			read(text) {
				if (/paid out|pay(s)? out|payout|monthly|income/i.test(text)) return 'paid';
				if (/maturity|at the end/i.test(text)) return 'maturity';
				return /added|compound|reinvest|cumulative/i.test(text) ? 'added' : undefined;
			}
		}
	],
	lines(a, c) {
		const principal = FD.principal;
		const opened = FD.opened;
		const matures = FD.matures;
		const head: DraftLine[] = [
			{ key: 'principal', label: 'Principal', value: inr(principal), mark: 'said' },
			{ key: 'rate', label: 'Rate', value: `${(FD.rate * 100).toFixed(1)}% a year`, mark: 'said' },
			{ key: 'opened', label: 'Opened', value: dayLabel(opened, true), mark: 'worked', note: 'the last 10 March' },
			{ key: 'matures', label: 'Matures', value: dayLabel(matures, true), mark: 'worked', note: 'three years on' },
			...whoseLines(a, c)
		];
		const counts: DraftLine = {
			key: 'counts',
			label: 'Counts as',
			value: `India, in rupees; locked until ${dayLabel(matures, true).slice(4)}`,
			mark: 'worked'
		};
		if (!a.interest) {
			return [
				...head,
				{ key: 'interest', label: 'Interest', value: 'not given', mark: 'needed' },
				{ key: 'worth', label: 'Worth today', value: 'once the interest is known', mark: 'worked' },
				counts,
				{
					key: 'maturity',
					label: 'At maturity',
					value: 'it asks you then',
					mark: 'worked',
					note: 'renew, pay out or move'
				}
			];
		}
		const paid = a.interest === 'paid';
		const worth = paid ? principal : FD.value;
		const end = paid ? principal : FD.at_maturity;
		return [
			...head,
			{ key: 'interest', label: 'Interest', value: INTEREST[a.interest] ?? '', mark: 'answer' },
			{
				key: 'worth',
				label: 'Worth today',
				value: inr(worth),
				mark: 'worked',
				note: paid ? 'the interest is paid out, so it stays the principal' : 'two quarters added since 10 Mar'
			},
			{ key: 'gbp', label: 'In pounds', value: inPounds(worth, 'INR', c), mark: 'worked', note: rateNote('INR', c) },
			{
				key: 'maturity',
				label: 'At maturity',
				value: inr(end),
				mark: 'worked',
				note: `${dayLabel(matures, true)}; it asks you then: renew, pay out or move`
			},
			counts
		];
	},
	saved: (a, c) =>
		SBI.lines(a, c)
			.filter((l) => l.key !== 'gbp' && l.key !== 'counts')
			.map((l) => ({ key: l.key, label: l.label, value: l.value, mark: 'said' as const })),
	hint: () => READY,
	plain: () => `a fixed deposit at SBI, ${inr(FD.principal)} at 7.1% from ${dayLabel(FD.opened, true)}`,
	tech: (a, c) => [
		{ label: 'Kind', value: 'fixed_deposit · v1' },
		{ label: 'Tool', value: 'draft_record' },
		{ label: '“5 lakh”', value: `${FD.principal.toFixed(2)} INR · parsed` },
		{ label: '“7.1%”', value: `${String(FD.rate)} a year · parsed` },
		{ label: '“3 years from 10 March”', value: `${FD.opened} to ${FD.matures} · derived` },
		{ label: 'Owner', value: a.whose ? ownerTech(a, c, 'your answer') : 'not given yet' },
		{ label: 'Interest', value: a.interest ? `${a.interest} · your answer` : 'not given yet' }
	],
	asset(a, c) {
		const paid = a.interest === 'paid';
		return {
			...FD,
			owners: ownersOf(a, c),
			value: paid ? FD.principal : FD.value,
			at_maturity: paid ? FD.principal : FD.at_maturity
		};
	}
};

const FUND = figure('ppfas') as StubAsset & { account: string; units: number; nav: number; sip: [number, number] };
const [[FUND_OWNER]] = FUND.owners as [Share];
/** Units as the board writes them: "6,437.512". */
export function unitsText(n: number): string {
	const [whole = '0', part = ''] = n.toFixed(3).split('.');
	return `${whole.replace(/\B(?=(\d{3})+$)/g, ',')}.${part}`;
}
const NAV_DAY = dayLabel(figures.clock.prices_as_of);

function stepText(a: Answers): string {
	const s = a.stepup ?? '';
	if (s === 'none') return 'no step-up';
	if (s.startsWith('amount:')) return `steps up ${inr(Number(s.slice(7)))} a year`;
	if (s.startsWith('pct:')) return `steps up ${s.slice(4)}% a year`;
	return '';
}

/** A member's fund, registered by an admin (board section 4): the owner named twice, its NAV looked up, its worth worked out
 * from it, and its SIP a commitment whose next buy the SIP's check-in asks about. The step-up is the optional line. */
const PPFAS: RecordSpec = {
	id: 'ppfas',
	match: /\bparag parikh\b/i,
	over: (c) => `New mutual fund · for ${ownerName(FUND, c)}`,
	title: () => FUND.name,
	start: () => ({}),
	slots: () => [
		{
			key: 'stepup',
			after: 'stepup',
			q: 'Does the SIP step up each year?',
			chips: [
				{ id: 'none', label: 'No step-up' },
				{ id: 'amount', label: 'By an amount' },
				{ id: 'pct', label: 'By a percentage' }
			],
			follow: {
				amount: {
					q: 'By how much each year?',
					hint: 'Type the amount, like “₹1,000”. The SIP goes up by it every year.',
					prompt: 'Type the step-up'
				},
				pct: {
					q: 'By what percentage each year?',
					hint: 'Type it, like “10%”. The SIP goes up by it every year.',
					prompt: 'Type the step-up'
				}
			},
			hint: `Not needed to save: without one the SIP stays ${inr(FUND.sip[0])} a month.`,
			prompt: 'Or type the step-up',
			optional: true,
			read(text, pending) {
				if (!pending && /\b(no|none)\b/i.test(text)) return 'none';
				const pct =
					/(\d+(?:\.\d+)?)\s*%/.exec(text)?.[1] ?? (pending === 'pct' ? /(\d+(?:\.\d+)?)/.exec(text)?.[1] : undefined);
				if (pct && pending !== 'amount') return `pct:${pct}`;
				const n = amountIn(text)?.n;
				return n ? `amount:${String(n)}` : undefined;
			}
		}
	],
	lines(a, c) {
		const [sip, on] = FUND.sip;
		const step = stepText(a);
		return [
			{ key: 'whose', label: 'Whose', value: `${ownerName(FUND, c)}, all of it`, mark: 'said' },
			{ key: 'folio', label: 'Folio', value: FUND.account, mark: 'said' },
			{ key: 'units', label: 'Units', value: unitsText(FUND.units), mark: 'said' },
			{
				key: 'nav',
				label: 'NAV',
				value: money(FUND.nav.toFixed(2), 'INR'),
				mark: 'looked',
				note: `AMFI, ${NAV_DAY}`
			},
			{
				key: 'worth',
				label: 'Worth',
				value: inr(FUND.value),
				mark: 'worked',
				note: `${unitsText(FUND.units)} units × ${money(FUND.nav.toFixed(2), 'INR')}`
			},
			{
				key: 'gbp',
				label: 'In pounds',
				value: inPounds(FUND.value, 'INR', c),
				mark: 'worked',
				note: rateNote('INR', c)
			},
			{ key: 'counts', label: 'Counts as', value: 'India, in rupees; liquid', mark: 'worked' },
			{ key: 'sip', label: 'SIP', value: `${inr(sip)} on the ${ordinal(on)}, monthly`, mark: 'said' },
			{
				key: 'nextsip',
				label: 'Next SIP',
				value: dayLabel(nextOnDay(c.h.today, on)),
				mark: 'worked',
				note: 'a commitment: each buy is recorded when you say it went through'
			},
			step
				? { key: 'stepup', label: 'Step-up', value: step, mark: 'answer' }
				: { key: 'stepup', label: 'Step-up', value: 'not given', mark: 'optional' }
		];
	},
	saved(a, c) {
		const [sip, on] = FUND.sip;
		const step = stepText(a);
		const nav = `${money(FUND.nav.toFixed(2), 'INR')}, ${NAV_DAY}`;
		const sipText = `${inr(sip)} on the ${ordinal(on)}, monthly${step ? `, ${step}` : ''}`;
		return PPFAS.lines(a, c)
			.filter((l) => !['gbp', 'counts', 'stepup'].includes(l.key))
			.map((l) => ({
				key: l.key,
				label: l.label,
				value: l.key === 'nav' ? nav : l.key === 'sip' ? sipText : l.value,
				mark: 'said' as const
			}));
	},
	hint: (_a, c) => {
		const me = c.h.member(c.h.me)?.name ?? '';
		const owner = ownerName(FUND, c);
		return `Confirm saves it as ${owner}’s, registered by you, ${me}. ${owner} sees it in their view; only an admin can change it.`;
	},
	savedNote: (_a, c) =>
		`${ownerName(FUND, c)}’s now, registered by you. On ${dayLabel(nextOnDay(c.h.today, FUND.sip[1]))} the SIP asks whether it went through, and its buy is recorded at that day’s NAV.`,
	plain: () => `${FUND.name}, ${String(FUND.units)} units, ${inr(FUND.value)}`,
	legend: ['looked'],
	tech: (a, c) => [
		{ label: 'Kind', value: 'mutual_fund · v1' },
		{ label: 'Tool', value: 'draft_record' },
		{ label: '“6,437.512 units”', value: `${String(FUND.units)} units · parsed` },
		{ label: 'NAV', value: `${FUND.nav.toFixed(2)} INR · AMFI ${figures.clock.prices_as_of} · looked up` },
		{ label: '“a SIP of 10k on the 10th”', value: `${FUND.sip[0].toFixed(2)} INR monthly, day 10 · parsed` },
		{ label: 'Owner', value: ownerTech({ whose: FUND_OWNER }, c, 'from your message') },
		{ label: 'Actor', value: `${c.h.me} · admin` },
		{ label: 'Step-up', value: a.stepup ? `${a.stepup} · your answer` : 'not given · optional' }
	],
	asset: () => FUND
};

function ownerName(f: StubAsset, c: Ctx): string {
	const [[id]] = f.owners as [Share];
	return c.h.member(id)?.name ?? id;
}

const SHARES_F = figure('infosys') as StubAsset & { account: string; units: number; price: number };

function costLine(a: Answers): DraftLine {
	const cost = a.cost ?? '';
	if (cost.startsWith('estimate:')) {
		return {
			key: 'cost',
			label: 'Cost',
			value: inr(Number(cost.slice(9))),
			mark: 'estimate',
			note: 'your own figure, kept as yours'
		};
	}
	if (cost.startsWith('buys:')) return { key: 'cost', label: 'Past buys', value: `“${cost.slice(5)}”`, mark: 'answer' };
	return { key: 'cost', label: 'Return', value: 'no history yet', mark: 'optional' };
}

/** Infosys (board section 5): the price looked up, the worth worked out from it, and no history: the agent asks for
 * past buys or an estimate, the member's own figure kept and marked "your estimate". */
const INFOSYS: RecordSpec = {
	id: 'infosys',
	match: /\binfosys\b/i,
	over: () => 'New shares',
	title: () => SHARES_F.name,
	start: () => ({}),
	slots: () => [
		{
			key: 'cost',
			after: 'cost',
			q: 'What did they cost?',
			chips: [
				{ id: 'buys', label: 'Add past buys' },
				{ id: 'estimate', label: 'Give an estimate' },
				{ id: 'skip', label: 'Skip for now' }
			],
			follow: {
				buys: {
					q: 'When did you buy them, how many, and at what price?',
					hint: 'Type each buy, like “60 in Mar 2021 at ₹1,350”. MyPaisa works out the return from them.',
					prompt: 'Type your past buys'
				},
				estimate: {
					q: 'What did they cost in all?',
					hint: 'Type the total you paid, like “₹1,20,000”. It is kept as your estimate.',
					prompt: 'Type what they cost'
				}
			},
			hint: 'With your past buys MyPaisa works out the return. An estimate of your own is kept, and marked “your estimate” wherever it shows; the engine never makes one up.',
			prompt: 'Or type what they cost',
			optional: true,
			read(text, pending) {
				if (pending === 'buys') return text.trim() ? `buys:${text.trim()}` : undefined;
				const n = amountIn(text)?.n;
				return n ? `estimate:${String(n)}` : undefined;
			}
		}
	],
	lines: (a, c) => [
		{ key: 'shares', label: 'Shares', value: String(SHARES_F.units), mark: 'said' },
		{ key: 'account', label: 'Account', value: SHARES_F.account, mark: 'said' },
		{ key: 'whose', label: 'Whose', value: whoseText({ whose: c.h.me }, c), mark: 'said' },
		{
			key: 'price',
			label: 'Price',
			value: money(SHARES_F.price.toFixed(2), 'INR'),
			mark: 'looked',
			note: `NSE close, ${NAV_DAY}`
		},
		{
			key: 'worth',
			label: 'Worth',
			value: inr(SHARES_F.value),
			mark: 'worked',
			note: `${String(SHARES_F.units)} × ${money(SHARES_F.price.toFixed(2), 'INR')}`
		},
		{
			key: 'gbp',
			label: 'In pounds',
			value: inPounds(SHARES_F.value, 'INR', c),
			mark: 'worked',
			note: rateNote('INR', c)
		},
		{ key: 'counts', label: 'Counts as', value: 'India, in rupees; liquid', mark: 'worked' },
		costLine(a)
	],
	saved: (a, c) =>
		INFOSYS.lines(a, c)
			.filter((l) => l.key !== 'gbp' && l.key !== 'counts' && !(l.key === 'cost' && l.mark === 'optional'))
			.map((l) => (l.key === 'price' ? { ...l, value: `${l.value}, ${NAV_DAY}` } : l))
			.map((l) => (l.mark === 'estimate' ? l : { key: l.key, label: l.label, value: l.value, mark: 'said' as const })),
	hint: () => WAITS,
	legend: ['looked', 'estimate'],
	plain: () => `${String(SHARES_F.units)} Infosys shares at Zerodha, ${inr(SHARES_F.value)}`,
	tech: (a) => [
		{ label: 'Kind', value: 'share · v1' },
		{ label: 'Tool', value: 'draft_record' },
		{ label: '“120 Infosys shares”', value: `${String(SHARES_F.units)} units · INFY · parsed` },
		{
			label: 'Price',
			value: `${SHARES_F.price.toFixed(2)} INR · NSE ${figures.clock.prices_as_of} · looked up`
		},
		{ label: 'Cost', value: a.cost ? `${a.cost.replace(/:.*/, '')} · your answer` : 'not given · optional' }
	],
	asset: () => SHARES_F
};

const HELD: Readonly<Record<'USD' | 'EUR', { name: string; title: string; word: string }>> = {
	USD: { name: 'US dollars', title: 'Dollar account · Wise', word: 'dollars' },
	EUR: { name: 'euros', title: 'Euro account · Wise', word: 'euros' }
};
const heldOf = (a: Answers): 'USD' | 'EUR' => (a.ccy === 'EUR' ? 'EUR' : 'USD');

/** A record held in dollars or euros (board section 5): the balance is the one question, and the pounds line waits for
 * it at the day's ECB rate (MA-213's stub). */
const WISE: RecordSpec = {
	id: 'wise',
	match: /\b(dollar|euro)s? account at wise\b/i,
	over: () => 'New savings',
	title: (a) => HELD[heldOf(a)].title,
	start: (words) => ({ ccy: /euro/i.test(words) ? 'EUR' : 'USD' }),
	slots: (a) => {
		const ccy = heldOf(a);
		const word = HELD[ccy].word;
		return [
			{
				key: 'balance',
				after: 'balance',
				q: `How much is in it, in ${word}?`,
				chips: [],
				hint: `Type it below. It stays in ${word}; the pounds line follows each day’s ECB rate.`,
				prompt: `Type the balance in ${word}`,
				read(text) {
					const m = amountIn(text);
					if (!m) return undefined;
					if (m.ccy && m.ccy !== ccy) {
						return { again: `It is held in ${word}: type the balance in ${word}, like “${money(2600, ccy)}”.` };
					}
					return String(m.n);
				}
			}
		];
	},
	lines(a, c) {
		const ccy = heldOf(a);
		const n = a.balance === undefined ? undefined : Number(a.balance);
		return [
			{ key: 'bank', label: 'Bank', value: 'Wise', mark: 'said' },
			{ key: 'held', label: 'Held in', value: HELD[ccy].name, mark: 'said' },
			{ key: 'whose', label: 'Whose', value: whoseText({ whose: c.h.me }, c), mark: 'said' },
			{ key: 'where', label: 'Where', value: 'UK', mark: 'worked', note: 'from Wise, a UK account' },
			{ key: 'counts', label: 'Counts as', value: 'liquid: you can take it out any time', mark: 'worked' },
			n === undefined
				? { key: 'balance', label: 'Balance', value: 'not given', mark: 'needed' }
				: { key: 'balance', label: 'Balance', value: money(n, ccy), mark: 'answer' },
			{
				key: 'gbp',
				label: 'In pounds',
				value: n === undefined ? 'once the balance is given' : inPounds(n, ccy, c),
				mark: 'worked',
				note: rateNote(ccy, c)
			}
		];
	},
	saved: (a, c) =>
		WISE.lines(a, c).map((l) => ({
			key: l.key,
			label: l.label,
			value: l.key === 'counts' ? 'liquid' : l.value,
			mark: 'said' as const
		})),
	hint: () => READY,
	plain: (a) =>
		`a ${HELD[heldOf(a)].word.slice(0, -1)} account at Wise${a.balance ? `, ${money(a.balance, heldOf(a))}` : ''}`,
	tech: (a, c) => [
		{ label: 'Kind', value: 'savings_account · v1' },
		{ label: 'Tool', value: 'draft_record' },
		{ label: '“Wise”', value: 'institution wise · parsed' },
		{ label: 'Currency', value: `${heldOf(a)} · parsed` },
		{ label: 'Rate', value: `${c.h.rates.perPound[heldOf(a)]} ${heldOf(a)} per GBP · ECB ${c.h.rates.day}` },
		{
			label: 'Balance',
			value: a.balance ? `${Number(a.balance).toFixed(2)} ${heldOf(a)} · your answer` : 'not given yet'
		}
	],
	asset: (a, c) => ({
		id: `wise_${heldOf(a).toLowerCase()}`,
		kind: 'savings_account',
		name: HELD[heldOf(a)].title,
		country: 'UK',
		ccy: heldOf(a),
		owners: [[c.h.me, 100]],
		value: Number(a.balance ?? 0),
		liquidity: 'liquid'
	})
};

/** NS&I Premium Bonds for another member, once the kind is approved (board section 6): how much they hold is the one question;
 * they are held in pounds only. The figure set holds no Premium Bonds, so no amount is drawn until it is typed. */
const BONDS: RecordSpec = {
	id: 'premium_bonds',
	match: /(?!)/,
	over: (c) => `New Premium Bonds · for ${bondsOwner(c)}`,
	title: () => 'NS&I Premium Bonds',
	start: () => ({}),
	slots: (_a, c) => [
		{
			key: 'balance',
			after: 'balance',
			q: `How much does ${bondsOwner(c)} hold?`,
			chips: [],
			hint: 'Type it below, in pounds: Premium Bonds are held in pounds only.',
			prompt: `Type how much ${bondsOwner(c)} holds`,
			read(text) {
				const m = amountIn(text);
				if (!m) return undefined;
				if (m.ccy && m.ccy !== 'GBP')
					return { again: 'Premium Bonds are held in pounds only: type it in pounds, like “£2,000”.' };
				return String(m.n);
			}
		}
	],
	lines: (a, c) => [
		{ key: 'whose', label: 'Whose', value: `${bondsOwner(c)}, all of it`, mark: 'said' },
		{ key: 'held', label: 'Held at', value: 'NS&I', mark: 'said' },
		{ key: 'asof', label: 'As of', value: todayLine(c), mark: 'worked' },
		{ key: 'where', label: 'Where', value: 'UK, in pounds', mark: 'worked' },
		{ key: 'counts', label: 'Counts as', value: 'liquid: you can take it out any time', mark: 'worked' },
		a.balance === undefined
			? { key: 'balance', label: 'Holding', value: 'not given', mark: 'needed' }
			: { key: 'balance', label: 'Holding', value: money(a.balance, 'GBP'), mark: 'answer' }
	],
	saved: (a, c) =>
		BONDS.lines(a, c).map((l) => ({
			key: l.key,
			label: l.label,
			value: l.key === 'asof' ? dayLabel(c.h.today) : l.key === 'counts' ? 'liquid' : l.value,
			mark: 'said' as const
		})),
	hint: (_a, c) =>
		`Confirm saves them as ${bondsOwner(c)}’s, registered by you. ${bondsOwner(c)} sees them in their view.`,
	plain: (a) => `NS&I Premium Bonds${a.balance ? `, ${money(a.balance, 'GBP')}` : ''}`,
	tech: (a, c) => [
		{ label: 'Kind', value: 'premium_bonds · v1 · approved' },
		{ label: 'Tool', value: 'draft_record' },
		{ label: 'Owner', value: `${bondsOwnerId(c)} 100% · from your message` },
		{ label: 'Holding', value: a.balance ? `${Number(a.balance).toFixed(2)} GBP · your answer` : 'not given yet' }
	],
	asset: (a, c) => ({
		id: 'premium_bonds',
		kind: 'premium_bonds',
		name: 'NS&I Premium Bonds',
		country: 'UK',
		ccy: 'GBP',
		owners: [[bondsOwnerId(c), 100]],
		value: Number(a.balance ?? 0),
		liquidity: 'liquid'
	})
};

/** The member the bonds are for: the household's first member who is not the one signed in. */
const bondsOwnerId = (c: Ctx): string => c.h.members.find((m) => m.id !== c.h.me)?.id ?? c.h.me;
export const bondsOwner = (c: Ctx): string => c.h.member(bondsOwnerId(c))?.name ?? '';

/** Every spec the chat can start from a sentence, in the order it tries them. */
export const SPECS: readonly RecordSpec[] = [MONZO, PUNE, SBI, PPFAS, INFOSYS, WISE];
export const BONDS_SPEC = BONDS;

export function specFor(words: string): RecordSpec | undefined {
	return SPECS.find((s) => s.match.test(words));
}

/** The kind MyPaisa does not know yet, proposed from the templates (board section 6). */
export const BONDS_WORDS = /\bpremium bonds\b/i;
export const KIND = {
	title: 'NS&I Premium Bonds',
	about:
		'A kind is data: approving it adds no screen and no form. Then any admin can register Premium Bonds for anyone.',
	lines: [
		{ label: 'Built from', value: 'Cash, at the last figure given' },
		{ label: 'Interest', value: 'none' },
		{ label: 'Prizes', value: 'income, in the budget' },
		{ label: 'Where', value: 'UK, in pounds; counts as liquid' },
		{ label: 'It asks', value: 'whose, and how much; the date is today unless said' }
	],
	change: 'Add a kind: NS&I Premium Bonds',
	tech: [
		{ label: 'Kind', value: 'premium_bonds · v1 · proposed' },
		{ label: 'Template', value: 'cash · at the last figure given' },
		{ label: 'Tool', value: 'propose_kind' },
		{ label: 'Cases', value: '24 · from its field spec · on the seed household' },
		{ label: 'Second check', value: 'bound to this change · five minutes' }
	]
} as const;

/** The 24 generated cases, by group (ARCHITECTURE §21.5): 8 phrasings, the 4 currencies, 6 date forms, 6 with a field
 * missing. They are test phrasings on the seed household, not the household's money. */
export const CHECK_GROUPS: readonly Pick<CheckGroup, 'name' | 'total'>[] = [
	{ name: 'Phrasings', total: 8 },
	{ name: 'Currencies', total: 4 },
	{ name: 'Dates', total: 6 },
	{ name: 'A missing field', total: 6 }
];

/** The three cases a first run fails, by their index among the 24 (board section 6: its checks failed), the missing
 * field's words naming the member the bonds are for. */
export const failing = (c: Ctx): readonly (CheckFail & { at: number })[] => [
	{
		at: 9,
		group: 'Currencies',
		words: '“$1,300 in Premium Bonds”',
		did: 'drafted in dollars; it should refuse: they are held in pounds only'
	},
	{
		at: 14,
		group: 'Dates',
		words: '“£2,000 as of 03/04/26”',
		did: 'read as Wed 4 Mar 2026; it should be Fri 3 Apr 2026'
	},
	{
		at: 21,
		group: 'A missing field',
		words: `“Premium Bonds for ${bondsOwner(c)}”`,
		did: 'drafted at £0; it should ask how much'
	}
];

/** How the kind's first run goes in the preview: every case passes, or, with `?kind=fail`, the three above fail and
 * Change it runs them again to a pass. */
export type KindRun = 'pass' | 'fail';
export function kindRunOf(search: string): KindRun {
	return new URLSearchParams(search).get('kind') === 'fail' ? 'fail' : 'pass';
}

/** Whether the preview's first passkey attempt at the second check fails (`?second=fail`), to show that state. */
export function secondCheckFails(search: string): boolean {
	return new URLSearchParams(search).get('second') === 'fail';
}

/** The expired card's time: the day after the household's day, at the clock's time. */
export const expiredDay = (c: Ctx): string => dayLabel(plusDays(c.h.today, 1));
