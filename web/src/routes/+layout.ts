// A single-page app (ARCHITECTURE §8.4): rendered in the browser, served by adapter-static's index.html fallback.
import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { guard } from '#lib/auth/guard.ts';
import { appSession } from '#lib/auth/session.ts';

export const ssr = false;
export const prerender = false;

// The api's session decides who sees which page (MA-185, MA-75; auth-design §8.2): signed out, every page of the app
// goes to the sign-in page, which goes back to that page after signing in (b1); a signed-in member who opens the sign-in
// page goes Home. Invite and claim links open for anyone.
export const load = async ({ url }: { url: URL }): Promise<void> => {
	const to = await guard(url, appSession());
	if (to) redirect(307, resolve(to));
};
