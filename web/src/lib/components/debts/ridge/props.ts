/** What the range takes beyond `RidgeProps` (MA-496, 1d): three things a page can leave out. */
import type { MonthNo, RidgeProps, RidgeView } from '../parts.ts';

export interface RangeProps extends Omit<RidgeProps, 'onframe'> {
	/** The share of the height (without `pad.bottom`) kept clear over the highest paper; about 0.45 when left out. */
	roof?: number | undefined;
	/** False: it is simply there, with no pop-up book on its first sight. */
	arrive?: boolean | undefined;
	/** As `RidgeProps` has it, and where the walker stands at this moment, for a label over their head: on the way to a month a
	 * page has set, `at` is there already and they are not. The view is another object only when places changed. */
	onframe?: ((view: RidgeView, times: number, walker: { x: number; y: number; month: MonthNo }) => void) | undefined;
}
