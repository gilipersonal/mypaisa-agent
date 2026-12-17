/** The api client both doors use (MA-194, MA-266): typed from the backend's OpenAPI schema (`api-types.d.ts`, generated
 * by `pnpm --dir web api:types` from backend/openapi.json), so a renamed field fails svelte-check, not a member's screen.
 * The web app and the api share one origin (auth-design §1.3, OQ-2): on the laptop Vite proxies /v1 to the local stack,
 * on dev CloudFront sends /v1/* to the api; so the base URL is empty and every call carries the session cookie,
 * `credentials: "same-origin"` (MA-185, §8.2). The cookie is HttpOnly: nothing here reads it.
 * Shared by both doors (lesson 48): no Svelte, no Svelte Query, no `import.meta.env`. */
import createClient, { type Client, type Middleware } from 'openapi-fetch';
import type { paths } from '../api-types.d.ts';

export type ApiClient = Client<paths>;

/** Told of a refusal that ends what the page may show (§8.2): 401 `session_ended` and 403 `paused`. */
export type SessionWatch = (refusal: ApiError) => void;

export function createApiClient(
	baseUrl = '',
	fetchImpl: typeof fetch = (...a) => fetch(...a),
	watch?: SessionWatch
): ApiClient {
	const client = createClient<paths>({ baseUrl, fetch: fetchImpl, credentials: 'same-origin' });
	if (watch) client.use(sessionWatch(watch));
	return client;
}

/** An error the api answered with: its RFC 9457 problem, or the bare status when the body was not one. `extra` holds the
 * problem's own members beyond the four RFC 9457 names (a claim's `used_at`, say), when the api sends any. */
export class ApiError extends Error {
	constructor(
		readonly status: number,
		readonly code: string,
		detail: string,
		readonly extra: Readonly<Record<string, unknown>> = {}
	) {
		super(detail);
		this.name = 'ApiError';
	}
}

const PROBLEM_NAMES = new Set(['type', 'title', 'status', 'detail']);

export function toApiError(status: number, body: unknown): ApiError {
	const p = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
	const type = typeof p.type === 'string' ? p.type : undefined;
	const code = type?.split('#')[1] ?? `http_${String(status)}`;
	const detail = typeof p.detail === 'string' ? p.detail : `The request failed (${String(status)}).`;
	const extra = Object.fromEntries(Object.entries(p).filter(([k]) => !PROBLEM_NAMES.has(k)));
	return new ApiError(status, code, detail, extra);
}

/** The two refusals any call can meet once a member is in (MA-75, §3.5): the session ended, or the member was paused. */
export function endsSession(refusal: ApiError): boolean {
	return (
		(refusal.status === 401 && refusal.code === 'session_ended') ||
		(refusal.status === 403 && refusal.code === 'paused')
	);
}

/** Sign-in's own routes answer `paused` and the rest to the page that asked; only every other call is watched. */
const SIGN_IN_ROUTES = '/v1/auth/';

/** The middleware that tells the page when a call's answer ends its session (§8.2), and passes every answer on as it
 * came. */
export function sessionWatch(watch: SessionWatch): Middleware {
	return {
		async onResponse({ schemaPath, response }) {
			if (schemaPath.startsWith(SIGN_IN_ROUTES)) return undefined;
			if (response.status !== 401 && response.status !== 403) return undefined;
			const body: unknown = await response
				.clone()
				.json()
				.catch(() => undefined);
			const refusal = toApiError(response.status, body);
			if (endsSession(refusal)) watch(refusal);
			return undefined;
		}
	};
}
