/** Signing in on the laptop for Home in api mode (MA-388): the local app's stub sign-in (`POST /v1/auth/local`, in
 * `scripts/local/app.py`) answers with an HttpOnly cookie, and every later read carries it, so no page script holds a
 * token (ARCHITECTURE §4.5's browser rule). It is posted once a page for each member; a refused sign-in is tried again
 * on the next read. Deployed, MA-75's sign-in replaces it, and a build refuses api mode until then (`vite.config.ts`). */

const signedIn = new Map<string, Promise<void>>();

export function signInLocal(member: string, fetchImpl: typeof fetch = (...a) => fetch(...a)): Promise<void> {
	const known = signedIn.get(member);
	if (known) return known;
	const once = fetchImpl('/v1/auth/local', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		credentials: 'same-origin',
		body: JSON.stringify({ member })
	}).then((response) => {
		if (!response.ok)
			throw new Error(`Signing in as ${member} on the local stack answered ${String(response.status)}.`);
	});
	signedIn.set(member, once);
	once.catch(() => signedIn.delete(member));
	return once;
}

/** Who signs in on the local stack (MA-414): the member this browser signed in as, or the `?as=` member, when one is
 * named, else the stub's member. The stub falls back to its admin for a member it does not hold, as the owner's own
 * database's members are not, and the local stack refuses that admin there (401), so the named member goes first. */
export function localMember(named: string | undefined, stubMember: string): string {
	return named?.trim() ? named : stubMember;
}

/** Forgets every sign-in of this page (tests). */
export function forgetLocalSessions(): void {
	signedIn.clear();
}
