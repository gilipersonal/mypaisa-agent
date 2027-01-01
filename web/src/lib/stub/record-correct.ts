/** An admin's correction in place to a figure of an asset or a debt, as the write service would keep it (MA-217,
 * MA-214; ARCHITECTURE §4.10): refused for a member who is not an admin, for a value the figure cannot take, and when
 * the record has moved since the screen showed it; otherwise kept with what it was, and what follows from it worked
 * out (a deposit's value from its terms, a holding's from its shares). The figure set's own file never changes. */
import { formatMoney } from '#lib/formatting/money.ts';
import { parseAccountNumber, parseRecordValue, recordProblem, recordValueText } from '#lib/wealth/record-correct.ts';
import type { RecordCorrection, RecordEdit } from '#lib/wealth/records.ts';
import { clock } from './assets.ts';
import { dayLabel } from './dates.ts';
import type { StubAsset, StubDebt, StubHousehold } from './household.ts';
import { depositValue, quarters } from './loans.ts';
import { HOME_FORMS, TEXT_FIELDS, type KeyTextField } from './key-details.ts';
import { HOLDINGS } from './record-parts.ts';

/** What each field takes, and where its value is kept. */
const FIELDS: Record<string, RecordEdit['kind']> = {
	value: 'amount',
	bought: 'amount',
	principal: 'amount',
	rate: 'rate',
	opened: 'date',
	units: 'shares',
	// MA-452: the key details kept as words; a record with none of one fills it in place (the owner: "On the sheet").
	...Object.fromEntries(TEXT_FIELDS.map((f) => [f, 'text' as const])),
	form: 'text' // what a home is (MA-503): one of four words
};

const isText = (field: string): field is KeyTextField => (TEXT_FIELDS as readonly string[]).includes(field);

const pct = (r: number) => String(Number((r * 100).toFixed(2)));

/** A field's value as it stands, in the form a correction sends. */
export function fieldValue(r: StubAsset | StubDebt, field: string): string | undefined {
	const a = r as StubAsset;
	if (field === 'value') return 'value' in r ? String(a.value) : undefined;
	if (field === 'bought') return a.bought ? String(a.bought[1]) : undefined;
	if (field === 'principal') return r.principal === undefined ? undefined : String(r.principal);
	if (field === 'rate') return r.rate === undefined ? undefined : pct(r.rate);
	if (field === 'opened') return a.opened;
	if (field === 'form') return r.kind === 'property' ? (a.form ?? '') : undefined;
	if (isText(field)) return (r as Partial<Record<KeyTextField, string>>)[field] ?? '';
	if (field === 'units')
		return a.units !== undefined ? String(a.units) : HOLDINGS[r.id] ? String(HOLDINGS[r.id]?.units) : undefined;
	return undefined;
}

/** A deposit after a change to its terms: its value today and at maturity worked out again, in its growth too (MA-380:
 * the sheet's At maturity reads the growth). Only a deposit that says how it compounds is worked out so. */
function withTerms(a: StubAsset, today: string): StubAsset {
	if (a.kind !== 'fixed_deposit' || a.compounding === undefined || a.opened === undefined || a.matures === undefined)
		return a;
	const principal = a.principal ?? a.value;
	const r = a.rate ?? 0;
	const qs = quarters(principal, r, a.opened, a.matures);
	const value = Math.round(depositValue(principal, r, a.opened, a.matures, today));
	const atMaturity = Math.round(qs.at(-1)?.value ?? principal);
	return {
		...a,
		value,
		at_maturity: atMaturity,
		...(a.growth
			? { growth: { ...a.growth, value_until_maturity: value, at_maturity: atMaturity, to: a.matures } }
			: {})
	};
}

function apply(r: StubAsset | StubDebt, field: string, value: string, today: string): StubAsset | StubDebt {
	if (isText(field) || field === 'form') return { ...r, [field]: value };
	if (field === 'rate') {
		const next = { ...r, rate: Number(value) / 100 };
		return 'value' in next ? withTerms(next, today) : next;
	}
	const a = r as StubAsset;
	if (field === 'value') {
		// A value corrected in place is today's: a stale record's is current again (MA-380), and counts.
		const { stale: _stale, ...rest } = a;
		return { ...rest, value: Number(value), ...(a.valued ? { valued_was: a.valued } : {}), valued: today };
	}
	if (field === 'bought') return { ...a, bought: [a.bought?.[0] ?? today, Number(value)] as const };
	if (field === 'principal') return withTerms({ ...a, principal: Number(value) }, today);
	if (field === 'opened') {
		const years = Number((a.matures ?? value).slice(0, 4)) - Number((a.opened ?? value).slice(0, 4));
		const matures = `${String(Number(value.slice(0, 4)) + years)}${value.slice(4, 10)}`;
		return withTerms({ ...a, opened: value, matures, liquidity: `locked until ${dayLabel(matures, true)}` }, today);
	}
	const held = HOLDINGS[a.id];
	const price = held?.price ?? a.price ?? a.nav ?? 0;
	return { ...a, units: Number(value), value: Math.round(Number(value) * price) };
}

/** Keeps the correction, or throws the reason it is refused, in the words the sheet shows after "Not saved:". */
export function correctRecord(h: StubHousehold, c: Omit<RecordCorrection, 'id'>, at: Date): void {
	if (!h.member(h.me)?.admin) throw new Error('only an admin can correct a figure.');
	// The records counted and the stale ones (MA-380): a stale record's sheet opens, and its figures correct in place.
	const record = [...h.assets, ...h.debts, ...h.staleAssets, ...h.staleDebts].find((r) => r.id === c.recordId);
	const kind = FIELDS[c.field];
	const current = record ? fieldValue(record, c.field) : undefined;
	if (!record || !kind || current === undefined) throw new Error('this figure cannot be corrected here.');
	// An account number keeps its digits alone; the spaces are put in for reading (MA-452).
	const typed = c.field === 'account_number' ? parseAccountNumber(c.value) : parseRecordValue(kind, c.value);
	const value = c.field === 'form' ? typed?.toLowerCase() : typed;
	if (c.field === 'form' && value !== undefined && !HOME_FORMS.includes(value))
		throw new Error('a home is one of four: a house, a flat, a villa or a plot. Nothing changed.');
	if (value === undefined)
		throw new Error(
			c.field === 'account_number'
				? 'type the account number’s digits, 6 to 34 of them.'
				: (recordProblem(kind, c.value) ?? 'the value cannot be saved.')
		);
	// The kind's own range, checked by the write service on Save (MA-201; board f1, refused by the kind): a deposit
	// cannot open after today.
	if (c.field === 'opened' && value > h.today) {
		throw new Error(
			`a fixed deposit cannot open after today, ${dayLabel(h.today, true)}. The deposit kind takes a day on or before it. Nothing changed.`
		);
	}
	if (current !== c.seen) {
		const last = [...h.recordCorrections].reverse().find((x) => x.recordId === c.recordId && x.field === c.field);
		const ccy = record.ccy;
		const show = (v: string) =>
			kind === 'amount' ? formatMoney(v, ccy, { whole: true }) : recordValueText({ kind }, v);
		const by = last
			? `, corrected by ${h.member(last.by)?.name ?? last.by} on ${dayLabel(h.today)} at ${clock(last.at)}`
			: '';
		throw new Error(
			`this figure changed at another door while you were typing. It was ${show(c.seen)} here and is ${show(current)} now${by}. Check the new figure, then Save again if it is still wrong.`
		);
	}
	h.correctRecord(
		{ recordId: c.recordId, field: c.field, value, was: current, by: h.me, at },
		apply(record, c.field, value, h.today)
	);
}
