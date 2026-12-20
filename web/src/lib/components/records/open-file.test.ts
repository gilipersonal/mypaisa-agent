import { describe, expect, it } from 'vitest';
import { ApiError } from '#lib/api/client.ts';
import type { OpenLink } from '#lib/api/documents.ts';
import { BLOCKED, fileKey, openFile, opensFile, type FileTab, type OpenParts } from './open-file.ts';

const LINK: OpenLink = {
	url: 'https://files.test/h/m/2026/12/doc1?X-Amz-Signature=s',
	expiresAt: '2026-12-21T10:05:00Z',
	name: 'deposit-slip.jpg',
	mime: 'image/jpeg'
};

/** A browser whose tabs and api calls are recorded in the order they happen. */
function browser(answer: () => Promise<OpenLink>, blocked = false) {
	const log: string[] = [];
	const tabs: (FileTab & { closed: boolean })[] = [];
	const parts: OpenParts = {
		openTab: (url, target) => {
			log.push(`tab ${url} ${target}`);
			if (blocked) return null;
			const tab = {
				opener: 'the app' as unknown,
				location: { href: url },
				closed: false,
				close() {
					log.push('close');
					this.closed = true;
				}
			};
			tabs.push(tab);
			return tab;
		},
		ask: (id) => {
			log.push(`ask ${id}`);
			return answer();
		}
	};
	return { parts, log, tabs };
}

describe('MA-148 AC3: Open on a file the api lists', () => {
	it('MA-148 AC3: opens a blank tab before anything is awaited, asks the api, then sends the tab to the link', async () => {
		const b = browser(() => Promise.resolve(LINK));
		const pending = openFile('doc1', b.parts);
		// Synchronously, inside the click: the tab is open and the api asked, nothing awaited yet.
		expect(b.log).toEqual(['tab about:blank _blank', 'ask doc1']);
		await expect(pending).resolves.toBeUndefined();
		expect(b.tabs).toHaveLength(1);
		expect(b.tabs[0]?.location.href).toBe(LINK.url);
		expect(b.tabs[0]?.opener).toBeNull();
		expect(b.tabs[0]?.closed).toBe(false);
	});

	it('MA-148 AC3: follows the laptop file store’s http link too', async () => {
		const b = browser(() => Promise.resolve({ ...LINK, url: 'http://127.0.0.1:7070/b/k?sig=1' }));
		await expect(openFile('doc1', b.parts)).resolves.toBeUndefined();
		expect(b.tabs[0]?.location.href).toBe('http://127.0.0.1:7070/b/k?sig=1');
	});

	it('MA-148 AC3: on each refusal the tab closes and the row says in plain words that the file could not be opened', async () => {
		for (const [refusal, words] of [
			[new ApiError(404, 'no_such_file', 'x'), 'there is no file here that you can open'],
			[new ApiError(403, 'not_for_viewers', 'x'), 'files are not open to a viewer'],
			[new ApiError(503, 'files_unavailable', 'x'), 'files are not set up here yet'],
			[new TypeError('Failed to fetch'), 'Nothing has changed; try again.']
		] as const) {
			const b = browser(() => Promise.reject(refusal));
			const line = await openFile('doc1', b.parts);
			expect(line).toMatch(/^This file could not be opened/);
			expect(line).toContain(words);
			expect(b.log).toEqual(['tab about:blank _blank', 'ask doc1', 'close']);
			expect(b.tabs[0]?.location.href).toBe('about:blank');
		}
	});

	it('MA-148 AC3: an answer whose link is not a web link closes the tab and is never followed', async () => {
		for (const url of ['javascript:alert(1)', 'data:text/html,x', 'not a url']) {
			const b = browser(() => Promise.resolve({ ...LINK, url }));
			await expect(openFile('doc1', b.parts)).resolves.toBe(
				'This file could not be opened. Nothing has changed; try again.'
			);
			expect(b.tabs[0]?.location.href).toBe('about:blank');
			expect(b.tabs[0]?.closed).toBe(true);
		}
	});

	it('MA-148 AC3: when the browser stops the tab, the api is not asked, so no opening is logged, and the row says why', async () => {
		const b = browser(() => Promise.resolve(LINK), true);
		await expect(openFile('doc1', b.parts)).resolves.toBe(BLOCKED);
		expect(b.log).toEqual(['tab about:blank _blank']);
	});
});

describe('MA-148 AC3: a file row with no id is as it was', () => {
	it('MA-148 AC3: a row with an id opens the file and is keyed by its id; one with none opens the chat, keyed by its name', () => {
		const kept = { id: 'doc1', name: 'deposit-slip.jpg', note: 'Photo · the deposit slip' };
		const listed = { name: 'HDFC statement', note: 'PDF · Sun 20 Dec 2026 · 1.2 MB' };
		expect(opensFile(kept)).toBe(true);
		expect(fileKey(kept)).toBe('doc1');
		expect(opensFile(listed)).toBe(false);
		expect(fileKey(listed)).toBe('HDFC statement');
		expect(opensFile({ ...listed, id: '' })).toBe(false);
		expect(opensFile({ ...listed, id: null })).toBe(false);
		expect(fileKey({ ...listed, id: null })).toBe('HDFC statement');
	});
});
