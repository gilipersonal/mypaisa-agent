// MA-501 QA2-a1: a record's page that is open while its record is read again. In another currency it stays as it stands, on
// its date and with its figures, until the new ones are in; and where the record goes from under it (another address, a read
// that fails, a record deleted in the chat), it closes as it should, and the screen says what there is to say. The whole
// Assets screen is mounted, with the api answering when the test says so. The records are made up.
import { openPage, type PageElement } from './through/testing.ts';
import { QueryClient } from '@tanstack/svelte-query';
import { flushSync, mount, onDestroy, tick, unmount, type Component } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { wealthKeys } from '#lib/api/queries.ts';
import type { WealthSource } from '#lib/api/wealth.ts';
import { useHeaderChoice, type HeaderChoice } from '#lib/components/header/choice.svelte.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import type { RecordSheet } from '#lib/wealth/records.ts';
import type { Through } from '../through/types.ts';

type Draw = (at: Node) => void;
interface Given {
	choice: HeaderChoice;
	scene: { subject: object; onready: (made: Through | null) => void };
	editor: { onSave: (value: string) => void };
}
const given = vi.hoisted(() => ({ scenes: 0 }) as unknown as Given & { scenes: number });
const parts = vi.hoisted(() => {
	const nothing = { default: () => undefined };
	const inside = (at: Node, drawn?: (at: Node) => void): void => {
		const here = document.createComment('');
		(at as ChildNode).before(here);
		drawn?.(here);
	};
	return { nothing, inside };
});
vi.mock('$app/navigation', () => ({ goto: () => undefined, beforeNavigate: () => undefined }));
vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/assets/a'), params: {} } }));
vi.mock('#lib/components/header/HeaderControls.svelte', () => ({
	default: () => {
		given.choice = useHeaderChoice();
	}
}));
vi.mock('#lib/components/through/Sky.svelte', () => ({
	default: (at: Node, props: { children?: Draw }) => {
		parts.inside(at, props.children);
	}
}));
// as the real one: it says that its picture has gone as it is taken from the page
vi.mock('#lib/components/through/Scene.svelte', () => ({
	default: (_: Node, props: Given['scene']) => {
		given.scene = props;
		given.scenes += 1;
		onDestroy(() => {
			props.onready(null);
		});
	}
}));
vi.mock('#lib/components/through/Ruler.svelte', () => parts.nothing);
vi.mock('#lib/components/through/ShareBar.svelte', () => parts.nothing);
vi.mock('#lib/components/sheets/Stand.svelte', () => parts.nothing);
vi.mock('./FileViewer.svelte', () => parts.nothing);
vi.mock('./picture/Pop.svelte', () => ({
	default: (at: Node, props: { children?: Draw }) => {
		parts.inside(at, props.children);
	}
}));
vi.mock('#lib/components/correct/Editor.svelte', () => ({
	default: (_: Node, props: Given['editor']) => {
		given.editor = props;
	}
}));
vi.mock('./through/Strip.svelte', () => parts.nothing);
vi.mock('./through/Columns.svelte', () => parts.nothing);

const IN: Partial<Record<DisplayCurrency, string>> = { GBP: '500', INR: '55000', USD: '630' };
/** A home with two dates; its figure is in the currency it is read in. */
function recordOf(id: string, currency: DisplayCurrency): RecordSheet {
	const value = { amount: IN[currency] ?? '1', currency };
	const stop = (i: number) => ({
		id: `value:${String(i)}`,
		mark: 'value' as const,
		name: 'Valued',
		label: `Thu 1 Jan 202${String(5 + i)}`,
		short: 'Jan',
		day: `202${String(5 + i)}-01-01`,
		fig: value,
		text: [{ text: 'It was valued.' }],
		at: i
	});
	return {
		id,
		kind: 'asset',
		over: 'Home',
		title: `The home ${id}`,
		sub: '',
		value,
		chips: [],
		what: 'house',
		sections: [],
		admin: true,
		ask: 'Ask about it',
		update: 'Update it',
		valueEdit: { recordId: id, field: 'value', kind: 'amount', label: 'Value', current: value.amount, note: '' },
		picture: {
			today: '2026-12-23',
			rest: [{ text: 'It is owned outright.' }],
			time: { shows: 'plain', here: 1, today: 1, stops: [stop(0), stop(1)] }
		}
	} as unknown as RecordSheet;
}

/** What the api was asked for, answered when the test says so. */
const asked = new Map<string, { done: (sheet: RecordSheet) => void; fail: (why: Error) => void }>();
const never = () => new Promise<never>(() => undefined);
const source = new Proxy({} as WealthSource, {
	get: (_, name) =>
		name === 'asset'
			? (id: string, currency: DisplayCurrency) =>
					new Promise<RecordSheet>((done, fail) => asked.set(`${id} ${currency}`, { done, fail }))
			: name === 'correctRecord'
				? () => Promise.resolve({ version: 2, changed: true, by: 'Akash', day: 'Wed 23 Dec', time: '10:00' })
				: never
});
const settled = async () => {
	for (let i = 0; i < 4; i++) {
		flushSync();
		await tick();
		await new Promise((done) => setTimeout(done));
	}
	flushSync();
};

