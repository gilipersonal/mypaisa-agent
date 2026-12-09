import { describe, expect, it } from 'vitest';
import { StubHousehold } from '#lib/stub/household.ts';
import { V5 } from '#lib/stub/oracle.ts';
import { MASK, hideAmounts, hideSaid, maskAmounts, maskSaid, maskedMoney, saidParts, spansOf } from './mask.ts';

describe('amounts inside words', () => {
	it('are masked in privacy mode, each keeping its currency', () => {
		expect(maskAmounts('Put £5,000 in Monzo savings', true)).toBe(`Put £${MASK} in Monzo savings`);
		expect(maskAmounts('₹39,390 a month, then −£1,456.46 and + $20', true)).toBe(
			`₹${MASK} a month, then £${MASK} and + $${MASK}`
		);
		expect(maskAmounts('€ 12 and 57 years', true)).toBe(`€${MASK} and 57 years`);
	});

	it('are left alone with privacy off', () => {
		expect(maskAmounts('Put £5,000 in Monzo savings', false)).toBe('Put £5,000 in Monzo savings');
		expect(hideAmounts('We owe £246,743, 36% of what we own', false)).toBe('We owe £246,743, 36% of what we own');
	});

	it('are never read out: a screen reader hears "hidden"', () => {
		expect(hideAmounts('We owe £246,743, 36% of what we own', true)).toBe('We owe hidden, 36% of what we own');
	});
});

describe('maskedMoney', () => {
	it('shows the figure when privacy is off', () => {
		expect(maskedMoney('1500', 'GBP', false)).toBe('£1,500.00');
	});

	it('hides the figure and its length, keeping the currency, when privacy is on', () => {
		expect(maskedMoney('1500', 'GBP', true)).toBe(`£${MASK}`);
		expect(maskedMoney('123456789', 'INR', true)).toBe(`₹${MASK}`);
		expect(maskedMoney('5', 'USD', true)).toBe(maskedMoney('5000000', 'USD', true));
	});
});

describe('MA-95 AC3: a hidden amount in a sentence hides its scale too', () => {
	it('MA-95 AC3: "about ₹4.87 crore", "£1.3m" and "₹3.4 Cr" keep no scale word under Hide amounts', () => {
		expect(maskAmounts('Flat, Pune, revalued · about ₹4.87 crore in all', true)).toBe(
			'Flat, Pune, revalued · about ₹•••• in all'
		);
		expect(maskAmounts('worth £1.3m today', true)).toBe('worth £•••• today');
		expect(maskAmounts('₹3.4 Cr, $1.2bn and £400k', true)).toBe('₹••••, $•••• and £••••');
		expect(hideAmounts('about ₹4.87 crore in all', true)).toBe('about hidden in all');
	});

	it('MA-95 AC3: words after an amount that only begin like a scale stay', () => {
		expect(maskAmounts('£5 more than planned', true)).toBe('£•••• more than planned');
		expect(maskAmounts('£12 Left over', true)).toBe('£•••• Left over');
	});
});

describe('MA-372 AC2: a member’s own words hide a bare amount in a money context', () => {
	it('MA-372 AC2: a figure after a verb that moves money, or before “into”, is masked, with no sign', () => {
		expect(maskSaid('I put 200 into Balanced', true)).toBe(`I put ${MASK} into Balanced`);
		expect(maskSaid('200 into Monzo', true)).toBe(`${MASK} into Monzo`);
		expect(maskSaid('paid 1,450 on the mortgage', true)).toBe(`paid ${MASK} on the mortgage`);
		expect(maskSaid('Spent 89.99 at Tesco, saved 2,000.50', true)).toBe(`Spent ${MASK} at Tesco, saved ${MASK}`);
		expect(maskSaid('a balance of 5,000', true)).toBe(`a balance of ${MASK}`);
	});

	it('MA-372 AC2: a scale word or a currency in words or its code hides the figure; the currency word stays', () => {
		expect(maskSaid('Valued at 1.1 crore, bought for 65 lakh, rented at 18k a month', true)).toBe(
			`Valued at ${MASK}, bought for ${MASK}, rented at ${MASK} a month`
		);
		expect(maskSaid('5 lakh at 7.1% for 3 years', true)).toBe(`${MASK} at 7.1% for 3 years`);
		expect(maskSaid('200 pounds, 500 rupees and 5000.00 GBP', true)).toBe(
			`${MASK} pounds, ${MASK} rupees and ${MASK} GBP`
		);
		expect(maskSaid('Rs. 500 and INR 1,200 and Rs 90', true)).toBe(`Rs. ${MASK} and INR ${MASK} and Rs ${MASK}`);
		// the signed forms keep what maskAmounts already did: "₹ 5 lakh" is the rupee's mask, its scale hidden with it
		expect(maskSaid('₹ 5 lakh and £200', true)).toBe(`₹${MASK} and £${MASK}`);
	});

	it('MA-372 AC2: a count of units or shares hides too: with the price, it gives the amount away (MA-156 1b)', () => {
		expect(maskSaid('6,437.512 units in their CAMS folio', true)).toBe(`${MASK} units in their CAMS folio`);
		expect(maskSaid('My 120 Infosys shares in Zerodha', true)).toBe(`My ${MASK} Infosys shares in Zerodha`);
	});

	it('MA-372 AC2: words that are not money stay', () => {
		for (const words of [
			'I have 2 holdings at Monzo',
			'on the 20th',
			'in 2026',
			'my ISA at Vanguard',
			'Vanguard FTSE Global All Cap 100',
			'Nifty 50 index fund',
			'remind me at 09:30',
			'added 2 holdings',
			'put 3 years on it',
			'paid on 10/12',
			'paid 1/3 of the loan',
			'remind me at 09:30, add 10:15 too',
			'5% a year for 3 years',
			'No pings after 9 pm'
		])
			expect(maskSaid(words, true)).toBe(words);
	});

	it('MA-372 AC2: with privacy off nothing changes, and a screen reader hears “hidden”', () => {
		expect(maskSaid('I put 200 into Balanced', false)).toBe('I put 200 into Balanced');
		expect(hideSaid('I put 200 into Balanced, about 10.8 units', true)).toBe(
			'I put hidden into Balanced, about hidden units'
		);
		expect(hideSaid('I put 200 into Balanced', false)).toBe('I put 200 into Balanced');
	});
});

