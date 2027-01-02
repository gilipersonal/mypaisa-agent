/** Who keeps the keyboard when the panel under the field is pressed (MA-501, QA-s2). Chrome gives a pressed button the focus,
 * and the panel stays, since the focus is in it still. Safari gives it to no button, and takes it from the field all the
 * same: the focus went out of the search, so the panel closed before the press was done. */
interface Press {
	target: EventTarget | null;
	preventDefault: () => void;
}

/** The field keeps it, whatever in the panel is pressed; a press in the field itself is the field's own, to move its
 * caret or mark its words. */
export function keepsField(e: Press): void {
	if ((e.target as { localName?: string } | null)?.localName !== 'input') e.preventDefault();
}
