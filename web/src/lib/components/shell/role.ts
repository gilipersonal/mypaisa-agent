/** Whether the signed-in member is an admin, from the shell, so a page can leave out what only admins see: the
 * Admin center under More (MA-184; board Web v4 · Audit, activity and files 1a, section 11). */
import { getContext, setContext } from 'svelte';

const KEY = Symbol('mp.admin-flag');

export function provideAdminFlag(admin: boolean): void {
	setContext(KEY, admin);
}

/** True when no shell provided it, as on a page rendered on its own in a test. */
export function useAdminFlag(): boolean {
	return getContext<boolean | undefined>(KEY) ?? true;
}
