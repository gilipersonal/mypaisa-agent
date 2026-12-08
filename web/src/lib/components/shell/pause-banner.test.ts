/** MA-35 AC5: the banner under a page's head, as the page draws it: its words, its Resume, and the status region that
 * stays when the banner leaves, so a screen reader hears the resume. */
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TestIDs } from '#lib/test-ids.ts';
import PauseCase from './PauseCase.svelte';
import { PauseState } from './pause.svelte.ts';

const frame = { paused: true, by: 'a', by_name: 'A', at: '2026-12-02T21:10:00Z', prices: 'Tue 1 Dec close' };
/** Removes every match, again and again until none is left. */
function stripAll(s: string, pattern: RegExp): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, '');
	}
	return out;
}
const draw = (pause: PauseState) => stripAll(render(PauseCase, { props: { pause } }).body, /<!--[^>]*-->/g);
const status = (html: string) => /<p class="sr-only" role="status">([^<]*)<\/p>/.exec(html)?.[1];

describe('MA-35 AC5: the pause’s banner on a page', () => {
	it('MA-35 AC5: paused: the banner, an admin’s Resume, and the status region saying it', () => {
		const pause = new PauseState(true, () => undefined);
		pause.apply(frame);
		const html = draw(pause);
		expect(html).toContain(`data-testid="${TestIDs.pauseBanner}"`);
		expect(html).toContain(`data-testid="${TestIDs.pauseBannerResume}"`);
		expect(status(html)).toMatch(/^MyPaisa is paused for the household\. A paused it at 21:10 /);
		// one status region only: the banner itself is not a second one
		expect(html.match(/role="status"/g)).toHaveLength(1);
	});

	it('MA-35 AC5: resumed: the banner leaves, the status region stays and says the runs are back on', () => {
		const pause = new PauseState(true, () => undefined);
		pause.apply(frame);
		pause.apply({ paused: false });
		const html = draw(pause);
		expect(html).not.toContain(`data-testid="${TestIDs.pauseBanner}"`);
		expect(status(html)).toBe('Resumed · Scheduled runs are back on');
	});

	it('MA-35 AC5: a member who is not an admin reads it with no Resume', () => {
		const pause = new PauseState(false, () => undefined);
		pause.apply(frame);
		expect(draw(pause)).not.toContain(`data-testid="${TestIDs.pauseBannerResume}"`);
	});

	it('MA-35 AC5: under 600 px the banner’s Resume is tinted, as the phone’s banner draws it (R2-f57: the rendered button’s computed rule)', () => {
		const pause = new PauseState(true, () => undefined);
		pause.apply(frame);
		const html = draw(pause);
		const button = new RegExp(`<button[^>]*class="([^"]*)"[^>]*data-testid="${TestIDs.pauseBannerResume}"`).exec(html);
		const banner = new RegExp(`<div class="([^"]*)" data-testid="${TestIDs.pauseBanner}"`).exec(html);
		expect(button?.[1]).toBeDefined();
		expect(banner?.[1]).toBeDefined();
		// the button as the page has it: in the banner, in the shell's root (AppShell: div.mp.mp-app.mp-root)
		const chain = [['mp', 'mp-app', 'mp-root'], (banner?.[1] ?? '').split(/\s+/), (button?.[1] ?? '').split(/\s+/)];
		const css = ['../../styles/tokens.css', '../../styles/basics.css'].map((f) =>
			readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8')
		);
		const phone = computed(css, chain, 390);
		expect(phone.get('background')).toBe('var(--mp-surface-2)');
		expect(phone.get('color')).toBe('var(--mp-ink)');
		// wider, it is the filled primary
		const wide = computed(css, chain, 1440);
		expect(wide.get('background')).toBe('var(--mp-accent)');
		expect(wide.get('color')).toBe('var(--mp-on-accent)');
		// the cascade is computed, not grepped: a weaker rule after it loses, and an equal one after it wins, so an
		// override of the phone's Resume would fail this check
		const weaker = computed([...css, '.mp-btn-primary { background: red; }'], chain, 390);
		expect(weaker.get('background')).toBe('var(--mp-surface-2)');
		const equal = computed(
			[...css, '@container app (max-width: 599px) { .pgb .mp-btn { background: red; } }'],
			chain,
			390
		);
		expect(equal.get('background')).toBe('red');
	});
});

