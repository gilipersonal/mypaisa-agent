// MA-466: the line a figure was read from is on the screen when its file opens beside a record's history.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { holdLit } from './lit-line.ts';

/** A picture on a stage that scrolls, as the browser measures them. */
function pane(width: number) {
	const picture = { offsetHeight: width * 2 };
	const stage = Object.assign(new EventTarget(), { clientHeight: 600, scrollTop: 0 });
	let grown: (() => void) | undefined;
	let watching = 0;
	return {
		picture,
		stage,
		watch: (changed: () => void) => {
			grown = changed;
			watching += 1;
			return () => {
				grown = undefined;
				watching -= 1;
			};
		},
		resize(to: number) {
			picture.offsetHeight = to * 2;
			grown?.();
		},
		watching: () => watching
	};
}
const LIT = { top: 0.75, height: 0.05 };

describe('the lit line', () => {
	it('MA-466 AC2: stays on the screen while the pop-up widens round a picture that is already there', () => {
		const p = pane(40);
		holdLit(p.stage, p.picture, LIT, p.watch);
		p.resize(200);
		p.resize(400);
		expect(p.stage.scrollTop).toBe(0.75 * 800 - 200);
	});

	it.each(['wheel', 'touchmove', 'pointerdown', 'keydown'])(
		'MA-466 AC2: a reader who has moved the picture (%s) is never pulled back',
		(moved) => {
			const p = pane(400);
			holdLit(p.stage, p.picture, LIT, p.watch);
			p.stage.dispatchEvent(new Event(moved));
			p.stage.scrollTop = 10;
			p.resize(500);
			expect([p.stage.scrollTop, p.watching()]).toEqual([10, 0]);
		}
	);

	it('MA-466 AC2: another figure, or the file put away, ends the watching', () => {
		const p = pane(400);
		const stop = holdLit(p.stage, p.picture, LIT, p.watch);
		stop();
		p.resize(500);
		expect([p.stage.scrollTop, p.watching()]).toEqual([400, 0]);
	});

	it('MA-466 AC2: the stage holds it, and the browser’s own scroll anchoring does not fight it', () => {
		const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
		expect(read('./ViewerStage.svelte')).toContain('return holdLit(stage, picture, lit);');
		expect(read('../../styles/viewer.css')).toMatch(/\.fo-stage\.fo-img\.fo-fill \{[^}]*overflow-anchor: none;/);
	});
});
