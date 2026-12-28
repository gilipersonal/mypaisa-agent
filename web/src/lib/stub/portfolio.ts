/** The chat's Portfolio card from the stub household (MA-36; board Web v4 · Portfolio and Confirm cards, e1): the
 * Investments kind only (Home's kinds, `kindOf`: the funds, shares, ETFs and the silver ETC; the pensions and the SIPP are
 * Assets' records, not holdings), valued at the scenes' close (`PRICE_DAY`, MA-380), each with the day's move where the figures
 * hold one (prices-v5.json's, `record-parts.ts`) and its XIRR where it is known. A holding's move in per cent is its move over its
 * value before the move. The engine's holdings read replaces this, and the card does not change. */
import { ratePair } from '#lib/formatting/fx.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import type { DisplayCurrency, Fig } from '#lib/wealth/overview.ts';
import type { Portfolio, PortfolioMove, PortfolioRow, PortfolioTab } from '#lib/wealth/portfolio.ts';
import type { RecChip } from '#lib/wealth/records.ts';
import { noteOf, valueOf } from './assets.ts';
import { dayLabel, dayParts } from './dates.ts';
import { figureIn } from './display.ts';
import { holdingOf } from './flows.ts';
import { kindOf } from './home-charts.ts';
import type { StubAsset, StubHousehold } from './household.ts';
import { BEHIND_DAY, HOLDINGS, PRICE_DAY, count, fig, inHead, isAdmin, listWords, nameOf } from './record-parts.ts';
import { HOUSEHOLD, toGbp, weight, type View } from './sums.ts';

/** Four rows, then More (the board's "Four rows, then More"). */
export const PORTFOLIO_FOLD = 4;

const WEEKDAY: Readonly<Record<string, string>> = {
	Mon: 'Monday',
	Tue: 'Tuesday',
	Wed: 'Wednesday',
	Thu: 'Thursday',
	Fri: 'Friday',
	Sat: 'Saturday',
	Sun: 'Sunday'
};

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

/** A holding with no buys on record has no XIRR yet: the agent asks for past buys or an estimate. */
const NO_HISTORY: RecChip = { tone: 'pause', icon: 'circle-question-mark', text: 'No buy history' };

/** The card's tabs: the household's, mine, and for an admin a tab per other member (e1: only an admin gets them). */
export function portfolioTabs(h: StubHousehold): PortfolioTab[] {
	return [
		{ id: HOUSEHOLD, label: 'Household' },
		{ id: h.me, label: 'Me' },
		...(isAdmin(h) ? h.members.filter((m) => m.id !== h.me).map((m) => ({ id: m.id, label: m.name })) : [])
	];
}

/** A holding's name as the card writes it, "Balanced", "Parag Parikh Flexi Cap": the guided flows' short name. */
const named = (a: StubAsset) => holdingOf(a.id)?.short ?? nameOf(a);

/** A holding is priced a close behind while the day's London prices are late (`?records=behind`). */
const behindOf = (a: StubAsset, behind: boolean) => behind && HOLDINGS[a.id]?.listed === true;

/** Its move on the day in per cent, over its value before the move: −£2.29 on £22,927.29 is ▼ 0.01%. */
function pctMove(a: StubAsset): PortfolioMove | undefined {
	const held = HOLDINGS[a.id];
	if (!held) return undefined;
	const pct = (held.move / (a.value - held.move)) * 100;
	const text = `${Math.abs(pct).toFixed(2)}%`;
	if (text === '0.00%') return { tone: 'flat', pct: text };
	return { tone: pct > 0 ? 'up' : 'down', pct: text };
}

/** "−£2.29", "+£4.61": a pound amount to the penny with its sign, as the engine sums it. */
function signedPounds(n: number): string {
	return `${n < 0 ? '−' : '+'}${formatMoney(Math.abs(n).toFixed(2), 'GBP')}`;
}

/** The Technical fold's line for the close's weekday: the one move with what moved, or the sum the total's move is. */
function weekdayLine(moves: readonly { name: string; gbp: number }[]): string {
	const [first, ...rest] = moves;
	if (!first) return 'no move in these figures';
	if (rest.length === 0) return `${signedPounds(first.gbp)} on ${first.name}`;
	const terms = rest.map((m) => ` ${m.gbp < 0 ? '−' : '+'} ${formatMoney(Math.abs(m.gbp).toFixed(2), 'GBP')}`);
	return `${signedPounds(first.gbp)}${terms.join('')} = ${signedPounds(sum(moves.map((m) => m.gbp)))}`;
}

