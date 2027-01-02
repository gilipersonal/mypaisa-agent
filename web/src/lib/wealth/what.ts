/** What a record is, as its picture says it (MA-503): the api sends one of these words with every record it lists, and the
 * door draws that thing and no other. A property's comes from its own `form`; every other from its kind. Types only. */

export type HomeWhat = 'house' | 'flat' | 'villa' | 'plot' | 'building';
export type CashWhat = 'savings_account' | 'cash';
export type DepositWhat =
	'fixed_deposit' | 'fixed_saver' | 'mis' | 'kvp' | 'ppf' | 'life_policy' | 'ulip' | 'rent_deposit';
export type InvestmentWhat = 'share' | 'mutual_fund' | 'oeic' | 'etf' | 'commodity' | 'investment_account';
export type PensionWhat = 'workplace_pension' | 'sipp' | 'nps';
/** A loan that bought a home: the very home, with the lender's tag on its key. */
export type OwedHomeWhat = 'mortgage' | 'home_loan' | 'home_loan_building';
export type DebtPicWhat = OwedHomeWhat | 'car_loan' | 'personal_loan' | 'bnpl' | 'credit_card' | 'other_loan';

/** A variation its picture takes: silver where a commodity is that and not gold, and for a loan the home it bought. */
export type WhatForm = 'silver' | HomeWhat;

export type AssetWhat = HomeWhat | CashWhat | DepositWhat | InvestmentWhat | PensionWhat;
export type What = AssetWhat | DebtPicWhat;
