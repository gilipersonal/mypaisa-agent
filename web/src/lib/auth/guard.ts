/** Who may open which page (MA-185, MA-75; docs/backend/auth-design.md §8.2): the api's session decides. Signed out,
 * every page of the app goes to the sign-in page, and the page asked for is kept for this tab, to go back to after
 * signing in (b1). The sign-in page sends a signed-in member Home. An invite link (`/join#t=`), a claim link
 * (`/claim#t=`) and Google's return (`/auth/google#id_token=`, MA-426) open for anyone, and ask the api nothing, so
 * Google's return takes its fragment before any call to the api. No address switch lets a page in. */

export const SIGN_IN = '/sign-in' as const;
export const HOME = '/' as const;
export const JOIN = '/join' as const;
export const CLAIM = '/claim' as const;
/** Where Google's sign-in page sends the browser back (MA-426, auth-design §3.1 step 4). */
export const GOOGLE_RETURN = '/auth/google' as const;

const DOORS: readonly string[] = [SIGN_IN, JOIN, CLAIM, GOOGLE_RETURN];

function bare(pathname: string): string {
	return pathname.replace(/\/+$/, '') || '/';
}

/** The pages drawn without the app's shell: sign-in, an invite link, a claim link and Google's return. */
export function isDoor(pathname: string): boolean {
	return DOORS.includes(bare(pathname));
}

/** What the guard needs of the session (`#lib/auth/session.ts`). */
export interface Guarded {
	check(): Promise<{ kind: 'in' } | { kind: 'out'; why: 'none' | 'ended' | 'paused' | 'noanswer' }>;
	note(why: 'none' | 'ended' | 'paused' | 'noanswer'): void;
	remember(path: string): void;
}

/** Where to send a page instead, or nothing to let it open. */
export async function guard(
	url: Pick<URL, 'pathname' | 'search'>,
	session: Guarded
): Promise<typeof SIGN_IN | typeof HOME | undefined> {
	const path = bare(url.pathname);
	if (path === JOIN || path === CLAIM || path === GOOGLE_RETURN) return undefined;
	const check = await session.check();
	if (path === SIGN_IN) {
		if (check.kind === 'in') return HOME;
		session.note(check.why);
		return undefined;
	}
	if (check.kind === 'in') return undefined;
	session.remember(`${url.pathname}${url.search}`);
	session.note(check.why);
	return SIGN_IN;
}
