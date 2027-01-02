import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const here = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const ds = (p: string) => here(`../../../../docs/design/ds-v1/${p}`);
const FONTS = /^@import url\("\.\.\/ds-v1\/fonts\.css"\);\n/m;

describe('the web app uses DS v1 as drawn', () => {
	it('tokens.css is DS v1 tokens.css, but for the boards’ font import (the app loads fonts.css itself)', () => {
		expect(ds('tokens.css')).toMatch(FONTS);
		expect(here('./tokens.css')).toBe(ds('tokens.css').replace(FONTS, ''));
	});

	it('motion.css is DS v1 motion.css', () => {
		expect(here('./motion.css')).toBe(ds('motion.css'));
	});
});

describe('every blur survives the build', () => {
	// The build's minifier keeps only the last of the two when the plain line comes first, so Chrome lost the tab bar's blur
	// and the page showed through its labels (QA, MA-501): the -webkit- line stands first, the plain one last.
	const sheets = readdirSync(fileURLToPath(new URL('.', import.meta.url))).filter((f) => f.endsWith('.css'));

	it.each(sheets)('MA-501 QA-h6: %s writes -webkit-backdrop-filter before backdrop-filter', (sheet) => {
		const rules =
			here(`./${sheet}`)
				.replace(/\/\*[\s\S]*?\*\//g, '')
				.match(/\{[^{}]*\}/g) ?? [];
		for (const rule of rules.filter((r) => r.includes('backdrop-filter:'))) {
			const webkit = rule.lastIndexOf('-webkit-backdrop-filter:');
			const plain = rule.search(/(?<!-webkit-)backdrop-filter:/);
			expect(plain, rule).toBeGreaterThan(-1);
			if (webkit > -1) expect(plain, rule).toBeGreaterThan(webkit);
		}
	});
});
