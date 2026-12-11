/** The wealth reads on the api: Home's three (MA-388, H1), the overview, What we own and owe and the day's rates; and
 * Assets with one asset's sheet (MA-217). Each body is the backend's document as it came, typed from `api-types.d.ts`
 * (generated from backend/openapi.json), and passed on unchanged: the door works out no figure. A refusal (4xx, 5xx) is
 * an `ApiError`, which the query client does not retry when it is a 4xx the api meant (a viewer's 403
 * `not_for_viewers` on Assets, until MA-396). `CompositeWealthSource` puts the stub's reads beside it.
 * Shared by both doors (lesson 48): no Svelte, no Svelte Query, no `import.meta.env`, nothing from `#lib/stub/`. */
import type { components } from '../api-types.d.ts';
import type { Rates } from '../formatting/fx.ts';
import type { DisplayCurrency, Overview, OwnOwe } from '../wealth/overview.ts';
import type { AssetFilters, AssetsPage, RecordSheet } from '../wealth/records.ts';
import { ApiError, toApiError, type ApiClient } from './client.ts';
import type { WealthSource } from './wealth.ts';

/** A viewer's refusal on Assets and one asset (MA-217 S2: 403 `not_for_viewers`, until MA-396 masks them): its words,
 * for the page to say in its place; undefined for any other error, which the page shows as could not be read. */
export function viewerRefusal(error: unknown): string | undefined {
	return error instanceof ApiError && error.status === 403 && error.code === 'not_for_viewers'
		? error.message
		: undefined;
}

/** The two Assets documents as the schema writes them, tuples kept (`[number, number]` points, three heads). The
 * typed client's `data` reads every tuple as an array (openapi-fetch's `Readable` maps `T[]` element by element), so
 * each read names the schema's own type for its body; these two checks hold the seam, that the schema's document is
 * the door's with no cast (MA-217 §8.2), and fail the typecheck the day it is not. */
type WireAssets = components['schemas']['AssetsPage'];
type WireSheet = components['schemas']['RecordSheet'];
export const assetsSeam = (page: WireAssets): AssetsPage => page;
export const sheetSeam = (sheet: WireSheet): RecordSheet => sheet;

/** Who is signed in, and the household's members with the names the database holds (MA-412, GET /v1/members). */
export type Members = components['schemas']['Members'];
export type MemberName = components['schemas']['MemberOut'];

/** The signed-in member's own entry in a members answer, or undefined while it is not there. */
export function signedInMember(answer: Members | undefined): MemberName | undefined {
	return answer?.members.find((m) => m.id === answer.me);
}

/** The reads the api answers today. */
export type ApiReads = Pick<WealthSource, 'overview' | 'ownOwe' | 'rates' | 'assets' | 'asset'>;

export class ApiWealthSource implements ApiReads {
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

	/** The Assets page for a view, a currency and the filters set (MA-217, AC1). */
	async assets(view: string, currency: DisplayCurrency, filters: AssetFilters): Promise<AssetsPage> {
		await this.ready();
		const { data, error, response } = await this.client.GET('/v1/assets', {
			params: {
				query: { view, currency, kind: filters.kind, country: filters.country, matures: filters.matures }
			}
		});
		if (data === undefined) throw toApiError(response.status, error);
		return assetsSeam(data);
	}

	/** One asset's sheet, with its XIRR chip and working (MA-217, AC2); no record is the `missing` sheet, not an error. */
	async asset(id: string, currency: DisplayCurrency): Promise<RecordSheet> {
		await this.ready();
		const { data, error, response } = await this.client.GET('/v1/assets/{record_id}', {
			params: { path: { record_id: id }, query: { currency } }
		});
		if (data === undefined) throw toApiError(response.status, error);
		return sheetSeam(data as WireSheet);
	}

	/** Who is signed in, and the household's members, named as the database holds them (MA-412). */
	async members(): Promise<Members> {
		await this.ready();
		const { data, error, response } = await this.client.GET('/v1/members');
		if (data === undefined) throw toApiError(response.status, error);
		return data;
	}
}
