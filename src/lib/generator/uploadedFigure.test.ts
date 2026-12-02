import { describe, expect, it } from 'vitest';
import { area } from './geometry';
import { isUploadId, keepUpload, uploadContours, uploadOutline } from './uploadedFigure';

const total = (text: string) => uploadOutline(text).contours.reduce((sum, ring) => sum + area(ring), 0);

describe('a figure of the visitor\'s own', () => {
	it('reads a drawing program\'s file: no fill on the root, a viewBox not square, a fill on the path', () => {
		const { contours, solid } = uploadOutline('<svg width="604" height="610" viewBox="0 0 604 610" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M100 100H500V500H100Z" fill="#D4CB1F"/></svg>');
		expect(contours).toHaveLength(1);
		expect(total('<svg viewBox="0 0 604 610" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M100 100H500V500H100Z" fill="#D4CB1F"/></svg>')).toBeCloseTo(1, 3);
		expect(solid).toBeGreaterThan(.5);
	});
	it('takes off what says nothing of the shape, and reads fills from classes and styles', () => {
		const text = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" id="Layer_1" data-name="Layer 1" viewBox="0 0 100 100">
			<title>logo</title><defs><style>.cls-1{fill:none;stroke:#000;stroke-width:10px}.gone{display:none}</style></defs>
			<rect width="100" height="100" fill="#fff"/>
			<g id="a" opacity="1"><circle class="cls-1" cx="50" cy="50" r="30"/><rect class="gone" x="0" y="0" width="50" height="50"/>
			<rect x="45" y="45" width="10" height="10" style="fill: red; opacity: .5"/></g></svg>`;
		const { contours } = uploadOutline(text);
		// A ring of line (two contours) and the square inside it; neither the white sheet nor the hidden square.
		expect(contours).toHaveLength(3);
	});
	it('refuses what paper cannot be made of', () => {
		expect(() => uploadOutline('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text x="1" y="5">A</text></svg>')).toThrow();
		expect(() => uploadOutline('not a drawing')).toThrow();
		expect(() => uploadOutline('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>')).toThrow();
	});
	it('keeps a figure by a name its contours give', () => {
		const { contours } = uploadOutline('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M1 1H9V9H1Z"/></svg>');
		const id = keepUpload(contours);
		expect(isUploadId(id)).toBe(true);
		expect(keepUpload(contours)).toBe(id);
		expect(uploadContours(id)).toEqual(contours);
		expect(() => uploadContours('upload:nothere')).toThrow();
	});
});
