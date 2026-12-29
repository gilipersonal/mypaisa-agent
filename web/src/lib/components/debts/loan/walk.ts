/** The way through a loan that repays (MA-496): its months, the moments that matter on it, and what each month says. The
 * api worked out every figure and length; here they are only looked up by month. Pure. */
import { goneBy, recordSays } from '../bits/ends.ts';
import { eventOf, statOf } from '../facts.ts';
import type { MonthNo } from '../parts.ts';
import type { SplitPart } from '../bits/split.ts';
import type { Bit } from '#lib/wealth/curve.ts';
import type { DebtDrawn, LoanDraw, LoanMonth } from '#lib/wealth/debt-drawn.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { DatedRow, RecordSheet } from '#lib/wealth/records.ts';

/** "2026-12" or "2026-12-02" as one whole number. */
export function monthNo(day: string): MonthNo {
	const [year = '0', month = '1'] = day.split('-');
	return Number(year) * 12 + Number(month) - 1;
}

export interface Stop {
	/** The event it is, by its row's id; `start`, `today` and `end` are the way's own. */
	id: string;
	t: MonthNo;
	event?: DatedRow | undefined;
	/** The rows and figures of the page that say the same. */
	rings: readonly string[];
}

export interface Way {
	t: readonly MonthNo[];
	/** What is left at each month, 0 to 1; one level while amounts are hidden, down to nothing at the end. */
	v: readonly number[];
	/** Each month's row; none for the first, which is before any payment. */
	months: readonly (LoanMonth | undefined)[];
	first: MonthNo;
	now: MonthNo;
	last: MonthNo;
	/** The first plan, where the loan has left it. */
	plan?: { t: readonly MonthNo[]; v: readonly number[]; end: string } | undefined;
	/** In their order; no two in one month. */
	stops: readonly Stop[];
	/** Every month a payment was made in. */
	paid: readonly MonthNo[];
	/** Its past is on record. */
	past: boolean;
}

/** What else on the page an event is about. */
const RINGS: Record<string, readonly string[]> = {
	first: ['first'],
	overpaid: ['overpaid', 'below'],
	fixed: ['fixed', 'rate', 'then'],
	payoff: ['payoff', 'ends']
};
/** Today says these itself. */
const TODAYS = new Set(['next', 'last', 'before', 'first']);

function planOf(draw: LoanDraw, first: MonthNo, months: readonly LoanMonth[]): Way['plan'] {
	const some = months.filter((m) => m.planY !== undefined);
	if (some.length === 0 || !draw.planEnd) return undefined;
	const t = [first, ...some.map((m) => monthNo(m.month))];
	const v = [1, ...some.map((m) => m.planY ?? 0)];
	const end = monthNo(draw.planEnd.month);
	if (end > (t.at(-1) ?? end)) {
		t.push(end);
		v.push(0);
	}
	return { t, v, end: draw.planEnd.label };
}

export function wayOf(
	sheet: Pick<RecordSheet, 'sections'>,
	drawn: DebtDrawn & { draw: LoanDraw },
	hidden: boolean
): Way {
	const { draw } = drawn;
	const rows = draw.months ?? [];
	const past = draw.since !== 'today';
	const today = monthNo(drawn.today);
	const from = rows[0] ? monthNo(rows[0].month) - 1 : today;
	// a loan whose past is not on record starts today, even where this month's payment is still to come
	const first = past ? from : Math.min(from, today);
	const t = [first, ...rows.map((m) => monthNo(m.month))];
	const last = t.at(-1) ?? first;
	const made = draw.soFar?.payments;
	const at =
		made === undefined
			? rows.findLastIndex((m) => monthNo(m.month) <= today)
			: rows.findLastIndex((m) => (m.n ?? 0) <= made);
	const now = past ? (t[at + 1] ?? first) : first;
	const start = past ? 1 : draw.leftY;
	const v = hidden ? t.map((m) => (m === last && t.length > 1 ? 0 : 1)) : [start, ...rows.map((m) => m.leftY)];

	const stops: Stop[] = [{ id: 'today', t: now, rings: [] }];
	const put = (stop: Stop) => {
		if (stop.t < first || stop.t > last || stops.some((s) => s.t === stop.t)) return;
		stops.push(stop);
	};
	put({ id: 'end', t: last, rings: ['ends', 'payoff'] });
	if (past) put({ id: 'start', t: first, event: eventOf(sheet as RecordSheet, 'first'), rings: ['first'] });
	for (const mark of draw.marks ?? []) {
		if (TODAYS.has(mark.id)) continue;
		put({
			id: mark.id,
			t: monthNo(mark.day),
			event: eventOf(sheet as RecordSheet, mark.id),
			rings: RINGS[mark.id] ?? [mark.id]
		});
	}

	return {
		t,
		v,
		months: [undefined, ...rows],
		first,
		now,
		last,
		plan: hidden ? undefined : planOf(draw, first, rows),
		stops: stops.toSorted((a, b) => a.t - b.t),
		paid: past ? t.filter((m) => m > first && m <= now) : [],
		past
	};
}

