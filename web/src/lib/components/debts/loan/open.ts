/** Opens a debt's own page, drawn (MA-496): the frame and the one picture its record asks for, fetched together, so that
 * neither is ever seen without the other. */
import type { LoanDraw } from '#lib/wealth/debt-drawn.ts';
import type DebtPage from './Debt.svelte';
import type { PictureModule } from './picture.ts';

/** How a debt is drawn: a loan's way, or a card. */
export type Way = LoanDraw['way'] | 'card';

const LOOKS: Record<Way, string> = {
	repays: 'Repays',
	level: 'Level',
	open: 'Open',
	clear: 'Clear',
	card: 'Card'
};

const FILES = import.meta.glob<PictureModule>([
	'./Repays.svelte',
	'../level/{Level,Open,Clear}.svelte',
	'../card/Card.svelte'
]);

export interface Opened {
	Debt: typeof DebtPage;
	picture: PictureModule | undefined;
}

export async function openDebt(way: Way): Promise<Opened> {
	const file = Object.entries(FILES).find(([path]) => path.endsWith(`/${LOOKS[way]}.svelte`))?.[1];
	const [{ default: Debt }, picture] = await Promise.all([import('./Debt.svelte'), file?.()]);
	return { Debt, picture };
}
