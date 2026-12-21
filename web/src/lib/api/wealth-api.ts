/** The wealth reads on the api: Home's three (MA-388, H1), the overview, What we own and owe and the day's rates;
 * Assets with one asset's sheet (MA-217) and every investment together (MA-459); and Debts with one debt's sheet
 * (MA-447); and the one write, a correction in place to a record (MA-459). Each body is the backend's document as it came, typed from `api-types.d.ts`
 * (generated from backend/openapi.json), and passed on unchanged: the door works out no figure. A refusal (4xx, 5xx) is
 * an `ApiError`, which the query client does not retry when it is a 4xx the api meant (a viewer's 403
 * `not_for_viewers` on Assets, until MA-396; Debts are shown to everyone, viewers included, so a viewer is never refused
 * them). `CompositeWealthSource` puts the stub's reads beside it.
 * Shared by both doors (lesson 48): no Svelte, no Svelte Query, no `import.meta.env`, nothing from `#lib/stub/`. */
import type { components } from '../api-types.d.ts';
import type { Rates } from '../formatting/fx.ts';
import type { DisplayCurrency, Overview, OwnOwe } from '../wealth/overview.ts';
import type {
	AssetFilters,
	AssetsPage,
	DebtsPage,
	InvestmentsPage,
	Kept,
	RecordCorrection,
	RecordSheet
} from '../wealth/records.ts';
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

/** Every investment together (MA-459), held to the door's type the same way. */
type WireInvestments = components['schemas']['InvestmentsPage'];
export const investmentsSeam = (page: WireInvestments): InvestmentsPage => page;

/** The two Debts documents (MA-447), held to the door's types the same way: the Debts page, and one debt's sheet, which
 * the door draws as a `RecordSheet` of kind `debt`. */
type WireDebts = components['schemas']['DebtsPage'];
type WireDebtSheet = components['schemas']['DebtSheet'];
export const debtsSeam = (page: WireDebts): DebtsPage => page;
export const debtSheetSeam = (sheet: WireDebtSheet): RecordSheet => sheet;

/** Who is signed in, and the household's members with the names the database holds (MA-412, GET /v1/members). */
export type Members = components['schemas']['Members'];
export type MemberName = components['schemas']['MemberOut'];

/** The signed-in member's own entry in a members answer, or undefined while it is not there. */
export function signedInMember(answer: Members | undefined): MemberName | undefined {
	return answer?.members.find((m) => m.id === answer.me);
}

/** What the api answers today: its reads, and a correction in place. */
export type ApiReads = Pick<
	WealthSource,
	'overview' | 'ownOwe' | 'rates' | 'assets' | 'asset' | 'investments' | 'debts' | 'debt' | 'correctRecord'
>;

/** Whether the api refused a correction for good: a 4xx that is not "sign in again". Anything else (no answer, a 5xx, a
 * session that ended) may still be taken, so what waits in this browser stays (design 9.3). */
export function refusedForGood(error: unknown): boolean {
	return error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 401;
}

/** The reads, for the member the session cookie names (MA-185: the api's own session, carried on every call). */
export class ApiWealthSource implements ApiReads {
	constructor(private readonly client: ApiClient) {}

	async overview(view: string, currency: DisplayCurrency): Promise<Overview> {
		const { data, error, response } = await this.client.GET('/v1/overview', {
			params: { query: { view, currency } }
		});
		if (data === undefined) throw toApiError(response.status, error);
		return data;
	}

	async ownOwe(view: string, currency: DisplayCurrency): Promise<OwnOwe> {
		const { data, error, response } = await this.client.GET('/v1/own-owe', {
			params: { query: { view, currency } }
		});
		if (data === undefined) throw toApiError(response.status, error);
		return data;
	}

	async rates(): Promise<Rates> {
		const { data, error, response } = await this.client.GET('/v1/rates');
		if (data === undefined) throw toApiError(response.status, error);
		return data;
	}

	/** The Assets page for a view, a currency and the filters set (MA-217, AC1). */
	async assets(view: string, currency: DisplayCurrency, filters: AssetFilters): Promise<AssetsPage> {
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
		const { data, error, response } = await this.client.GET('/v1/assets/{record_id}', {
			params: { path: { record_id: id }, query: { currency } }
		});
		if (data === undefined) throw toApiError(response.status, error);
		return sheetSeam(data as WireSheet);
	}

	/** Every investment together, for a view and a currency (MA-459). */
	async investments(view: string, currency: DisplayCurrency): Promise<InvestmentsPage> {
		const { data, error, response } = await this.client.GET('/v1/investments', {
			params: { query: { view, currency } }
		});
		if (data === undefined) throw toApiError(response.status, error);
		return investmentsSeam(data as WireInvestments);
	}

	/** A correction in place to a figure of a record (MA-459), sent with the value the screen showed and this Save's own
	 * id. It answers who and when, never a figure. A refusal is an `ApiError` by its code (`refusalWords` says it); no
	 * answer is the fetch's own error. */
	async correctRecord({ recordId, field, value, seen, id }: RecordCorrection): Promise<Kept> {
		const { data, error, response } = await this.client.PATCH('/v1/records/{record_id}', {
			params: { path: { record_id: recordId } },
			body: { field, value, seen, requestId: id }
		});
		if (data === undefined) throw toApiError(response.status, error);
		const { version, changed, by, day, time } = data;
		return { version, changed, by, day, time };
	}

	/** The Debts page for a view and a currency (MA-447); shown to every member, viewers included. */
	async debts(view: string, currency: DisplayCurrency): Promise<DebtsPage> {
		const { data, error, response } = await this.client.GET('/v1/debts', {
			params: { query: { view, currency } }
		});
		if (data === undefined) throw toApiError(response.status, error);
		return debtsSeam(data as WireDebts);
	}

	/** One debt's sheet (MA-447); no debt on record (an asset's id, a deleted one's) is the `missing` sheet, not an
	 * error. */
	async debt(id: string, currency: DisplayCurrency): Promise<RecordSheet> {
		const { data, error, response } = await this.client.GET('/v1/debts/{record_id}', {
			params: { path: { record_id: id }, query: { currency } }
		});
		if (data === undefined) throw toApiError(response.status, error);
		return debtSheetSeam(data as WireDebtSheet);
	}

	/** Who is signed in, and the household's members, named as the database holds them (MA-412). */
	async members(): Promise<Members> {
		const { data, error, response } = await this.client.GET('/v1/members');
		if (data === undefined) throw toApiError(response.status, error);
		return data;
	}
}
