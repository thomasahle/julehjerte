/**
 * A figure of the visitor's own: an SVG file outlined in the browser as the
 * open sets' icons are (`iconOutline`), and kept in that browser alone
 * (`localStorage`), named by its contours (`upload:1k2j3h`). Nothing of it
 * is sent anywhere; a link to its heart opens only where it was uploaded.
 *
 * A file from a drawing program says more than an icon's body does: titles,
 * ids, classes with a style sheet, a style on each shape, a white sheet
 * behind the drawing. What says nothing of the shape is taken off, and the
 * fills and strokes its styles give are written on the shapes, before the
 * outliner reads it. What it still cannot read (pictures, text, masks) is
 * refused, as an icon's is.
 */
import type { Ring } from './geometry';
import { IconOutlineError, iconOutline, type IconOutline } from './iconOutline';

export const isUploadId = (id: string) => /^upload:[a-z0-9]{1,20}$/.test(id);

/** The most of a file read, in characters. */
export const UPLOAD_LIMIT = 2e6;
const KEY = 'juleflet:figure:';
const SKIPPED = new Set(['title', 'desc', 'metadata', 'defs', 'style', 'sodipodi:namedview']);
const PAINT = new Set(['fill', 'fill-rule', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']);
const SHAPE = new Set(['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'points', 'transform']);
const declarations = (text: string) =>
	text.split(';').map(part => part.split(':').map(s => s.trim())).filter((pair): pair is [string, string] => pair.length === 2 && !!pair[0] && !!pair[1]);
const hidden = (name: string, value: string) => (name === 'display' && value === 'none') || (name === 'visibility' && value === 'hidden');

/** The contours of an SVG file (see above). */
export function uploadOutline(text: string): IconOutline {
	if (text.length > UPLOAD_LIMIT) throw new IconOutlineError('too large');
	const parsed = new DOMParser().parseFromString(text, 'image/svg+xml'), root = parsed.documentElement;
	if (root.localName !== 'svg' || parsed.getElementsByTagName('parsererror').length) throw new IconOutlineError('not SVG');
	const view = (root.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
	const sized = view.length === 4 && view[2] > 0 && view[3] > 0;
	const width = sized ? view[2] : parseFloat(root.getAttribute('width') ?? '') || 0, height = sized ? view[3] : parseFloat(root.getAttribute('height') ?? '') || 0;
	if (!(width > 0 && height > 0)) throw new IconOutlineError('no size');
	// A style sheet's plain class rules (`.cls-1{fill:#d4cb1f}`), as drawing programs write them.
	const rules = new Map<string, [string, string][]>();
	for (const sheet of [...root.getElementsByTagName('style')])
		for (const [, names, body] of (sheet.textContent ?? '').matchAll(/([^{}]+)\{([^}]*)\}/g))
			for (const name of names.split(',').map(s => s.trim()))
				if (/^\.[\w-]+$/.test(name)) rules.set(name.slice(1), [...(rules.get(name.slice(1)) ?? []), ...declarations(body)]);
	const clean = (el: Element, depth: number) => {
		const styled = [...(el.getAttribute('class') ?? '').split(/\s+/).flatMap(name => rules.get(name) ?? []), ...declarations(el.getAttribute('style') ?? '')];
		if (styled.some(([name, value]) => hidden(name, value)) || el.getAttribute('display') === 'none') return el.remove();
		for (const { name } of [...el.attributes]) if (!PAINT.has(name) && !(SHAPE.has(name) && el !== root)) el.removeAttribute(name);
		for (const [name, value] of styled) if (PAINT.has(name)) el.setAttribute(name, value);
		if (el.hasAttribute('stroke-width')) el.setAttribute('stroke-width', String(parseFloat(el.getAttribute('stroke-width')!) || 0));
		// The sheet behind the drawing: a rectangle over the whole of it.
		const n = (name: string) => parseFloat(el.getAttribute(name) ?? '') || 0;
		if (el.localName === 'rect' && depth <= 2 && !el.hasAttribute('transform') && n('width') >= .98 * width && n('height') >= .98 * height) return el.remove();
		for (const child of [...el.children]) {
			if (SKIPPED.has(child.nodeName) || SKIPPED.has(child.localName)) child.remove();
			else clean(child, depth + 1);
		}
	};
	clean(root, 0);
	// The root's own paint goes with its shapes, on a group about them.
	const paint = [...root.attributes].map(({ name, value }) => ` ${name}="${value.replace(/[<>&"]/g, '')}"`).join('');
	const body = [...root.children].map(child => new XMLSerializer().serializeToString(child)).join('').replace(/ xmlns="[^"]*"/g, '');
	return iconOutline(`<g${paint}>${body}</g>`, width, height);
}

const kept = new Map<string, Ring[]>();
/** A figure's contours kept in this browser, and the id they are found by again. */
export function keepUpload(contours: Ring[]): string {
	const text = JSON.stringify(contours);
	let hash = 2166136261;
	for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
	const id = `upload:${(hash >>> 0).toString(36)}`;
	kept.set(id, contours);
	try {
		localStorage.setItem(KEY + id, text);
	} catch {
		/* Kept for this visit only where the browser stores nothing. */
	}
	return id;
}

/** The contours of a figure uploaded in this browser. */
export function uploadContours(id: string): Ring[] {
	let contours = kept.get(id);
	if (!contours && isUploadId(id)) {
		try {
			const stored = JSON.parse(localStorage.getItem(KEY + id) ?? 'null');
			if (Array.isArray(stored) && stored.every(ring => Array.isArray(ring) && ring.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)))) kept.set(id, contours = stored);
		} catch {
			/* Not kept here. */
		}
	}
	if (!contours) throw new Error('Figure not found');
	return contours;
}
