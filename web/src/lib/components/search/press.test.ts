// MA-502: a press in the panel under the field, as Safari needs it.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { keepsField } from './press.ts';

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