export function buildPortfolio(h: StubHousehold, view: View, currency: DisplayCurrency, behind = false): Portfolio {
	const tabs = portfolioTabs(h);
	const known = tabs.some((t) => t.id === view) ? view : HOUSEHOLD;
	const day = dayLabel(PRICE_DAY);
	const weekday = WEEKDAY[dayParts(PRICE_DAY).weekday] ?? '';
	const invested = h.assets.filter((a) => kindOf(a) === 'investments');
	const held = invested
		.map((a) => {
			const w = weight(a.owners, known);
			const value = valueOf(a, behind) * w;
			return { a, w, value, gbp: toGbp(value, a.ccy, h.rates), shown: inHead(value, a.ccy, currency, h.rates) };
		})
		.filter((x) => x.w > 0)
		.sort((x, y) => y.gbp - x.gbp);

	const rows = held.map((x): PortfolioRow => {
		const late = behindOf(x.a, behind);
		const move = late ? undefined : pctMove(x.a);
		return {
			id: x.a.id,
			name: named(x.a),
			note: noteOf(h, x.a, known),
			...(x.a.xirr === null ? { chip: NO_HISTORY } : {}),
			fig: fig(x.shown, currency),
			...(x.a.ccy === currency ? {} : { own: fig(x.value, x.a.ccy) }),
			...(move ? { move } : {}),
			...(late ? { behind: `${dayLabel(BEHIND_DAY)} close` } : {})
		};
	});

	// The day's move: the holdings the figures hold a move for, at the close they are priced at, in pounds to the penny.
	const moves = held
		.filter((x) => !behindOf(x.a, behind) && HOLDINGS[x.a.id] !== undefined)
		.map((x) => ({ name: named(x.a), gbp: (HOLDINGS[x.a.id]?.move ?? 0) * x.w }));
	const moveGbp = sum(moves.map((m) => m.gbp));
	const moveShown = inHead(moveGbp, 'GBP', currency, h.rates);
	const moveFig = fig(Math.abs(moveShown), currency);
	const dayMove: PortfolioMove =
		moveFig.amount === '0' ? { tone: 'flat', fig: moveFig } : { tone: moveShown > 0 ? 'up' : 'down', fig: moveFig };

	const total: Fig = {
		amount: String(figureIn(h, invested, known, currency, (a) => valueOf(a, behind))),
		currency
	};
	const n = rows.length;
	const holdings = count(n, 'holding');
	const late = held.filter((x) => behindOf(x.a, behind)).map((x) => named(x.a));
	const behindNote =
		late.length > 0
			? `${listWords(late)} ${late.length === 1 ? 'is' : 'are'} valued at the ${dayLabel(BEHIND_DAY)} close: ${weekday}’s London prices have not arrived. MyPaisa keeps asking its sources, and ${late.length === 1 ? 'it moves' : 'these move'} on ${late.length === 1 ? 'its' : 'their'} own when the prices come.`
			: undefined;

	const rupees = held.some((x) => x.a.ccy === 'INR');
	const pairs = [
		...(rupees ? [ratePair('INR', h.rates)] : []),
		...(currency !== 'GBP' && !(currency === 'INR' && rupees) ? [ratePair(currency, h.rates)] : [])
	];
	const xirr = held.filter((x) => typeof x.a.xirr === 'number');
	const tech = [
		{
			label: 'Prices',
			value: `units × the ${day} close${late.length > 0 ? `, ${String(late.length)} at the ${dayLabel(BEHIND_DAY)} close` : ''} · registry ✓`
		},
		...(pairs.length > 0 ? [{ label: 'Rate', value: `${pairs.join(', ')} · ECB, ${dayLabel(h.rates.day)}` }] : []),
		{ label: weekday, value: weekdayLine(moves) },
		...(xirr.length > 0
			? [
					{
						label: 'XIRR',
						value: `the engine’s, on dated flows: ${xirr
							.map((x) => {
								const sips = x.a.sip && x.a.invested ? ` on ${String(x.a.invested / x.a.sip[0])} SIPs` : '';
								return `${holdingOf(x.a.id)?.row ?? nameOf(x.a)} ${((x.a.xirr ?? 0) * 100).toFixed(2)}%${sips}`;
							})
							.join(', ')}`
					}
				]
			: [])
	];

	const totalText = formatMoney(total.amount, currency, { whole: true });
	const moveText = formatMoney(moveFig.amount, currency, { whole: true });
	const moved =
		dayMove.tone === 'flat'
			? `no move on ${weekday}`
			: `${dayMove.tone === 'up' ? 'up' : 'down'} ${moveText} on ${weekday}`;
	const empty = invested.length === 0;
	return {
		view: known,
		tabs,
		currency,
		empty,
		over: `Portfolio · ${day} close`,
		total,
		day: dayMove,
		dayWord: `on ${weekday}`,
		count: known === HOUSEHOLD ? `${holdings} · funds, shares and ETFs` : holdings,
		...(behindNote ? { behindNote } : {}),
		rows,
		fold: PORTFOLIO_FOLD,
		tech,
		plain: empty
			? 'Portfolio: no holdings yet.'
			: `Portfolio, ${day} close: ${totalText} across ${holdings}, ${moved}. Open Assets for each one.`,
		plainHidden: empty ? 'Portfolio: no holdings yet.' : `Portfolio, ${day} close: amounts hidden, ${holdings}.`
	};
}
