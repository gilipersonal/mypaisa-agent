/** What the viewer says beside a kept file (MA-148, board Web v4 · A file opened, A), in the board's words: its type,
 * its size, the day and time it was kept on the household's clock (Europe/London, whatever the browser's zone), the
 * time it was opened, and a refusal split into the board's title and sentence. */
import { londonWall } from '#lib/stub/clock.ts';
import { dayLabel } from '#lib/stub/dates.ts';

/** "JPEG photo", "PDF, 2 pages": the Type line. */
export function typeLabel(mime: string, pages?: number): string {
	if (mime === 'application/pdf') {
		if (pages === undefined) return 'PDF';
		return `PDF, ${String(pages)} ${pages === 1 ? 'page' : 'pages'}`;
	}
	const names: Record<string, string> = {
		'image/jpeg': 'JPEG photo',
		'image/png': 'PNG image',
		'image/webp': 'WebP image',
		'image/heic': 'HEIC photo'
	};
	return names[mime] ?? 'File';
}

/** "1.2 MB", "184 KB", "820 bytes": the Size line, in thousands, as the system's own file views show it. */
export function sizeLabel(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes < 0) return '';
	if (bytes < 1000) return `${String(Math.round(bytes))} ${Math.round(bytes) === 1 ? 'byte' : 'bytes'}`;
	if (bytes < 1_000_000) return `${String(Math.round(bytes / 1000))} KB`;
	if (bytes < 1_000_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
	return `${(bytes / 1_000_000_000).toFixed(1)} GB`;
}

/** "Sun 20 Dec 2026, 18:42" on the household's clock (Europe/London), whatever the browser's zone; or the day alone. */
export function keptLabel(iso: string, withTime = true): string {
	const ms = Date.parse(iso);
	if (Number.isNaN(ms)) return '';
	const wall = londonWall(new Date(ms));
	const day = dayLabel(wall.date, true);
	return withTime ? `${day}, ${wall.time}` : day;
}

/** "10:14" on the household's clock. */
export function clockLabel(at: Date): string {
	return londonWall(at).time;
}

/** The refusal's words split as the board draws them: "This file could not be opened", then the rest as a sentence. */
export function refusalParts(line: string): { title: string; text: string } {
	const head = 'This file could not be opened';
	if (!line.startsWith(head)) return { title: head, text: line };
	const rest = line.slice(head.length).replace(/^[:.]\s*/, '');
	const text = rest === '' ? 'Nothing has changed; try again.' : rest.charAt(0).toUpperCase() + rest.slice(1);
	return { title: head, text };
}
