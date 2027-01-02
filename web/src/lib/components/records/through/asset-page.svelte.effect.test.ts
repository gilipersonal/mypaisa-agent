// MA-501 (1b): an asset's page with its joins in it: what it gives the parts it is made of, and where the keyboard's place
// goes as the way back comes and goes. It is mounted as the browser mounts it, on a page just large enough for it
// (testing.ts). The words, the labels and the way back are its own; the picture, the sky, the ruler and the sheet stand in.
// The record and its figures are made up.
import { openPage, page, type PageElement } from './testing.ts';
import { createRawSnippet, flushSync, mount, tick, unmount, type Component, type Snippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PicFact, Picture, TimeStop } from '#lib/wealth/picture.ts';
import type { RecordEdit, RecordSheet } from '#lib/wealth/records.ts';
import { ThroughIDs } from '../../through/ids.ts';
import type { Through } from '../../through/types.ts';
import { browserCopy, CopyState } from '../key-details.svelte.ts';
import AssetPage from './AssetPage.svelte';
import { BACK } from './focus.ts';
import { IDS } from './ids.ts';
import PartCase from './PartCase.svelte';
import type { Told } from './press.ts';

type Draw = (at: Node) => void;
interface Given {
	scene: { near: string | null; hidden: boolean; onready: (made: Through | null) => void };
	strip: { facts: readonly PicFact[]; onPress: (fact: PicFact) => void };
}
/** What the page gave the parts that stand in here. */
const given = vi.hoisted(() => ({}) as Given);
const parts = vi.hoisted(() => {
	const nothing = { default: () => undefined };
	const put = (at: Node, id: string, more: Record<string, string> = {}): void => {
		const made = document.createElement('div');
		for (const [name, to] of Object.entries({ 'data-testid': id, ...more })) made.setAttribute(name, to);
		(at as ChildNode).before(made);
	};
	const inside = (at: Node, ...drawn: (((at: Node) => void) | undefined)[]): void => {
		for (const one of drawn) {
			const here = document.createComment('');
			(at as ChildNode).before(here);
			one?.(here);
		}
	};
	return { nothing, put, inside };
});
vi.mock('#lib/components/through/Sky.svelte', () => ({
	default: (at: Node, props: { children?: Draw }) => {
		parts.inside(at, props.children);
	}
}));
vi.mock('#lib/components/through/Scene.svelte', () => ({
	default: (at: Node, props: Given['scene'] & { children?: Draw }) => {
		given.scene = props;
		parts.inside(at, props.children);
	}
}));
vi.mock('#lib/components/through/Ruler.svelte', () => ({
	default: (at: Node) => {
		parts.put(at, 'mp.through.ruler');
	}
}));
vi.mock('#lib/components/sheets/Stand.svelte', () => ({
	default: (at: Node, props: { head: Draw; body: Draw }) => {
		parts.inside(at, props.head, props.body);
	}
}));
vi.mock('./Strip.svelte', () => ({
	default: (_: Node, props: Given['strip']) => {
		given.strip = props;
	}
}));
vi.mock('./Columns.svelte', () => parts.nothing);
vi.mock('#lib/components/through/ShareBar.svelte', () => parts.nothing);

const gbp = (amount: string) => ({ amount, currency: 'GBP' as const });
const stop = (i: number, fig: string): TimeStop => ({
	id: `value:${String(i)}`,
	mark: 'value',
	name: 'Valued',
	label: `Thu 1 Jan 202${String(4 + i)}`,
	short: 'Jan',
	day: `202${String(4 + i)}-01-01`,
	fig: gbp(fig),
	text: [{ text: 'It was valued.' }],
	pairs: [{ key: 'own', label: 'Owned', fig: gbp(fig), tone: 'own' }],
	at: i / 2
});
const FIRST: PicFact = { id: 'first', label: 'First valued', text: '2024', lights: ['value:0'] };
/** A home with three values on record, the last of them `value`. */
function recordOf(value: string, edit = false): RecordSheet & { picture: Picture } {
	const picture: Picture = {
		today: '2026-12-23',
		rest: [{ text: 'It is owned outright.' }],
		facts: [FIRST],
		time: { shows: 'plain', here: 2, today: 1, stops: [stop(0, '1'), stop(1, '2'), stop(2, value)] }
	};
	const valueEdit: RecordEdit = {
		recordId: 'a',
		field: 'value',
		kind: 'amount',
		label: 'Value',
		current: value,
		note: ''
	};
	return {
		id: 'a',
		kind: 'asset',
		over: 'Home',
		title: 'A home',
		sub: '',
		value: gbp(value),
		...(edit ? { valueEdit } : {}),
		chips: [],
		what: 'house',
		sections: [],
		admin: true,
		ask: 'Ask about it',
		update: 'Update it',
		picture
	};
}

