/** Opens a debt's own page, drawn (MA-496, MA-505): the frame, the island that stands in it and the words of the one way its
 * record asks for, fetched together, so that none is ever seen without the others. */
import type { LoanDraw } from '#lib/wealth/debt-drawn.ts';
import type DebtPage from './Debt.svelte';
import type { PictureModule, StoryModule } from './picture.ts';

/** How a debt is drawn: a loan's way, or a card. */
export type Way = LoanDraw['way'] | 'card';

const WAYS: ReadonlyMap<Way, () => Promise<StoryModule>> = new Map<Way, () => Promise<StoryModule>>([
	['repays', () => import('./repays.ts')],
	['level', () => import('./repays.ts')],
	['open', () => import('../level/open.ts')],
	['clear', () => import('../level/clear.ts')],
	['card', () => import('../card/story.ts')]
]);

export interface Opened {
	Debt: typeof DebtPage;
	picture: PictureModule | undefined;
}

export async function openDebt(way: Way): Promise<Opened> {
	const [{ default: Debt }, { default: Stage }, story] = await Promise.all([
		import('./Debt.svelte'),
		import('./Stage.svelte'),
		WAYS.get(way)?.()
	]);
	return { Debt, picture: story && { Stage, storyOf: story.storyOf } };
}
