/** The source Audit, Files and Activity read through (MA-184). The shell may provide one, as it provides the wealth
 * source; until it does, the pages make the stub themselves, once, for whoever the stubbed session is signed in as
 * (`?as=asha`, or the sign-in on this browser), `?stub=empty` and `?audit=`. The api takes the stub's place behind
 * `provideAudit`, and no page changes. */
import { getContext, setContext } from 'svelte';
import type { AuditSource } from '#lib/api/audit.ts';
import { browserSession } from '#lib/auth/session.ts';
import { StubAuditSource, auditScenarioOf } from '#lib/stub/audit.ts';
import { signedInAs, startsEmpty } from '#lib/stub/source.ts';

const KEY = Symbol('mp.audit');

export function provideAudit(source: AuditSource): void {
	setContext(KEY, source);
}

let stub: AuditSource | undefined;

/** The stub for this page load, made from the address the app was opened with. */
export function stubAudit(search: string, member: string | undefined): AuditSource {
	stub ??= new StubAuditSource({
		me: signedInAs(search) ?? member,
		empty: startsEmpty(search),
		scenario: auditScenarioOf(search)
	});
	return stub;
}

export function useAudit(): AuditSource {
	const provided = getContext<AuditSource | undefined>(KEY);
	return provided ?? stubAudit(window.location.search, browserSession().current()?.member);
}
