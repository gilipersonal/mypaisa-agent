/** An XIRR in steps, then every payment (MA-462, option 1a): the stub's twin of the backend's `wealth/xirr_steps.py`,
 * whose words and sums these are; the parity gate holds the two equal on household-v5. */
import type { Bit } from '#lib/wealth/curve.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { WorkingStep, WorkingTry, XirrWorking } from '#lib/wealth/records.ts';
import { dayLabel } from './dates.ts';
import type { StubAsset } from './household.ts';
import { MONEY_WORDS } from './rates.ts';

type Ccy = StubAsset['ccy'];

/** A payment that counts: in above nothing, out below it. */
export interface Paid {
	day: string;
	amount: number;
	what?: string;
}

export interface Solved {
	payments: readonly Paid[];
	closing: string;
	balance: number;
	/** A fraction a year. */
	rate: number;
	ccy: Ccy;
	today: string;
}

const MINUS = '−';
const FLOOR = -0.99;
const SMALL_MONEY: Record<Ccy, readonly [string, string]> = {
	GBP: ['penny', 'a few pence'],
	INR: ['paisa', 'a few paise'],
	USD: ['cent', 'a few cents'],
	EUR: ['cent', 'a few cents']
};
const FOOT = 'Worked out by MyPaisa’s engine, not by the AI. A year is 365.25 days.';

const yearsTo = (day: string, closing: string) => (Date.parse(closing) - Date.parse(day)) / (365.25 * 86_400_000);
const sum = (ns: readonly number[]) => ns.reduce((s, n) => s + n, 0);
const cents = (n: number) => Math.sign(n) * Math.round(Math.abs(n) * 100);
const tenth = (pct: number) => (Math.round(Math.abs(pct) * 10) / 10).toFixed(1);

/** An amount to the penny, whole when it has none, one below nothing after the minus sign. */
export function paidFig(n: number, ccy: Ccy): Fig {
	const held = Math.abs(cents(n));
	const amount = held % 100 === 0 ? String(held / 100) : (held / 100).toFixed(2);
	return { amount, currency: ccy, ...(cents(n) < 0 ? { pre: MINUS } : {}) };
}

/** "3 yr 6 mo", "3 yr", "7 mo"; under half a month, in days. */
export function spanWords(years: number): string {
	const months = Math.round(years * 12);
	if (months === 0) {
		const days = Math.round(years * 365.25);
		return `${String(days)} day${days === 1 ? '' : 's'}`;
	}
	const [whole, rest] = [Math.floor(months / 12), months % 12];
	return [whole ? `${String(whole)} yr` : '', rest ? `${String(rest)} mo` : ''].filter(Boolean).join(' ');
}

/** A round rate, in hundredths, on either side of the answer: multiples of 5% near nothing, of 25% past 25%, of 100% past
 * 100%. */
export function ratesTried(rate: number): { low: number | undefined; high: number } {
	const pct = rate * 100;
	const step = Math.abs(pct) < 25 ? 5 : Math.abs(pct) < 100 ? 25 : 100;
	const low = Math.max((Math.floor((pct - step / 2) / step) * step) / 100, FLOOR);
	return { low: low < rate ? low : undefined, high: (Math.ceil((pct + step / 2) / step) * step) / 100 + 0 };
}

const signedRate = (rate: number, places: 0 | 1) => {
	const text = Math.abs(rate * 100).toFixed(places);
	return `${rate < 0 && Number(text) !== 0 ? MINUS : ''}${text}%`;
};

