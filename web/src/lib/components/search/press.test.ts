// MA-502: a press in the panel under the field, as Safari needs it.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { keepsField, onceThere } from './press.ts';

function pressed(localName: string): boolean {
	const preventDefault = vi.fn();
	keepsField({ target: { localName } as unknown as EventTarget, preventDefault });
	return preventDefault.mock.calls.length === 0;
}

describe('MA-502: a press in the panel', () => {
	it('MA-502 QA-s2: takes the keyboard from the field on no button, chip or card, and leaves the field its own', () => {
		for (const thing of ['button', 'span', 'svg', 'div', 'a', 'p']) expect(pressed(thing), thing).toBe(false);
		expect(pressed('input')).toBe(true);
		// it is heard on the whole search, so that no button of it is left out
		const drawn = readFileSync(new URL('./Finder.svelte', import.meta.url), 'utf8');
		expect(drawn).toContain('onmousedown={held}');
		expect(drawn).toContain('if (open && !phone) keepsField(e);');
	});
});

describe('MA-502: the button the keyboard goes back to', () => {
	/** A button that is drawn from the `from`th frame on, in something that is hidden until the `shown`th. */
	function wait(from: number, shown = 0) {
		let frame = 0;
		const steps: (() => void)[] = [];
		const act = vi.fn();
		const button = {
			getClientRects: () => (frame >= shown ? [{}] : []),
			closest: () => (frame >= shown ? null : {})
		} as unknown as HTMLElement;
		onceThere(
			() => (frame >= from ? button : undefined),
			() => {
				act(frame);
			},
			(step) => steps.push(step)
		);
		for (let step = steps.shift(); step; step = steps.shift()) {
			frame++;
			step();
		}
		return { times: act.mock.calls.flat(), frame };
	}

	it('MA-502 QA2-s6: a phone’s sheet comes back some frames after its page, and is waited for', () => {
		expect(wait(0).times).toEqual([1]);
		expect(wait(5, 9).times).toEqual([9]);
	});

	it('MA-502 QA2-s6: one that never comes is not waited for for ever', () => {
		expect(wait(9999)).toEqual({ times: [], frame: 60 });
	});

	it('MA-502 QA2-s6: the field’s button has the keyboard on the way back, where nothing else took it', () => {
		const drawn = readFileSync(new URL('./Finder.svelte', import.meta.url), 'utf8').replace(/\s+/g, ' ');
		expect(drawn).toContain('if (!finder.cameBack(nav.to?.params?.id) || !phone) return;');
		expect(drawn).toContain('onceThere( () => opener,');
		expect(drawn).toContain('if (document.activeElement === document.body) button.focus({ preventScroll: true });');
	});
});
