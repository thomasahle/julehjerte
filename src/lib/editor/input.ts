/** Small readings of touch and key events for the editor's canvas. */

/** How far apart the first two touches are, in screen pixels. */
export function getTouchDistance(touches: TouchList): number {
	if (touches.length < 2) return 0;
	const dx = touches[0]!.clientX - touches[1]!.clientX;
	const dy = touches[0]!.clientY - touches[1]!.clientY;
	return Math.sqrt(dx * dx + dy * dy);
}

/** The point half way between the first two touches. */
export function getTouchCenter(touches: TouchList): { x: number; y: number } {
	if (touches.length < 2) return { x: 0, y: 0 };
	return {
		x: (touches[0]!.clientX + touches[1]!.clientX) / 2,
		y: (touches[0]!.clientY + touches[1]!.clientY) / 2
	};
}

const ARROW_CONTROLS =
	'[role="radiogroup"], [role="radio"], [role="slider"], [role="tablist"], [role="tab"], [role="listbox"], [role="menu"], [role="menubar"], [role="toolbar"], [role="dialog"], [role="combobox"], [role="spinbutton"], select';

/** Whether keys pressed with focus on `target` are the canvas's: not a toggle's, slider's or menu's, which use arrows themselves. */
export function keysForCanvas(target: EventTarget | null): boolean {
	return !(target instanceof Element) || !target.closest(ARROW_CONTROLS);
}

/** Whether `target` is something that is typed into. */
export function isEditableTarget(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	if (target.isContentEditable) return true;
	const tag = target.tagName;
	return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}
