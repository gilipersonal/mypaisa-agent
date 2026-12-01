/** Who is signed in, as the shell resolved it once for the life of the page: a dev switch in the address (`?as=meera`)
 * or the stubbed session's member (MA-185), so a page reached by a link later, with no switch in its address, still
 * shows the same person (MA-32: You). */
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