let close: (() => void) | undefined;
async function opened(id = 'a', width = 1200) {
	const main = openPage(width);
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	let on = $state(id);
	const made = mount(PageAskCase as unknown as Component<object>, {
		target: main as unknown as HTMLElement,
		props: {
			page: 'assets',
			source,
			client,
			get id() {
				return on;
			}
		}
	});
	close = () => {
		void unmount(made);
		client.clear();
	};
	await settled();
	asked.get(`${id} GBP`)?.done(recordOf(id, 'GBP'));
	await vi.waitFor(async () => {
		await settled();
		expect(given.scene).toBeDefined();
	});
	const at = (what: string): PageElement | null => main.querySelector(what);
	const go = async (to: string) => {
		on = to;
		await settled();
	};
	return { main, client, go, at, name: () => at('.ap-nm p')?.textContent };
}
afterEach(() => {
	close?.();
	close = undefined;
	asked.clear();
	given.scenes = 0;
	Reflect.deleteProperty(given, 'scene');
});
/** The picture is there, and the page is turned to its first date. */
async function turned() {
	const heard = new Map<string, (to: number) => void>();
	const made = {
		to: 1,
		here: 1,
		hour: 0,
		at: () => ({ x: 0, y: 0, front: false }),
		on: (what: string, tell: (to: number) => void) => void heard.set(what, tell),
		go: () => Promise.resolve(),
		redraw: () => undefined
	};
	given.scene.onready(made as unknown as Through);
	made.to = 0;
	heard.get('move')?.(0);
	heard.get('stop')?.(0);
	await settled();
}

describe('MA-501 QA2-a1: a record’s page that is open while its record is read', () => {
	it('MA-501 QA2-a1: in another currency it stays as it stands until the new figures are in', async () => {
		const { at, name } = await opened();
		await turned();
		const page = at('.ap');
		expect(name()).toBe('Valued · Thu 1 Jan 2025');
		given.choice.setCurrency('INR');
		await settled();
		expect(asked.has('a INR')).toBe(true);
		expect(at('.ap')).toBe(page);
		expect([name(), at('.ap-fig')?.textContent]).toEqual(['Valued · Thu 1 Jan 2025', expect.stringContaining('£500')]);
		asked.get('a INR')?.done(recordOf('a', 'INR'));
		await settled();
		expect(at('.ap')).toBe(page);
		expect([name(), at('.ap-fig')?.textContent]).toEqual([
			'Valued · Thu 1 Jan 2025',
			expect.stringContaining('₹55,000')
		]);
	});

	it('MA-501 QA2-a1: a read in another currency that fails says so, and the page comes back once it is read', async () => {
		const { main, at } = await opened();
		given.choice.setCurrency('USD');
		await settled();
		asked.get('a USD')?.fail(new Error('no'));
		await settled();
		expect(at('.ap')).toBeNull();
		expect(main.textContent).toContain('This record could not be read');
		given.choice.setCurrency('GBP');
		await settled();
		expect(at('.ap')).not.toBeNull();
	});

	it('MA-501 QA2-a1: from one asset’s address to another’s, the first one closes and the other opens', async () => {
		const { main, go, at } = await opened();
		const page = at('.ap');
		await go('b');
		expect(at('.ap.shape') ?? at('.ap')).not.toBe(page);
		expect(main.textContent).not.toContain('The home a');
		asked.get('b GBP')?.done(recordOf('b', 'GBP'));
		await vi.waitFor(async () => {
			await settled();
			expect(given.scenes).toBe(2);
		});
		expect(main.textContent).toContain('The home b');
	});

	it('MA-501 QA2-a1: a record deleted while its page is open says that it has gone; one that cannot be read again stays', async () => {
		const { main, client, at } = await opened();
		const page = at('.ap');
		const again = async () => {
			void client.invalidateQueries({ queryKey: wealthKeys.all });
			await settled();
			return asked.get('a GBP');
		};
		(await again())?.fail(new Error('no'));
		await settled();
		expect(at('.ap')).toBe(page);
		(await again())?.done({ missing: true } as unknown as RecordSheet);
		await settled();
		expect(at('.ap')).toBeNull();
		expect(main.textContent).toContain('No record at this address');
	});
});

describe('MA-501 QA2-a3: a value corrected on its own page', () => {
	it.each([
		['on a phone', 390, 'Saved'],
		['on a laptop, where its line is in sight', 1200, undefined]
	])('MA-501 QA2-a3: once kept it is said by the figure %s', async (_, width, word) => {
		const { at, client } = await opened('a', width);
		// every page would be read again first
		vi.spyOn(client, 'invalidateQueries').mockResolvedValue();
		const told = () => at('.ap-tell [data-told]')?.textContent.trim();
		expect(told()).toBeUndefined();
		at('.ap-fig button')?.fire('click');
		await settled();
		given.editor.onSave('600');
		await settled();
		expect(told()).toBe(word);
		// corrected again, the last one's word is gone
		at('.ap-fig button')?.fire('click');
		await settled();
		expect(told()).toBeUndefined();
	});
});
