// MA-497, MA-504: the place held for Home's house and for Assets' islands, while the figures or the picture's own file are
// read, is a file of its own. It is fetched when it is first drawn, and never by a page whose figures are here and have
// no picture.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '#lib/api/client.ts';
import { assetsQuery, homeQuery } from '#lib/api/queries.ts';
import { ApiWealthSource } from '#lib/api/wealth-api.ts';
import { CompositeWealthSource } from '#lib/api/wealth-composite.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import type { Home } from '#lib/wealth/home.ts';
import { NO_FILTERS } from '#lib/wealth/records.ts';

const asked = vi.hoisted(() => [] as string[]);
vi.mock('#lib/components/home/house/HouseWait.svelte', () => {
	asked.push('home');
	return { default: () => undefined };
});
vi.mock('#lib/components/records/isles/IslesShape.svelte', () => {
	asked.push('assets');
	return { default: () => undefined };
});

const GOLDEN = fileURLToPath(new URL('../../../../../backend/tests/golden/', import.meta.url));
const golden = (file: string): unknown => JSON.parse(readFileSync(`${GOLDEN}${file}`, 'utf8'));
/** The pages of a household with no picture: Home's document without its house, and Assets' as it was before the islands. */
const HOME = golden('home-page/v5.akash.household.GBP.json') as Home;
delete HOME.page?.house;
const DOCS: Record<string, unknown> = {
	'/v1/home': HOME,
	'/v1/assets': golden('assets/assets.akash.household.GBP.json')
};
const answer = (input: Request) =>
	Promise.resolve(
		new Response(JSON.stringify(DOCS[new URL(input.url).pathname]), { headers: { 'content-type': 'application/json' } })
	);
const api = new ApiWealthSource(createApiClient('http://api.test', answer as typeof fetch));
const source = new CompositeWealthSource(api, new StubWealthSource(new StubHousehold()));

/** Draws the page, and waits for every file it asked for. */
async function draw(page: 'home' | 'assets', client: QueryClient): Promise<string> {
	const { body } = render(PageAskCase, { props: { page, source, client } });
	await vi.dynamicImportSettled();
	return body;
}

describe('MA-497: the place held while the figures are read', () => {
	beforeEach(() => {
		asked.length = 0;
	});

	it.each(['home', 'assets'] as const)(
		'MA-497: %s, its figures here with no picture, never asks for it',
		async (page) => {
			const client = new QueryClient();
			if (page === 'home') await client.query(homeQuery(source, 'household', 'GBP'));
			else await client.query(assetsQuery(source, 'household', 'GBP', NO_FILTERS));
			expect((await draw(page, client)).length).toBeGreaterThan(200);
			expect(asked).toEqual([]);
		}
	);

	// The module is made once in a file of tests, so this one stands for every later draw: asked for, and once.
	it.each(['home', 'assets'] as const)('MA-497: %s asks for it while its figures are read', async (page) => {
		await draw(page, new QueryClient());
		expect(asked).toEqual([page]);
	});
});