/** The months are one after another, so a month's place is how far it is from the first. */
export const placeOf = (way: Pick<Way, 'first' | 'last'>, t: MonthNo): number =>
	Math.round(Math.max(way.first, Math.min(way.last, t))) - way.first;

/* ---------- what a month says ---------- */

export interface Said {
	t: MonthNo;
	/** "Today", "The start", "Mar 2024". */
	name: string;
	/** What is left then, and what that is. */
	fig: Fig;
	note: string;
	/** A phone's second line. */
	sub: readonly Bit[];
	/** What was paid by then, or at the way's first month what is to be paid in all. */
	paid?: { label: string; total: Fig; parts: SplitPart[] } | undefined;
	/** And what is still to pay, for the mountain cut open. */
	still?: { label: string; total: Fig; parts: SplitPart[] } | undefined;
	line: readonly Bit[];
	stop?: Stop | undefined;
}

const some = (fig: Fig | undefined): fig is Fig => fig !== undefined && /[1-9]/.test(fig.amount);
const text = (words: string): Bit => ({ text: words });

/** "Overpaid · Fri 1 Mar 2024, £5,000: shortened the term by 8 months." */
function told(event: DatedRow, fig: boolean): Bit[] {
	return [
		{ text: event.title, strong: true },
		...(fig && event.fig ? [text(', '), { fig: event.fig }] : []),
		text(event.note ? `: ${/[.?!]$/.test(event.note) ? event.note : `${event.note}.`}` : '.')
	];
}

