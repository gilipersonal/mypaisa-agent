import { describe, expect, it, vi } from 'vitest';
import {
	ACCEPTS,
	accepted,
	attach,
	carriesFiles,
	describeFile,
	firstFile,
	isPicture,
	kindOf,
	measured,
	pastedName,
	sizeOf,
	withShape
} from './files.ts';

describe('a file in the composer', () => {
	it('reads as the boards draw it', () => {
		expect(describeFile({ name: 'barclaycard-2026-11-01.pdf', type: 'application/pdf', size: 486 * 1024 })).toEqual({
			name: 'barclaycard-2026-11-01.pdf',
			meta: 'PDF · 486 KB'
		});
	});

	it('names its kind from its type, else its extension', () => {
		expect(kindOf({ name: 'x.png', type: 'image/png' })).toBe('Screenshot');
		expect(kindOf({ name: 'x.jpg', type: 'image/jpeg' })).toBe('Photo');
		expect(kindOf({ name: 'x.gif', type: 'image/gif' })).toBe('Image');
		expect(kindOf({ name: 'sheet.xlsx', type: '' })).toBe('XLSX');
		expect(kindOf({ name: 'noext', type: '' })).toBe('File');
	});

	it('sizes in bytes, KB or MB', () => {
		expect(sizeOf(900)).toBe('900 bytes');
		expect(sizeOf(2048)).toBe('2 KB');
		expect(sizeOf(3.5 * 1024 * 1024)).toBe('3.5 MB');
	});
});

describe('MA-37 AC1: the way in, one file at a time, a PDF or an image', () => {
	const pdf = new File(['%PDF'], 'Balanced-factsheet.pdf', { type: 'application/pdf' });
	const png = new File(['png'], 'image.png', { type: 'image/png' });
	const txt = new File(['x'], 'notes.txt', { type: 'text/plain' });

	it('MA-37 AC1: takes a PDF or an image, and only the first of several', () => {
		expect(accepted(pdf)).toBe(true);
		expect(accepted(png)).toBe(true);
		expect(accepted(txt)).toBe(false);
		expect(accepted({ name: 'x.PDF', type: '' })).toBe(true);
		for (const type of ['image/jpeg', 'image/gif', 'image/webp']) expect(accepted({ name: 'x', type })).toBe(true);
		// only the images the reader reads (R1-f60): no SVG, HEIC, TIFF, AVIF or BMP, and no other file named .pdf
		for (const type of ['image/svg+xml', 'image/heic', 'image/tiff', 'image/avif', 'image/bmp', 'text/plain'])
			expect(accepted({ name: 'x.pdf', type })).toBe(false);
		expect(ACCEPTS).toBe('application/pdf,image/png,image/jpeg,image/gif,image/webp');
		expect(firstFile([txt, png, pdf])).toBe(png);
		expect(firstFile([txt])).toBeUndefined();
		expect(firstFile(null)).toBeUndefined();
	});

	it('MA-37 AC1: a drag is a file only when it carries files', () => {
		expect(carriesFiles(['Files'])).toBe(true);
		expect(carriesFiles(['text/plain'])).toBe(false);
		expect(carriesFiles(undefined)).toBe(false);
	});

	it('MA-37 AC1: a pasted screenshot is “Pasted image.png”; a named file keeps its name', () => {
		expect(pastedName(png)).toBe('Pasted image.png');
		expect(pastedName({ name: '', type: 'image/jpeg' })).toBe('Pasted image.jpg');
		expect(pastedName({ name: 'image.webp', type: 'image/webp' })).toBe('Pasted image.webp');
		expect(pastedName({ name: 'Home-estimate.png', type: 'image/png' })).toBe('Home-estimate.png');
		expect(pastedName({ name: '', type: '' })).toBe('Pasted image.png');
	});

	it('MA-37 AC1: the File itself is kept beside its description, and an image’s shape joins it once measured', async () => {
		const held = attach(png, 'Pasted image.png');
		expect(held).toEqual({ name: 'Pasted image.png', meta: 'Screenshot · 3 bytes', file: png });
		expect(withShape(held, '1170 × 2532').meta).toBe('Screenshot · 1170 × 2532 · 3 bytes');
		expect(withShape(held, undefined)).toBe(held);
		const close = vi.fn();
		expect(await measured(png, () => Promise.resolve({ width: 1170, height: 2532, close }))).toBe('1170 × 2532');
		expect(close).toHaveBeenCalled();
		expect(await measured(pdf, () => Promise.resolve({ width: 1, height: 1, close }))).toBeUndefined();
		expect(await measured(png, () => Promise.reject(new Error('no')))).toBeUndefined();
		expect(await measured(png, undefined)).toBeUndefined();
	});

	it('MA-37 AC2: a picture is drawn as a picture, a PDF as a page', () => {
		expect(isPicture({ name: 'a.png', meta: 'Screenshot · 391 KB' })).toBe(true);
		expect(isPicture({ name: 'IMG_2041.jpg', meta: 'File' })).toBe(true);
		expect(isPicture({ name: 'a.pdf', meta: 'PDF · 486 KB' })).toBe(false);
	});
});
