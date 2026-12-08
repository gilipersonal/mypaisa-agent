/** MA-35 AC5 (b1): the notice's buttons as the board draws them: Tell tinted, "Quiet hours for me" a plain text
 * button, and Try again with its rotate glyph. */
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { NoticeCard as Card } from '#lib/cards/basics.ts';
import NoticeCard from './NoticeCard.svelte';

const card = (actions: NonNullable<Card['body']['actions']>): Card => ({
	type: 'notice',
	version: 1,
	id: 'n',
	fallback: 'n',
	body: { over: 'Not paused', icon: 'lock', title: 'Pausing is for an admin', actions }
});
const buttons = (html: string) => [...html.matchAll(/<button[^>]*class="([^"]*)"[^>]*>(.*?)<\/button>/gs)];

describe('MA-35 AC5: the notice’s buttons', () => {
	it('MA-35 AC5: Tell is tinted; Quiet hours for me is a plain text button', () => {
		const html = render(NoticeCard, {
			props: {
				card: card([
					{ id: 'tell', label: 'Tell A', icon: 'message' },
					{ id: 'quiet', label: 'Quiet hours for me', plain: true }
				]),
				onTap: () => undefined
			}
		}).body;
		const [tell, quiet] = buttons(html);
		expect(tell?.[1]).toBe('mp-btn mp-btn-tinted mp-btn-small');
		expect(quiet?.[1]).toBe('mp-btn mp-btn-plain');
		expect(quiet?.[2]).not.toContain('<svg');
	});

	it('MA-35 AC5: Try again draws the rotate glyph', () => {
		const html = render(NoticeCard, {
			props: { card: card([{ id: 'again', label: 'Try again', icon: 'rotate' }]), onTap: () => undefined }
		}).body;
		expect(buttons(html)[0]?.[2]).toContain('lucide-rotate-ccw');
	});
});
