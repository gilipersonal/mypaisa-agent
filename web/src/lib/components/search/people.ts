/** The household's members by the names they go by, for the search (MA-502). One person's view of a page names no members,
 * only their ids, so they come from the answer that says who is signed in, which the app has read before a page is drawn. */
import { appSession } from '#lib/auth/session.ts';

export interface Person {
	id: string;
	label: string;
}

export const household = (): Person[] =>
	(appSession().me()?.members ?? []).map(({ id, name }) => ({ id, label: name }));
