/** One look for each island a debt can stand on, for the tests. */
import type { Plot } from '#lib/world/debt-plots.ts';
import type { DebtLook } from '../parts.ts';

const LOOKS: Record<Plot, DebtLook> = {
	house: { what: 'mortgage', tone: 'c2', nth: 0 },
	flats: { what: 'home_loan', tone: 'c5', nth: 0 },
	tower: { what: 'home_loan', tone: 'c5', nth: 1 },
	frame: { what: 'home_loan_building', tone: 'c5', nth: 0 },
	car: { what: 'car_loan', tone: 'c4', nth: 0 },
	van: { what: 'car_loan', tone: 'c4', nth: 1 },
	letter: { what: 'personal_loan', tone: 'c3', nth: 0 },
	door: { what: 'personal_loan', tone: 'c3', nth: 1 },
	phone: { what: 'bnpl', tone: 'c1', nth: 0 },
	parcel: { what: 'other_loan', tone: 'owed', nth: 0 },
	raft: { what: 'credit_card', tone: 'owed', nth: 0 }
};
export const lookOn = (plot: Plot): DebtLook => LOOKS[plot];
export const EVERY = Object.values(LOOKS);
