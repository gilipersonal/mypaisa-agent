import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** The chat sheet's rules in shell.css, from its heading (MA-357) to the reduced-motion block after them. */
const css = readFileSync(fileURLToPath(new URL('../../styles/shell.css', import.meta.url)), 'utf8');
const from = css.indexOf('/* From 600 px: the chat as a sheet over the page');
const sheet = css.slice(from, css.indexOf('@media (prefers-reduced-motion: reduce)', from));

/** The declarations of the first rule with this exact selector, at any indent. */
function rule(selector: string, text = sheet): string {
	const found = new RegExp(`\\n\\t*${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{`).exec(text);
	expect(found, selector).not.toBeNull();
	const at = found?.index ?? 0;
	return text.slice(at, text.indexOf('}', at));
}

describe('MA-434 AC1: the chat sheet dims and blurs the page, as the sign-out sheet does (MA-432)', () => {
	const roomy = sheet.slice(sheet.indexOf('@container app (min-width: 600px)'));

	it('dims the page with the scrim token from 600 px, never the old 42% wash', () => {
		expect(rule('.scrim', roomy)).toContain('background: var(--mp-scrim);');
		expect(sheet).not.toMatch(/rgba\(5, 8, 14/);
	});

	it('blurs the page with the scrim blur where the browser can, and leaves the plain dim where it cannot', () => {
		const supports = '@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))';
		expect(roomy).toContain(supports);
		const blur = rule('.scrim', roomy.slice(roomy.indexOf(supports)));
		expect(blur).toMatch(
			/-webkit-backdrop-filter: blur\(var\(--mp-scrim-blur\)\);\s*backdrop-filter: blur\(var\(--mp-scrim-blur\)\);/
		);
		expect(rule('.scrim', roomy)).not.toContain('backdrop-filter');
	});
});

describe('MA-434 AC2: everything else stays as MA-357 drew it', () => {
	it('keeps the dim hidden under 600 px, fading in with the sheet and following a pull', () => {
		expect(rule('.scrim')).toContain('display: none;');
		expect(rule('.scrim.open')).toContain('opacity: var(--dim, 1);');
		expect(rule('.scrim.pulling')).toContain('transition: none;');
	});

	it('leaves the sidebar clear from 1024 px', () => {
		const wide = css.slice(css.indexOf('@container app (min-width: 1024px)', from));
		expect(rule('.scrim', wide)).toContain('left: 248px;');
	});
});