let close: (() => void) | undefined;
/** The page of a record, mounted; its root, and what is on it. */
async function opened(
	sheet: RecordSheet & { picture: Picture },
	o: { width?: number; masked?: boolean; valueTold?: Told; after?: Snippet } = {}
) {
	const main = openPage(o.width ?? 390);
	const none = createRawSnippet(() => ({ render: () => '<i></i>' }));
	const nothing = () => undefined;
	const of = {
		sheet,
		picture: sheet.picture,
		uid: 's',
		back: { href: '/assets', label: 'All assets' },
		editing: undefined,
		copy: new CopyState(browserCopy()),
		onEdit: nothing,
		onCancel: nothing,
		onBack: nothing,
		onOpenFile: nothing,
		value: none,
		editor: none,
		valueTold: o.valueTold,
		after: o.after ?? none,
		files: none
	};
	const made = mount(PartCase as unknown as Component<object>, {
		target: main as unknown as HTMLElement,
		props: { part: AssetPage, of, masked: o.masked ?? false }
	});
	close = () => void unmount(made);
	// the picture comes after the figures
	await vi.waitFor(() => {
		flushSync();
		expect(given.scene).toBeDefined();
	});
	const on = (what: string): PageElement => {
		const found = main.querySelector(what);
		if (!found) throw new Error(`the page has no ${what}`);
		return found;
	};
	return { main, on };
}
afterEach(() => {
	close?.();
	close = undefined;
	Reflect.deleteProperty(given, 'scene');
});
/** What has the focus, by the name the page gives it. */
const focused = () => {
	const { plate, testid } = page.activeElement?.dataset ?? {};
	return plate === undefined ? testid : `the label ${plate}`;
};
const settled = async () => {
	flushSync();
	await tick();
	await tick();
};

/** Gives the page a picture that turns when the test says so, as by a hand or by what the page asked of it. */
function turned() {
	const asked: number[] = [];
	const heard = new Map<string, (to: number) => void>();
	const made = {
		to: 2,
		here: 2,
		hour: 0,
		at: () => ({ x: 0, y: 0, front: false }),
		on: (what: string, tell: (to: number) => void) => {
			if (!heard.has(what)) heard.set(what, tell);
			return () => undefined;
		},
		go: (to: number) => {
			asked.push(to);
			made.to = to;
			return Promise.resolve();
		}
	};
	given.scene.onready(made as unknown as Through);
	flushSync();
	return { asked, tell: (what: 'move' | 'stop', to: number) => heard.get(what)?.(to) };
}