describe('MA-372 AC2: the amounts the chat read in a member’s words are hidden exactly where they stand', () => {
	it('MA-372 AC2: a span the chat read hides its figure, whatever the words around it (R1-f2)', () => {
		const words = 'it is 2600';
		expect(maskSaid(words, true)).toBe(words);
		expect(maskSaid(words, true, spansOf(words, ['2600']))).toBe(`it is ${MASK}`);
		expect(hideSaid(words, true, spansOf(words, ['2600']))).toBe('it is hidden');
		expect(maskSaid('14805', true, [{ from: 0, to: 5 }])).toBe(MASK);
		expect(maskSaid('14805', false, [{ from: 0, to: 5 }])).toBe('14805');
	});

	it('MA-372 AC2: a span joins an amount it overlaps, keeping its currency; one outside the words is left out (R1-f2)', () => {
		const words = 'I put ₹ 5 lakh into Balanced';
		expect(maskSaid(words, true, spansOf(words, ['5 lakh']))).toBe(`I put ₹${MASK} into Balanced`);
		expect(maskSaid('200', true, [{ from: 2, to: 9 }])).toBe('200');
		expect(maskSaid('200', true, [{ from: 2, to: 1 }])).toBe('200');
		expect(maskSaid('200', true, [{ from: 0.5, to: 2 }])).toBe('200');
	});

	it('MA-372 AC2: a figure is found at a number’s edges, in either case, each once (R1-f2)', () => {
		expect(spansOf('fund 2000, then 200 more', ['200'])).toEqual([{ from: 16, to: 19 }]);
		expect(spansOf('5 LAKH in all', ['5 lakh'])).toEqual([{ from: 0, to: 6 }]);
		expect(spansOf('200 and 200', ['200', '200'])).toEqual([
			{ from: 0, to: 3 },
			{ from: 8, to: 11 }
		]);
		expect(spansOf('1.200', ['200'])).toEqual([]);
		expect(spansOf('200.5', ['200'])).toEqual([]);
		expect(spansOf('no figure', ['', 'k', '300'])).toEqual([]);
	});

	it('MA-372 AC2: the pieces mark each hidden figure, for a screen reader to hear “hidden” (R1-f6)', () => {
		expect(saidParts('I put 200 into £5 Balanced', true)).toEqual([
			{ text: 'I put ', hidden: false },
			{ text: MASK, hidden: true },
			{ text: ' into ', hidden: false },
			{ text: `£${MASK}`, hidden: true },
			{ text: ' Balanced', hidden: false }
		]);
		expect(saidParts('I put 200 into Balanced', false)).toEqual([{ text: 'I put 200 into Balanced', hidden: false }]);
		expect(saidParts('', true)).toEqual([]);
	});

	it('MA-372 AC2: the common ways to say a trade or a balance hide their figure: bought, sold, paid in, rs, in a place (R1-f2)', () => {
		for (const [words, masked] of [
			['I bought 20000 rs of Balanced today', `I bought ${MASK} rs of Balanced today`],
			['I sold 20000 rs of Balanced', `I sold ${MASK} rs of Balanced`],
			['I paid in 20000 rs into Balanced', `I paid in ${MASK} rs into Balanced`],
			['buy 1,450 of Infosys', `buy ${MASK} of Infosys`],
			['sell 300 of it', `sell ${MASK} of it`],
			['Rs. 20000 and 500 Rs', `Rs. ${MASK} and ${MASK} Rs`],
			['5000 in Monzo savings', `${MASK} in Monzo savings`],
			['I have 5000 in Monzo', `I have ${MASK} in Monzo`]
		] as const)
			expect(maskSaid(words, true)).toBe(masked);
	});
});

describe('MA-372 AC2: words that are not money stay, record names and days among them', () => {
	it('MA-372 AC2: every stub record’s name passes through unchanged (R1-f3)', () => {
		const h = new StubHousehold();
		const names = new Set([
			...h.assets.map((a) => a.name),
			...h.debts.map((d) => d.name),
			...V5.assets.map((a) => a.name),
			...V5.debts.map((d) => d.name)
		]);
		expect(names.size).toBeGreaterThan(80);
		for (const name of names) {
			expect(maskSaid(name, true)).toBe(name);
			expect(hideSaid(name, true)).toBe(name);
		}
		// the names R1-f3 found mangled
		for (const name of ['Fixed Deposit 4yrs @7.75% · SBI', 'Term Deposit 5 yr (7.35%) · Post Office', 'deposit 3rd'])
			expect(maskSaid(name, true)).toBe(name);
	});

	it('MA-372 AC2: a day, an ordinal, a count or an id after a money word stays (R1-f4)', () => {
		for (const words of [
			'paid 3 Dec',
			'saved 22 Oct',
			'paid 3rd of the month',
			'paid on the 5th',
			'send 2 reminders',
			'got 3 alerts',
			'MA-372 into review',
			'5',
			'added 2 holdings in Monzo'
		])
			expect(maskSaid(words, true)).toBe(words);
	});
});