/* ---------- a small cascade: which declaration wins for an element, at a container width ---------- */

interface Rule {
	selector: string;
	decls: Map<string, string>;
	at: string[];
}

function parse(text: string, at: string[], out: Rule[]): void {
	let i = 0;
	while (i < text.length) {
		const open = text.indexOf('{', i);
		if (open === -1) return;
		let head = text.slice(i, open);
		head = head.slice(head.lastIndexOf(';') + 1).trim();
		let depth = 1;
		let j = open + 1;
		while (depth > 0 && j < text.length) {
			if (text[j] === '{') depth += 1;
			else if (text[j] === '}') depth -= 1;
			j += 1;
		}
		const inner = text.slice(open + 1, j - 1);
		if (head.startsWith('@')) {
			if (!head.startsWith('@keyframes')) parse(inner, [...at, head], out);
		} else {
			const decls = new Map<string, string>();
			for (const d of inner.split(';')) {
				const k = d.indexOf(':');
				if (k > 0) decls.set(d.slice(0, k).trim(), d.slice(k + 1).trim());
			}
			for (const selector of head.split(',')) out.push({ selector: selector.trim(), decls, at });
		}
		i = j;
	}
}

/** Whether an at-rule holds: container widths at `width`, a light screen with motion allowed, no @supports. */
function holds(at: string, width: number): boolean {
	if (at.startsWith('@container')) {
		return [...at.matchAll(/\((min|max)-width:\s*([\d.]+)px\)/g)].every(([, kind, n]) =>
			kind === 'min' ? width >= Number(n) : width <= Number(n)
		);
	}
	if (at.startsWith('@media')) return /prefers-reduced-motion:\s*no-preference/.test(at);
	return false;
}

/** A compound of classes and a tag, or undefined for one this cascade does not read (pseudo, attribute, combinator). */
function compound(part: string): { tag?: string; classes: string[] } | undefined {
	if (!/^[a-z]*(?:\.[\w-]+)*$/i.test(part)) return undefined;
	const [tag = '', ...classes] = part.split('.');
	return { ...(tag ? { tag } : {}), classes };
}

/** Descendant selectors of compounds, matched against the element (last) and its ancestors. */
function matches(selector: string, chain: string[][], tag = 'button'): number | undefined {
	const parts = selector.split(/\s+/).map(compound);
	if (parts.some((p) => p === undefined)) return undefined;
	const fits = (p: { tag?: string; classes: string[] }, classes: string[], t?: string) =>
		(p.tag === undefined || p.tag === t) && p.classes.every((c) => classes.includes(c));
	const last = parts.at(-1);
	const self = chain.at(-1) ?? [];
	if (!last || !fits(last, self, tag)) return undefined;
	let k = chain.length - 2;
	for (const p of parts.slice(0, -1).reverse()) {
		while (k >= 0 && p && !fits(p, chain[k] ?? [])) k -= 1;
		if (k < 0) return undefined;
		k -= 1;
	}
	return parts.reduce((n, p) => n + (p?.classes.length ?? 0) * 100 + (p?.tag ? 1 : 0), 0);
}

function computed(files: string[], chain: string[][], width: number): Map<string, string> {
	const rules: Rule[] = [];
	for (const f of files) parse(f.replace(/\/\*[\s\S]*?\*\//g, ''), [], rules);
	const won = new Map<string, { value: string; weight: number }>();
	rules.forEach((r) => {
		if (!r.at.every((a) => holds(a, width))) return;
		const weight = matches(r.selector, chain);
		if (weight === undefined) return;
		for (const [k, v] of r.decls) {
			const was = won.get(k);
			if (!was || weight >= was.weight) won.set(k, { value: v, weight });
		}
	});
	return new Map([...won].map(([k, v]) => [k, v.value]));
}
