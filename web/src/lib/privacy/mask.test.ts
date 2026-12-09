import { describe, expect, it } from 'vitest';
import { MASK, hideAmounts, hideSaid, maskAmounts, maskSaid, maskedMoney } from './mask.ts';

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
	it('MA-372 AC2: a figure after a verb that moves money, before “into”, or as the whole answer is masked, with no sign', () => {
		expect(maskSaid('I put 200 into Balanced', true)).toBe(`I put ${MASK} into Balanced`);
		expect(maskSaid('200 into Monzo', true)).toBe(`${MASK} into Monzo`);
		expect(maskSaid('paid 1,450 on the mortgage', true)).toBe(`paid ${MASK} on the mortgage`);
		expect(maskSaid('Spent 89.99 at Tesco, saved 2,000.50', true)).toBe(`Spent ${MASK} at Tesco, saved ${MASK}`);
		expect(maskSaid('a balance of 5,000', true)).toBe(`a balance of ${MASK}`);
		expect(maskSaid('200', true)).toBe(MASK);
		expect(maskSaid(' 1,450.50 ', true)).toBe(MASK);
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