describe('MA-501: an asset’s page and the parts it is made of', () => {
	it('MA-501 R2-a1 r1-f201: with amounts hidden its large figure is of one size, whatever the figure is', async () => {
		const sizes: Record<string, string[]> = { shown: [], hidden: [] };
		for (const masked of [false, true])
			for (const [value, edit] of [
				['9', false],
				['98765432', true]
			] as const) {
				const { on } = await opened(recordOf(value, edit), { masked });
				sizes[masked ? 'hidden' : 'shown']?.push(on('.ap').style.getPropertyValue('--fig'));
				close?.();
			}
		const [short, long] = sizes.shown ?? [];
		expect(parseFloat(short ?? '')).toBeGreaterThan(parseFloat(long ?? ''));
		expect(sizes.hidden?.[0]).toMatch(/^\d+px$/);
		expect(sizes.hidden?.[1]).toBe(sizes.hidden?.[0]);
	});

	it.each([
		['a phone', 390],
		['a laptop', 1200]
	])(
		'MA-501 R2-a1 r1-f203: on %s, after Escape the keyboard’s place is on the label that was pressed',
		async (_, width) => {
			const { main, on } = await opened(recordOf('30'), { width });
			on('[data-plate="own"]').focus();
			on('[data-plate="own"]').fire('click');
			await settled();
			expect(given.scene.near).toBe('own');
			expect(focused()).toBe(IDS.back);
			// as the scene does at Escape
			given.scene.near = null;
			await settled();
			expect(main.querySelector(BACK)).toBeNull();
			expect(focused()).toBe('the label own');
		}
	);

	it('MA-501 R2-a1 r1-f203: as the picture is turned back by hand, the keyboard’s place goes from the way back to the ruler', async () => {
		const { main } = await opened(recordOf('30'));
		const { tell } = turned();
		tell('stop', 0);
		await settled();
		main.querySelector(BACK)?.focus();
		expect(focused()).toBe(IDS.back);
		tell('move', 1.8);
		tell('stop', 2);
		await settled();
		expect(main.querySelector(BACK)).toBeNull();
		expect(focused()).toBe(ThroughIDs.ruler);
	});

	it('MA-501 R2-f302: on a phone a figure that turns to another date hands the keyboard’s place to the way back at once', async () => {
		const { main } = await opened(recordOf('30', true));
		const pencil = () => main.querySelector('[id="s-e-value"]') !== null;
		const { asked, tell } = turned();
		flushSync();
		expect([main.querySelector(BACK), pencil()]).toEqual([null, true]);
		given.strip.onPress(FIRST);
		await settled();
		expect([asked, main.querySelector('.ap-nm p')?.textContent]).toEqual([[0], 'Valued · Thu 1 Jan 2026']);
		// the value's pencil goes as it comes: on a small phone they have one place
		expect([focused(), pencil()]).toEqual([IDS.back, false]);
		// it keeps it as the date in front changes
		tell('move', 0.2);
		tell('stop', 0);
		await settled();
		expect(main.querySelector('.ap-nm p')?.textContent).toBe('Valued · Thu 1 Jan 2024');
		expect(focused()).toBe(IDS.back);
	});
});

describe('MA-501 QA2-a3: what a correction of the value came to', () => {
	const line = createRawSnippet(() => ({ render: () => '<div role="status">Saved. Audit</div>' }));
	const WORDS = { saved: 'Saved', waiting: 'Waiting', refused: 'Not sent' } as const;

	it.each(Object.entries(WORDS))(
		'MA-501 QA2-a3: on a phone it is said by the figure itself, above the picture: %s',
		async (valueTold, word) => {
			const { on, main } = await opened(recordOf('3', true), { valueTold: valueTold as Told, after: line });
			expect(on('.ap-tell .ap-nm [data-told]').textContent.trim()).toBe(word);
			// its own line, in the sheet at the foot of the screen, is the one that a screen reader is told
			expect(on('.ap-tell .ap-nm [data-told]').getAttribute('aria-hidden')).toBe('true');
			expect(on('.ap-body [role="status"]').textContent).toBe('Saved. Audit');
			expect(main.querySelector('.ap-tell [role="status"]')).toBeNull();
		}
	);
	it('MA-501 QA2-a3: it is not said of another date, whose way back has its place', async () => {
		const { main, on } = await opened(recordOf('3', true), { valueTold: 'saved' });
		given.strip.onPress(FIRST);
		flushSync();
		expect(main.querySelector('[data-told]')).toBeNull();
		expect(on(BACK)).toBeDefined();
	});
	it('MA-501 QA2-a3: beside the picture the line under the figure is in sight, and is the only one', async () => {
		const { main, on } = await opened(recordOf('3', true), { width: 1200, valueTold: 'saved', after: line });
		expect(main.querySelector('[data-told]')).toBeNull();
		expect(on('.ap-tell [role="status"]').textContent).toBe('Saved. Audit');
	});
});
