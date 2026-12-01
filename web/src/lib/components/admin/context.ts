/** The Admin center's source and the browser's sign-in again, which its layout provides to every page and dialog
 * under it (MA-184). The backend stories put the api and the real Apple, Google and passkey sign-ins behind the same two. */
import { getContext, setContext } from 'svelte';
import type { AdminSource, SignInAgain } from '#lib/api/admin.ts';

export interface AdminKit {
	source: AdminSource;
	signIn: SignInAgain;
}

const KEY = Symbol('mp.admin');

export function provideAdmin(kit: AdminKit): void {
	setContext(KEY, kit);
}

export function useAdmin(): AdminKit {
	const kit = getContext<AdminKit | undefined>(KEY);
	if (!kit) throw new Error('an Admin center page is used outside the layout that provides its source');
	return kit;
}
