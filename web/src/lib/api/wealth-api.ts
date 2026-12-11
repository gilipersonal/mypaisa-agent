/** Home's three reads on the api (MA-388, H1): the overview, What we own and owe, and the day's rates. Each body is
 * the backend's document as it came, typed from `api-types.d.ts` (generated from backend/openapi.json), and passed on
 * unchanged: the door works out no figure. A refusal (4xx, 5xx) is an `ApiError`, which the query client does not retry
 * when it is a 4xx the api meant. `CompositeWealthSource` puts the stub's five held cards beside it.
 * Shared by both doors (lesson 48): no Svelte, no Svelte Query, no `import.meta.env`, nothing from `#lib/stub/`. */
import type { Rates } from '../formatting/fx.ts';
import type { DisplayCurrency, Overview, OwnOwe } from '../wealth/overview.ts';
import { toApiError, type ApiClient } from './client.ts';
import type { WealthSource } from './wealth.ts';

export class ApiWealthSource implements Pick<WealthSource, 'overview' | 'ownOwe' | 'rates'> {
	constructor(
		private readonly client: ApiClient,
		/** Run before each read: on the laptop, the local sign-in (`#lib/local/session.ts`). */
		private readonly ready: () => Promise<void> = () => Promise.resolve()
	) {}

	async overview(view: string, currency: DisplayCurrency): Promise<Overview> {
		await this.ready();
		const { data, error, response } = await this.client.GET('/v1/overview', {
			params: { query: { view, currency } }
		});
		if (data === undefined) throw toApiError(response.status, error);
		return data;
	}

	async ownOwe(view: string, currency: DisplayCurrency): Promise<OwnOwe> {
		await this.ready();
		const { data, error, response } = await this.client.GET('/v1/own-owe', {
			params: { query: { view, currency } }
		});
		if (data === undefined) throw toApiError(response.status, error);
		return data;
	}

	async rates(): Promise<Rates> {
		await this.ready();
		const { data, error, response } = await this.client.GET('/v1/rates');
		if (data === undefined) throw toApiError(response.status, error);
		return data;
	}
}
