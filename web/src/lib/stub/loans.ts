/** A loan's schedule and a deposit's growth, as the engine works them out (MA-214, MA-217): an amortising loan paid
 * monthly at a fixed rate, and a deposit compounded each quarter. A stand-in for the engine (MA-191) on the stub's
 * records, kept honest by the boards' own figures in its test: the HDFC loan's ₹2,59,275 of interest left, the
 * mortgage's £5,599 below plan, the SBI deposit's ₹6,17,538 at maturity. Plain numbers; rounded only where shown. */

export interface Payment {
	/** 1 for the first payment. */
	n: number;
	/** "YYYY-MM". */
	month: string;
	interest: number;
	principal: number;
	/** The balance after this payment. */
	balance: number;
}

/** "YYYY-MM" some months after another. */
export function addMonths(month: string, k: number): string {
	const [y = 0, m = 1] = month.split('-').map(Number);
	const at = y * 12 + (m - 1) + k;
	return `${String(Math.floor(at / 12))}-${String((at % 12) + 1).padStart(2, '0')}`;
}

/** Whole months from one "YYYY-MM" (or ISO date) to another. */
export function monthsFrom(from: string, to: string): number {
	const [fy = 0, fm = 1] = from.slice(0, 7).split('-').map(Number);
	const [ty = 0, tm = 1] = to.slice(0, 7).split('-').map(Number);
	return (ty - fy) * 12 + (tm - fm);
}

/** The payments that clear `balance` at `rate` a year with `payment` a month (or each month's own, MA-380: a payment
 * that changes from a month), the first in `first`: the last one is whatever is left with its interest, and a balance
 * under one unit goes with the payment before it. `extra` pays a lump in a month, after that month's payment; `clearBy`
 * is the month a planned payoff clears whatever is left (a pre-EMI loan, paying its interest only until then). */
export function schedule(
	balance: number,
	rate: number,
	payment: number | ((month: string) => number),
	first: string,
	extra: ReadonlyMap<string, number> = new Map(),
	clearBy?: string
): Payment[] {
	const r = rate / 12;
	const out: Payment[] = [];
	const payOf = typeof payment === 'number' ? () => payment : payment;
	let left = balance;
	for (let n = 1; left > 0.005 && n <= 1200; n++) {
		const month = addMonths(first, n - 1);
		const interest = left * r;
		let paid = month === clearBy ? left + interest : Math.min(payOf(month), left + interest);
		left = left + interest - paid;
		// A balance under one unit is cleared with the payment that leaves it, as a lender rounds the last EMI.
		if (left < 1) {
			paid += left;
			left = 0;
		}
		const lump = Math.min(extra.get(month) ?? 0, left);
		left -= lump;
		out.push({ n, month, interest, principal: paid - interest + lump, balance: left });
	}
	return out;
}

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

/** The interest still to pay on a balance, from the next payment to the last. */
export function interestLeft(balance: number, rate: number, payment: number): number {
	return sum(schedule(balance, rate, payment, '2000-01').map((p) => p.interest));
}

/** How many payments are left on a balance. */
export function paymentsLeft(balance: number, rate: number, payment: number): number {
	return schedule(balance, rate, payment, '2000-01').length;
}

/** True when a payment repays something of a balance each month: more than the month's interest. */
export function repays(balance: number, rate: number, payment: number): boolean {
	return payment > (balance * rate) / 12 + 0.005;
}

/** The monthly payment that clears `balance` at `rate` in `months` payments. */
export function paymentFor(balance: number, rate: number, months: number): number {
	const r = rate / 12;
	return r === 0 ? balance / months : (balance * r) / (1 - Math.pow(1 + r, -months));
}

/** A deposit compounded each quarter from the day it opened: its value after each quarter's interest is added. */
export function quarters(
	principal: number,
	rate: number,
	opened: string,
	matures: string
): { day: string; value: number; added: number }[] {
	const count = Math.round(monthsFrom(opened, matures) / 3);
	const out: { day: string; value: number; added: number }[] = [];
	let value = principal;
	for (let q = 1; q <= count; q++) {
		const added = value * (rate / 4);
		value += added;
		out.push({ day: `${addMonths(opened.slice(0, 7), q * 3)}-${opened.slice(8, 10)}`, value, added });
	}
	return out;
}

/** The value of a quarterly-compounded deposit on a day: its principal with every quarter's interest added by then. */
export function depositValue(principal: number, rate: number, opened: string, matures: string, day: string): number {
	const done = quarters(principal, rate, opened, matures).filter((q) => q.day <= day);
	return done.at(-1)?.value ?? principal;
}

/** Why an XIRR has no rate (MA-217 Q4 c): the flows all go one way, or no yearly rate between −99% and 1,000% makes them
 * meet, or, for a pension, what was paid in is not on record (MA-471). */
export type NoRate = 'one_sided' | 'no_root' | 'paid_unknown';

/** What solving dated flows gives: the rate, or none with its reason, and every step taken, as the working shows. */
export interface Solve {
	rate: number | null;
	steps: number[];
	reason?: NoRate;
}

/** XIRR (ARCHITECTURE §6): the yearly rate at which dated flows net to nothing, years counted as 365.25 days, by
 * Newton's method from 8%, with bisection between −99% and 1,000% if a step strays. Returns the rate and each step,
 * bisection's included, as the working shows. No rate (MA-217 Q4 c, the lead's rule of 11 Dec 2026, the same at both
 * doors) when the flows lack money in or money out (`one_sided`), or (`no_root`) when the bisection's two ends have the
 * same sign, when 50 steps end unconverged, or when the rate it converges to lies outside −99% to 1,000%. */
export function xirr(flows: readonly { day: string; amount: number }[]): Solve {
	if (!flows.some((f) => f.amount < 0) || !flows.some((f) => f.amount > 0))
		return { rate: null, steps: [], reason: 'one_sided' };
	const t0 = Date.parse(flows[0]?.day ?? '2000-01-01');
	const years = flows.map((f) => (Date.parse(f.day) - t0) / (365.25 * 86_400_000));
	const npv = (r: number) => sum(flows.map((f, i) => f.amount / Math.pow(1 + r, years[i] ?? 0)));
	const slope = (r: number) =>
		sum(flows.map((f, i) => (-(years[i] ?? 0) * f.amount) / Math.pow(1 + r, (years[i] ?? 0) + 1)));
	let r = 0.08;
	const steps = [r];
	let converged = false;
	for (let k = 0; k < 50; k++) {
		let next = r - npv(r) / slope(r);
		if (!Number.isFinite(next) || next <= -0.99) {
			// bisection between -99% and 1000%, only where the flows change sign between them
			if (npv(-0.99) * npv(10) > 0) return { rate: null, steps, reason: 'no_root' };
			let lo = -0.99;
			let hi = 10;
			for (let j = 0; j < 200; j++) {
				const mid = (lo + hi) / 2;
				if (npv(lo) * npv(mid) <= 0) hi = mid;
				else lo = mid;
			}
			next = (lo + hi) / 2;
		}
		steps.push(next);
		if (Math.abs(next - r) < 1e-9) {
			converged = true;
			break;
		}
		r = next;
	}
	const rate = steps.at(-1) ?? r;
	if (!converged || rate < -0.99 || rate > 10) return { rate: null, steps, reason: 'no_root' };
	return { rate, steps };
}