export function stepsWorking(s: Solved): XirrWorking {
	const today = s.closing === s.today;
	const grown = (p: Paid, rate: number) => p.amount * Math.pow(1 + rate, yearsTo(p.day, s.closing));
	const ins = s.payments.filter((p) => p.amount > 0);
	const outs = s.payments.filter((p) => p.amount < 0);
	const putIn = sum(ins.map((p) => p.amount));
	const takenOut = -sum(outs.map((p) => p.amount));
	const rateText = `${tenth(s.rate * 100)}% a year`;
	const one = MONEY_WORDS[s.ccy].one;

	const wentIn: Bit[] = [
		{ fig: paidFig(putIn, s.ccy), strong: true },
		{ text: ins.length === 1 ? ' in, in one payment. ' : ` in, over ${String(ins.length)} payments. ` }
	];
	if (outs.length === 0) wentIn.push({ text: 'Nothing came out.' });
	else {
		const times = ['', 'once', 'twice'][outs.length] ?? `${String(outs.length)} times`;
		wentIn.push({ fig: paidFig(takenOut, s.ccy), strong: true }, { text: ` withdrawn, ${times}.` });
	}

	const total = (s.balance + takenOut - putIn) / putIn;
	const average = sum(s.payments.map((p) => p.amount * yearsTo(p.day, s.closing))) / putIn;
	const word = total < 0 ? 'loss' : 'gain';
	const [plain, yearly] = [Number(tenth(total * 100)), Number(tenth(s.rate * 100))];
	const sameWay = total < 0 === s.rate < 0;
	const bigger = sameWay && average < 1 && yearly > plain;
	const so =
		sameWay && average >= 1 && yearly < plain
			? ', so one year’s share of it is smaller.'
			: bigger
				? `, so the ${word} for a full year is bigger.`
				: `. The yearly rate counts each ${one} for the time it was in.`;

	const { low, high } = ratesTried(s.rate);
	const tried = [...(low === undefined ? [] : [low]), s.rate, high].map((rate) => ({
		rate,
		value: rate === s.rate ? s.balance : sum(s.payments.map((p) => grown(p, rate)))
	}));
	const top = Math.max(...tried.map((t) => t.value));
	const whole = tried.every((t) => t.rate === s.rate || Math.round(t.value) !== Math.round(s.balance));
	const shown = (n: number) => (whole ? Math.round(n) : cents(n) / 100);
	const tries = tried.map((t): WorkingTry => {
		const bar = `${(Math.min(1, Math.max(0, top === 0 ? 0 : t.value / top)) * 100).toFixed(1)}%`;
		const fig = paidFig(shown(t.value), s.ccy);
		if (t.rate === s.rate)
			return { rate: signedRate(t.rate, 1), fig, bar, note: { text: 'matches' }, hidden: 'matches', fits: true };
		const off = shown(t.value) - shown(s.balance);
		return {
			rate: signedRate(t.rate, 0),
			fig,
			bar,
			note: { fig: { ...paidFig(Math.abs(off), s.ccy), post: off < 0 ? ' short' : ' over' } },
			hidden: t.rate < s.rate ? 'too low' : 'too high'
		};
	});

	const steps: WorkingStep[] = [
		{ title: 'What went in and came out', text: wentIn },
		{
			title: `How long each ${one} was in`,
			text: [
				{ text: `${tenth(total * 100)}% is the whole ${word} so far. The average ${one} ` },
				{ text: `${today ? 'has been' : 'had been'} in for ${bigger ? 'only ' : ''}` },
				{ text: spanWords(average), strong: true },
				{ text: so }
			]
		},
		{
			title: 'The one rate that fits',
			text: [
				{
					text: `Every payment is grown from its own day. The engine tries rates until they come to ${today ? 'today’s balance' : 'the balance'}.`
				}
			],
			tries
		}
	];
	const added = sum(s.payments.map((p) => cents(grown(p, s.rate))));
	const [small, few] = SMALL_MONEY[s.ccy];
	const n = s.payments.length;
	return {
		title: `XIRR: how ${signedRate(s.rate, 1)} a year is worked out`,
		lead: [
			{
				text: `Put the same payments, on the same days, into an account ${s.rate < 0 ? 'losing' : 'paying'} `
			},
			{ text: rateText, strong: true },
			{ text: ' and you would have ' },
			{ fig: { amount: String(Math.round(s.balance)), currency: s.ccy }, strong: true },
			{ text: ` ${today ? 'today' : `on ${dayLabel(s.closing, true)}`}. That is what this one holds.` }
		],
		steps,
		payments: {
			label: n === 1 ? 'Check it: the one payment' : `Check it: all ${String(n)} payments`,
			heads: ['Date', 'Paid', 'Time in', today ? 'Worth today' : 'Worth then'],
			rows: s.payments.map((p) => ({
				day: dayLabel(p.day, true),
				way: p.amount > 0 ? 'in' : 'out',
				...(p.what ? { what: p.what } : {}),
				span: spanWords(yearsTo(p.day, s.closing)),
				paid: paidFig(p.amount, s.ccy),
				worth: paidFig(grown(p, s.rate), s.ccy)
			})),
			total: { label: 'Together', paid: paidFig(putIn - takenOut, s.ccy), worth: paidFig(s.balance, s.ccy) }
		},
		rows: [],
		solve: [],
		note:
			added === cents(s.balance)
				? FOOT
				: `${FOOT} Each line is rounded to the ${small}, so adding them by hand can differ by ${few}.`
	};
}

/** The household's default, for a record with no dated payment: what a rate needs and which part is missing. */
export function assumedWorking(a: StubAsset, rate: string, day: string): XirrWorking {
	const known = a.invested !== undefined && a.invested > 0;
	return {
		title: `XIRR: ${rate} is assumed, not worked out`,
		lead: [
			{ text: 'Nothing on record says ' },
			{ text: 'when', strong: true },
			{
				text: ' the money went in, so there is no rate to find. MyPaisa uses the household’s default of '
			},
			{ text: `${rate} a year`, strong: true },
			{ text: ' until it does.' }
		],
		steps: [
			{
				title: 'What went in',
				text: known
					? [{ fig: paidFig(a.invested ?? 0, a.ccy), strong: true }, { text: ', given as one total.' }]
					: [{ text: 'Not on record.' }],
				...(known ? {} : { missing: true })
			},
			{
				title: `How long each ${MONEY_WORDS[a.ccy].one} was in`,
				text: [{ text: 'Not on record. This is what is missing.' }],
				missing: true
			},
			{
				title: 'What it is worth',
				text: [{ fig: paidFig(a.value, a.ccy), strong: true }, { text: ` on ${dayLabel(day, true)}.` }]
			}
		],
		rows: [],
		solve: []
	};
}
