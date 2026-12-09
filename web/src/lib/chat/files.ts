/** A file chosen in the composer, described as the boards draw it ("PDF · 486 KB", "Screenshot · 1170 × 2532 ·
 * 391 KB"). The pages a statement has are read by the agent once the file is kept (MA-148, MA-352), not counted here.
 * MA-37: the file itself is kept beside its description until Send, from the + button, a drop or a paste; one file at a
 * time, a PDF or an image. */
import type { FileRef, SecretAsk } from './timeline.ts';

/** The types the reader takes: a PDF, or an image its image block reads (R1-f60: no SVG, HEIC, TIFF, AVIF or BMP). */
const TYPES: readonly string[] = ['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp'];

/** What the file picker offers, and what a drop or a paste takes. */
export const ACCEPTS = TYPES.join(',');

/** A file waiting in the composer: its description, and the file the upload sends. */
export interface Attachment extends FileRef {
	file?: File;
}

export function sizeOf(bytes: number): string {
	if (bytes < 1024) return `${String(bytes)} bytes`;
	if (bytes < 1024 * 1024) return `${String(Math.round(bytes / 1024))} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** The kind the boards name: a PDF, a screenshot (a PNG), a photo (a JPEG), another image, else its extension. */
export function kindOf(file: Pick<File, 'name' | 'type'>): string {
	if (file.type === 'application/pdf') return 'PDF';
	if (file.type === 'image/png') return 'Screenshot';
	if (file.type === 'image/jpeg') return 'Photo';
	if (file.type.startsWith('image/')) return 'Image';
	const ext = /\.([a-z0-9]{1,5})$/i.exec(file.name)?.[1];
	return ext ? ext.toUpperCase() : 'File';
}

export function describeFile(file: Pick<File, 'name' | 'type' | 'size'>): FileRef {
	return { name: file.name, meta: `${kindOf(file)} · ${sizeOf(file.size)}` };
}

/** A PDF or an image the reader takes: the only files the chat takes. A `.pdf` with no type is a PDF: a browser on a
 * system with no PDF reader installed (Windows, often) gives a PDF no type at all. */
export function accepted(file: Pick<File, 'name' | 'type'>): boolean {
	return TYPES.includes(file.type) || (file.type === '' && /\.pdf$/i.test(file.name));
}

/** The one file a pick, a drop or a paste gives: the first it holds that the chat takes. */
export function firstFile(files: ArrayLike<File> | null | undefined): File | undefined {
	return Array.from(files ?? []).find(accepted);
}

/** Whether a drag carries files (not text or a link dragged from the page). */
export function carriesFiles(types: readonly string[] | undefined): boolean {
	return types?.includes('Files') === true;
}

/** A copied screenshot has no name of its own ("image.png"): it is "Pasted image.png", as the boards draw it. */
export function pastedName(file: Pick<File, 'name' | 'type'>): string {
	if (file.name && !/^image\.\w+$/i.test(file.name)) return file.name;
	const ext = /^image\/(\w+)$/.exec(file.type)?.[1] ?? 'png';
	return `Pasted image.${ext === 'jpeg' ? 'jpg' : ext}`;
}

/** The file as the composer holds it: described, with the file itself for the upload. */
export function attach(file: File, name = file.name): Attachment {
	return { ...describeFile({ name, type: file.type, size: file.size }), file };
}

/** The file's own shape put in its description once it is measured: "Screenshot · 1170 × 2532 · 391 KB". */
export function withShape(ref: Attachment, shape: string | undefined): Attachment {
	if (!shape) return ref;
	const [kind = '', ...rest] = ref.meta.split(' · ');
	return { ...ref, meta: [kind, shape, ...rest].join(' · ') };
}

/** An image's width and height, "1170 × 2532", where the browser can measure it; nothing for a PDF or when it cannot. */
export async function measured(
	file: Pick<File, 'type'> & Blob,
	bitmap:
		((b: Blob) => Promise<{ width: number; height: number; close(): void }>) | undefined = globalThis.createImageBitmap
): Promise<string | undefined> {
	if (!file.type.startsWith('image/') || typeof bitmap !== 'function') return undefined;
	try {
		const b = await bitmap(file);
		const shape = `${String(b.width)} × ${String(b.height)}`;
		b.close();
		return shape;
	} catch {
		return undefined;
	}
}

/** Whether a file is drawn as a picture or a page: its description, else its name. */
export function isPicture(ref: FileRef): boolean {
	return /^(Screenshot|Photo|Image)\b/.test(ref.meta) || /\.(png|jpe?g|gif|webp)$/i.test(ref.name);
}

/** MA-37: whether Show reveals the password typed for this ask. Show is for the ask it was tapped on, by its turn,
 * never for the file: the same PDF asked again starts as dots (R1-f50). */
export function revealed(ask: SecretAsk | undefined, shownFor: string | undefined): boolean {
	return ask !== undefined && shownFor === ask.turn;
}

/** Show tapped on this ask: its password shown, or hidden again. */
export function showTapped(ask: SecretAsk | undefined, shownFor: string | undefined): string | undefined {
	return revealed(ask, shownFor) ? undefined : ask?.turn;
}
