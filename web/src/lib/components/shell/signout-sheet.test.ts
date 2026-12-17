import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** The sheet's own rules in loading.css, from its heading to the theme change's. */
const css = readFileSync(fileURLToPath(new URL('../../styles/loading.css', import.meta.url)), 'utf8');
const sheet = css.slice(css.indexOf('/* the sign-out question'), css.indexOf('/* The change between light and dark'));
const source = readFileSync(fileURLToPath(new URL('./SignOutSheet.svelte', import.meta.url)), 'utf8');

/** The declarations of one rule, by its exact selector (the first such rule). */
function rule(selector: string): string {
	const at = sheet.indexOf(`\n${selector} {`);
	expect(at, selector).toBeGreaterThanOrEqual(0);
	return sheet.slice(at, sheet.indexOf('}', at));
}

describe('MA-432 AC2: the sign-out sheet stands clear in dark mode, on raised paper over the scrim (board A, a1)', () => {
	it('dims the page with the scrim token, blurred where the browser can, and the plain dim where it cannot', () => {
		expect(rule('.so-dim')).toContain('background: var(--mp-scrim);');
		const blur = sheet.slice(
			sheet.indexOf('@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))')
		);
		expect(blur).toMatch(
			/-webkit-backdrop-filter: blur\(var\(--mp-scrim-blur\)\);\s*backdrop-filter: blur\(var\(--mp-scrim-blur\)\);/
		);
		expect(rule('.so-dim')).not.toContain('backdrop-filter');
	});

	it('is the menus’ raised paper, with its 1 px edge and long shadow', () => {
		const so = rule('.so');
		expect(so).toContain('background: var(--mp-raised);');
		expect(so).toMatch(/box-shadow:\s*0 0 0 1px var\(--mp-raised-line\),\s*var\(--mp-shadow-raised\);/);
	});

	it('recesses the “This browser forgets” box with its own edge, and draws the hairline that shows on the paper', () => {
		expect(rule('.so-list')).toMatch(/inset 0 0 0 1px var\(--mp-sunk-line\)/);
		expect(rule('.so-allw')).toContain('border-top: 1px solid var(--so-hair);');
		expect(sheet).toMatch(/\.t-dark \.so \{\s*--so-hair: var\(--mp-raised-line\);/);
		expect(sheet).toMatch(/:root:not\(\.t-light\) \.so \{\s*--so-hair: var\(--mp-raised-line\);/);
	});

	it('makes Sign out everywhere instead a full row, 56 px tall, with its icon and a chevron', () => {
		expect(rule('.so-all')).toContain('min-height: 56px;');
		expect(source).toMatch(/class="so-all"[\s\S]*<MonitorSmartphone[\s\S]*<ChevronRight/);
	});

	it('gives Cancel and Back the paper’s button, and the design system’s ring only when the keyboard opened the sheet', () => {
		expect(rule('.so-safe')).toContain('background: var(--mp-raised-hover);');
		expect(rule('.so-safe[data-quiet]:focus-visible')).toContain('outline: none;');
		expect(sheet).not.toMatch(/\.so-safe:focus-visible|box-shadow:[^;]*--mp-focus/);
		expect(source.match(/data-safe\n\s*data-quiet=\{quiet \|\| undefined\}/g)).toHaveLength(2);
	});

	it('uses only the design system’s colours: no hex value and no fixed rgba in the sheet’s rules', () => {
		expect(sheet).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(sheet).not.toMatch(/rgba?\(/);
	});

	it('keeps every test id the sheet had, on both questions', () => {
		for (const id of ['signOutSheet', 'signOutConfirm', 'signOutEverywhere', 'signOutEverywhereConfirm'])
			expect(source).toContain(`data-testid={TestIDs.${id}}`);
	});
});

describe('MA-432 AC3: the sheet opens, and steps back for the curtain, as the board plays it', () => {
	it('opens in 360 ms on --mo-smooth from 600 px, 520 ms on --mo-sheet under it, the dim in 220 ms linear', () => {
		expect(sheet).toMatch(/\.so-dim \{\s*animation: mp-reveal-fade 220ms linear both;/);
		expect(sheet).toMatch(/\.so \{\s*animation: mp-so-rise 520ms var\(--mo-sheet\) both;/);
		expect(sheet).toMatch(/\.so \{\s*animation: mp-so-settle 360ms var\(--mo-smooth\) both;/);
		expect(sheet).toMatch(
			/@keyframes mp-so-settle \{\s*from \{\s*opacity: 0;\s*transform: translate\(-50%, calc\(-50% \+ 12px\)\) scale\(0\.97\);/
		);
	});

	it('on Sign out: the press in 260 ms, the sheet away in 200 ms from 120 ms, the page to 98% in 420 ms', () => {
		expect(sheet).toContain('.so-out.so-pressed {\n\t\tanimation: mp-so-press 260ms var(--mo-snappy) both;');
		expect(sheet).toContain('.so.so-going {\n\t\tanimation: mp-so-leave 200ms var(--mo-smooth) 120ms both;');
		expect(sheet).toContain(
			'html.mp-so-going .mp-root {\n\t\ttransform-origin: 50% 45%;\n\t\tanimation: mp-so-page 420ms var(--mo-smooth) 120ms both;'
		);
		expect(sheet).toMatch(/@keyframes mp-so-page \{\s*to \{\s*transform: scale\(0\.98\);/);
	});

	it('under Reduce Motion: a 150 ms fade in and out, and the page does not settle', () => {
		const still = sheet.slice(sheet.indexOf('@media (prefers-reduced-motion: reduce)'));
		expect(still).toMatch(/transition: opacity 150ms linear;/);
		expect(still).toMatch(/@starting-style \{\s*\.so-dim,\s*\.so \{\s*opacity: 0;/);
		const moving = sheet.slice(
			sheet.indexOf('@media (prefers-reduced-motion: no-preference)'),
			sheet.indexOf('@media (prefers-reduced-motion: reduce)')
		);
		expect(moving).toContain('html.mp-so-going .mp-root');
		expect(still.slice(0, still.indexOf('@keyframes'))).not.toContain('mp-root');
	});

	it('after a sign-in the cards cascade 100 ms into the lift, 45 ms apart, eight at most, 520 ms each', () => {
		expect(css).toMatch(
			/html\.mp-arriving \.mp-reveal > \* \{\s*animation-duration: 520ms;\s*animation-timing-function: var\(--mo-smooth\);\s*animation-delay: calc\(100ms \+ min\(var\(--i, 0\), 7\) \* 45ms\);/
		);
	});
});
