// MA-505, the second QA pass: a debt's own page where a press leads, and where the focus is after it. It is mounted as the
// browser mounts it, on a page just large enough for it; the picture, the sky, the ruler and the sheet stand in.
import { draw, openPage, page, type PageElement } from '#lib/components/records/through/testing.ts';
import { flushSync, mount, tick, unmount, type Component } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Through } from '../../through/types.ts';
import type { HoldPart } from '../hold/subject.ts';
import { SAMPLES } from '../samples/samples.ts';
import DebtCase from './DebtCase.svelte';
import { carLoan } from './made-up.ts';
import { openDebt } from './open.ts';
import type { DrawnSheet } from './picture.ts';

interface Given {
	onready: (made: Through<HoldPart> | null) => void;
}
const given = vi.hoisted((): { scene?: Given } => ({}));
const nothing = vi.hoisted(() => ({ default: () => undefined }));
vi.mock('$app/navigation', () => ({ goto: () => Promise.resolve() }));
vi.mock('#lib/components/sheets/Over.svelte', () => nothing);
vi.mock('#lib/components/records/History.svelte', () => nothing);
vi.mock('#lib/components/sheets/Stand.svelte', () => ({
	default: (at: Node, props: Record<string, unknown> & { onheight: (px: number) => void }) => {
		props.onheight(176);
		for (const name of ['head', 'body', 'children']) {
			const here = document.createComment('');
			(at as ChildNode).before(here);
			(props[name] as ((at: Node) => void) | undefined)?.(here);
		}
	}
}));
vi.mock('../isle/Isle.svelte', () => nothing);
vi.mock('../../through/Ruler.svelte', () => nothing);
vi.mock('../../through/Sky.svelte', () => ({
	default: (at: Node, props: { children?: (at: Node) => void }) => {
		const here = document.createComment('');
		(at as ChildNode).before(here);
		props.children?.(here);
	}
}));
vi.mock('../../through/Scene.svelte', () => ({
	default: (_: Node, props: Given) => {
		given.scene = props;
	}
}));

let close: (() => void) | undefined;
afterEach(() => {
	close?.();
	close = undefined;
	page.height = 844;
});
const settled = async () => {
	for (let i = 0; i < 3; i++) {
		flushSync();
		await tick();
		draw();
	}
};
async function opened(sheet: DrawnSheet, [width, height]: readonly [number, number]) {
	page.height = height;
	const main = openPage(width);
	const { picture } = await openDebt('repays');
	const shown = mount(DebtCase as unknown as Component<object>, {
		target: main as unknown as HTMLElement,
		props: { sheet, picture }
	});
	close = () => void unmount(shown);
	await settled();
	// a picture that is where it is sent at once
	const heard = new Map<string, (to: number) => void>();
	const engine = {
		here: 0,
		to: 0,
		on: (what: string, tell: (to: number) => void) => {
			heard.set(what, tell);
			return () => undefined;
		},
		go: (to: number) => {
			engine.here = engine.to = to;
			heard.get('stop')?.(to);
			return Promise.resolve();
		}
	};
	given.scene?.onready(engine as unknown as Through<HoldPart>);
	await settled();
	const find = (what: string) => main.querySelector(what);
	const on = (what: string): PageElement => {
		const found = find(what);
		if (!found) throw new Error(`the page has no ${what}`);
		return found;
	};
	/** As Safari has it: a button that is tapped gets no focus, which goes to what holds it all. */
	const tap = async (what: string) => {
		const button = on(what);
		main.focus();
		// on its way down the page first, as a browser has it
		page.fire('click', { target: button });
		button.fire('click');
		await settled();
	};
	return { main, find, on, tap };
}
/** What has the focus, by its class, or by its name where it has none. */
const focused = () => {
	const on = page.activeElement;
	return on?.className === '' ? on.localName : on?.className;
};
const LAPTOP = [1200, 900] as const;
const MAIN = '.dh-rest .dh-acts .dl-btn';

describe('MA-505: a press on a debt’s own page', () => {
	it('MA-505 QA2-d4: left by a tap in Safari, the focus is on what was tapped to go near, never on the whole page', async () => {
		const { on, tap } = await opened(SAMPLES.mortgage, LAPTOP);
		await tap(MAIN);
		expect(on('.dh-stage').className).toContain('is-near');
		expect(focused()).toBe('dh-home');
		await tap('.dh-home');
		expect(on('.dh-stage').className).not.toContain('is-near');
		expect(focused()).toBe(on(MAIN).className);
	});

	it('MA-505 QA2-d5: the button that turned to the last month turns back to today from there', async () => {
		const { on, tap } = await opened(carLoan(false), LAPTOP);
		expect(on(MAIN).textContent).toBe('Turn to Apr 2027');
		const name = on('.dh-when').textContent;
		await tap(MAIN);
		expect(on('.dh-when').textContent).toContain('Nothing left · Apr 2027');
		expect(on(MAIN).textContent).toBe('Back to today');
		await tap(MAIN);
		expect(on('.dh-when').textContent).toBe(name);
		expect(on(MAIN).textContent).toBe('Turn to Apr 2027');
	});

	it('MA-505 QA2-d3: near to a payment on a small phone, its words leave the ruler and its arrows clear', async () => {
		const near = async (height: number) => {
			const { find, on, tap } = await opened(SAMPLES.mortgage, [320, height]);
			await tap('.dh-acts .dl-btn');
			const stage = on('.dh-stage');
			expect(stage.className).toContain('is-near');
			const said = { short: stage.className.includes('short'), over: find('.dh-words .dh-acts') !== null };
			const below = on('.dl-bd').querySelectorAll('.dh-acts').length;
			const fig = parseFloat(stage.style.getPropertyValue('--fig'));
			close?.();
			close = undefined;
			return { ...said, below, fig };
		};
		expect(await near(844)).toMatchObject({ short: false, over: true, below: 1 });
		const small = await near(568);
		expect(small, 'what may be done with it is in the sheet').toMatchObject({ short: true, over: false, below: 2 });
		expect(small.fig).toBeLessThanOrEqual(34);
	});
});
