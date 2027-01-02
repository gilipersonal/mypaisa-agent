/** Which home a record's picture is of (MA-503): its own form and its country's, and for a loan the home it bought. Both
 * the 3D homes and the flat ones ask here, so the two never part. */
import type { HomeWhat, OwedHomeWhat, What } from '#lib/wealth/what.ts';
import type { Look, PicCountry } from './types.ts';

export type AnyHome = HomeWhat | OwedHomeWhat;
/** What is drawn. A house and a flat are another building in each country; the rest are built the same in both. */
export type Build = 'houseUK' | 'houseIN' | 'flatUK' | 'flatIN' | 'villa' | 'plot' | 'building';

const FORMS: readonly HomeWhat[] = ['house', 'flat', 'villa', 'plot', 'building'];
/** What a loan bought when its record does not say, and where. */
const BOUGHT: Record<OwedHomeWhat, { form: HomeWhat; country: PicCountry }> = {
	mortgage: { form: 'house', country: 'UK' },
	home_loan: { form: 'flat', country: 'IN' },
	home_loan_building: { form: 'building', country: 'IN' }
};

export const isHome = (what: What): what is HomeWhat => FORMS.some((form) => form === what);

function formOf(what: AnyHome, { form }: Look): HomeWhat {
	if (isHome(what)) return what;
	if (what === 'home_loan_building') return 'building';
	return FORMS.find((one) => one === form) ?? BOUGHT[what].form;
}

export function buildOf(what: AnyHome, o: Look): Build {
	const form = formOf(what, o);
	if (form !== 'house' && form !== 'flat') return form;
	return `${form}${o.country ?? (isHome(what) ? 'UK' : BOUGHT[what].country)}`;
}

/** How much of a home being built has its walls: the share of its loan that was drawn, and none of it, the bare frame,
 * where nobody knows or says. */
export const wallsUp = ({ full, hidden }: Look): number =>
	full === undefined || hidden ? 0 : Math.max(0, Math.min(1, full));
