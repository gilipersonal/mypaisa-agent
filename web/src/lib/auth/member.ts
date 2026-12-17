/** Who is signed in, as the shell resolved it once for the life of the page from the api's session (`GET /v1/members`,
 * MA-185; no address switch since MA-417), so a page reached by a link later still shows the same person (MA-32:
 * You). */
import { getContext, setContext } from 'svelte';

const KEY = Symbol('mp.member');

export function provideMember(id: string): void {
	setContext(KEY, id);
}

export function useMember(): string {
	const id = getContext<string | undefined>(KEY);
	if (id === undefined) throw new Error('a page that needs who is signed in is used outside the shell');
	return id;
}
