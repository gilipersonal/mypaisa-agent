import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import NotTheirs from './NotTheirs.svelte';

describe('MA-505: a debt’s page open for a member who owes nothing', () => {
	it('MA-505 QA-d9: says in words that the debt is not theirs, and is a way to Debts', () => {
		const html = render(NotTheirs, { props: { title: 'Mortgage', who: 'Mani' } }).body;
		expect(html).toContain('Mortgage is not Mani’s');
		expect(html).toContain('Mani has no debt on record.');
		expect(html).toMatch(/<a[^>]*href="[^"]*\/debts"[^>]*>Go to Debts<\/a>/);
		// before either is read
		expect(render(NotTheirs).body).toContain('This debt is not this member’s');
		const own = render(NotTheirs, { props: { title: 'Mortgage', who: 'Me' } }).body;
		expect(own).toContain('Mortgage is not yours');
		expect(own).toContain('You have no debt on record.');
	});
});
