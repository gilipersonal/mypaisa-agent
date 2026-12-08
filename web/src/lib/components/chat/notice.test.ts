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

	it('MA-35 AC5: the resumed card draws history, bell and the clipboard-check on its audit line, as the board does (R2-f55)', () => {
		const html = render(NoticeCard, {
			props: {
				card: {
					type: 'notice',
					version: 1,
					id: 'r',
					fallback: 'r',
					body: {
						over: 'Resumed · at once',
						icon: 'play',
						title: 'Scheduled runs are back on',
						lines: [
							{ icon: 'history', text: 'Missed while paused: nothing.' },
							{ icon: 'bell', text: 'Check-ins and alerts are on again.' }
						],
						audit: 'Audit · Resumed · A · Wed 2 Dec 21:40'
					}
				},
				onTap: () => undefined
			}
		}).body;
		const lines = [...html.matchAll(/<div class="lk">(.*?)<\/div>/gs)].map((m) => m[1] ?? '');
		expect(lines[0]).toContain('lucide-rotate-ccw-clock');
		expect(lines[1]).toMatch(/lucide-bell(?!-)/);
		const audit = /<span class="bn-audit">(.*?)<\/span>/s.exec(html)?.[1] ?? '';
		expect(audit).toContain('lucide-clipboard-check');
		expect(audit).not.toContain('lucide-circle-check');
	});
});
