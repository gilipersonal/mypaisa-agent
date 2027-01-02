/** How large each picture is as it is made (MA-501): what the drawn island, a plate's line and the camera need before there
 * is any 3D to measure. `w` and `h` are the solid one's own units and `flat` is the drawn one's height; the test beside
 * this holds every one to the picture itself. */
import type { AssetWhat } from '#lib/wealth/what.ts';

export interface Measure {
	w: number;
	h: number;
	flat: number;
}

const ONE: Record<AssetWhat, Measure> = {
	house: { w: 2, h: 1.89, flat: 92 },
	flat: { w: 1.15, h: 1.96, flat: 101 },
	villa: { w: 2.06, h: 1.22, flat: 60 },
	plot: { w: 1.96, h: 1, flat: 52 },
	building: { w: 1.44, h: 2.03, flat: 101 },
	savings_account: { w: 2.62, h: 2.3, flat: 98 },
	cash: { w: 2.17, h: 1.72, flat: 99 },
	rent_deposit: { w: 2.31, h: 2.01, flat: 101 },
	fixed_deposit: { w: 1.78, h: 1.87, flat: 93 },
	fixed_saver: { w: 2.08, h: 1.51, flat: 80 },
	mis: { w: 2.11, h: 1.79, flat: 94 },
	kvp: { w: 2.83, h: 2.11, flat: 105 },
	ppf: { w: 1.54, h: 1.84, flat: 97 },
	life_policy: { w: 2.18, h: 2.48, flat: 104 },
	ulip: { w: 2.21, h: 2.35, flat: 99 },
	share: { w: 2.01, h: 2.91, flat: 99 },
	mutual_fund: { w: 1.96, h: 2.12, flat: 95 },
	oeic: { w: 1.96, h: 2, flat: 83 },
	etf: { w: 2.36, h: 1.82, flat: 87 },
	commodity: { w: 2.66, h: 1.27, flat: 67 },
	investment_account: { w: 2.14, h: 2.22, flat: 94 },
	workplace_pension: { w: 2.34, h: 2.16, flat: 90 },
	sipp: { w: 3.2, h: 2.21, flat: 84 },
	nps: { w: 2.36, h: 2.18, flat: 89 }
};
/** A house, a flat and a villa are another building in India. */
const INDIA: Partial<Record<AssetWhat, Measure>> = {
	house: { w: 2.08, h: 1.75, flat: 78 },
	flat: { w: 1.07, h: 2.01, flat: 99 },
	villa: { w: 2.41, h: 1.55, flat: 77 }
};

export const measureOf = (what: AssetWhat, country: 'UK' | 'IN'): Measure =>
	(country === 'IN' ? INDIA[what] : undefined) ?? ONE[what];