export function sayingsOf(sheet: RecordSheet, drawn: DebtDrawn & { draw: LoanDraw }, way: Way): (t: MonthNo) => Said {
	const { draw, end } = drawn;
	const stats = { then: statOf(sheet, 'then') };
	const next = eventOf(sheet, 'next');
	const chip = sheet.chips.find((c) => c.tone === 'add')?.text.replace(' of plan', '');
	/** A phone's second line at today's month: when it ends, with the record's own month or how it goes by its plan. */
	const ends = [
		end.label === undefined ? '' : goneBy(end) ? `Taken as cleared in ${end.label}` : `Ends ${end.label}`,
		recordSays(end) ?? chip ?? ''
	]
		.filter(Boolean)
		.join(' · ');
	const interest = way.months.at(-1)?.interest;

	/** Before any payment: all there is to pay. */
	const inAll = (): Said['paid'] =>
		draw.all && {
			label: end.label === undefined ? 'To pay in all' : `To pay in all, to ${end.label}`,
			total: draw.all,
			parts: some(interest)
				? [
						{
							bed: 'left',
							fig: way.past ? draw.top : sheet.value,
							say: 'the loan',
							y: way.months[1]?.cut && opened(way.months[1].cut).left
						},
						{
							bed: 'to-come',
							fig: interest,
							say: 'interest',
							y: way.months[1]?.cut && opened(way.months[1].cut).toCome
						}
					]
				: []
		};
	const paidBy = (m: LoanMonth, t: MonthNo): Said['paid'] =>
		m.paid && {
			label: !way.past
				? 'Paid by then, from today'
				: t === way.now
					? 'Paid so far'
					: t < way.now
						? 'Paid by then'
						: 'Paid by then, on this plan',
			total: m.paid,
			parts:
				m.off && m.interest
					? [
							{ bed: 'off', fig: m.off, say: 'off the loan', y: m.cut?.off },
							{ bed: 'interest', fig: m.interest, say: 'interest', y: m.cut?.interest }
						]
					: []
		};
	const stillTo = (m: LoanMonth): Said['still'] =>
		some(m.still) && m.interestLeft
			? {
					label: 'Still to pay',
					total: m.still,
					parts: [
						{ bed: 'left', fig: m.left, say: 'the loan' },
						{ bed: 'to-come', fig: m.interestLeft, say: 'interest' }
					]
				}
			: undefined;

	function line(t: MonthNo, m: LoanMonth | undefined, stop: Stop | undefined): Bit[] {
		const below = m && some(m.below) ? [text(' '), { fig: m.below }, text(' below the first plan.')] : [];
		const made = draw.soFar?.payments;
		if (stop?.id === 'today')
			return [
				...(next ? told(next, true) : []),
				...(made === undefined || made === 0 ? [] : [text(` ${String(made)} payments made.`)]),
				// the record's own end is another month: both are said, in the api's words
				...(end.recorded === undefined ? [] : [text(' '), ...end.say])
			];
		if (stop?.id === 'end')
			return [
				...end.say,
				...(draw.planEnd ? [text(` The first plan said ${draw.planEnd.label}.`)] : []),
				...(drawn.on === undefined || goneBy(end) ? [] : [text(` ${drawn.on} is all yours.`)])
			];
		if (stop?.id === 'start') return stop.event ? told(stop.event, false) : [];
		if (stop?.id === 'fixed' && stop.event && stats.then)
			return [
				{ text: stop.event.title, strong: true },
				text(`. Then ${(stats.then.text ?? '').toLowerCase()}: ${stats.then.note}.`)
			];
		if (stop?.event) return [...told(stop.event, true), ...below];
		if (t > way.now)
			return [text(m?.n === undefined ? 'Still to come.' : `Payment ${String(m.n)}, still to come.`), ...below];
		return [
			text(m?.n === undefined ? '' : `Payment ${String(m.n)}${made === undefined ? '' : ` of ${String(made)} made`}.`),
			...below
		];
	}

	return (month) => {
		const i = placeOf(way, month);
		const t = way.first + i;
		const m = way.months[i];
		const stop = way.stops.find((s) => s.t === t);
		const today = t === way.now;
		const fig = today ? sheet.value : (m?.left ?? draw.top);
		const paid = m ? paidBy(m, t) : inAll();
		return {
			t,
			name: today ? 'Today' : (m?.label ?? 'The start'),
			fig,
			note: today
				? (sheet.valueNote ?? 'left to pay')
				: m
					? t === way.last
						? 'left to pay'
						: `left in ${m.label}`
					: 'borrowed',
			sub:
				today || !m?.paid
					? [text(ends)]
					: m.interest
						? [{ fig: m.paid }, text(' paid · '), { fig: m.interest }, text(' interest')]
						: [{ fig: m.paid }, text(' paid')],
			paid,
			still: m && stillTo(m),
			line: line(t, m, stop),
			stop
		};
	};
}

/** The cut before the first payment: nothing is paid, so what the first took is still to come. */
export function opened(cut: NonNullable<LoanMonth['cut']>): { left: number; toCome: number } {
	return { left: cut.off + cut.left, toCome: cut.interest + cut.interestLeft };
}

/** The letters a line of the card beside the picture holds, a few short of what it could. */
const LINE = 46;
/** An amount is drawn with its currency and its commas. */
const FIGURE = 10;
/** How many lines the longest of these takes there, three at most: the card keeps as many, and no empty ones. */
export function linesOf(says: readonly (readonly Bit[])[]): number {
	const long = says.map((bits) => bits.reduce((n, b) => n + (b.fig ? FIGURE : (b.text ?? '').length), 0));
	return Math.max(1, Math.min(3, Math.ceil(Math.max(0, ...long) / LINE)));
}
