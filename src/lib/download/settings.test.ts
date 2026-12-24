import { describe, expect, it } from 'vitest';
import { DEFAULT_DOWNLOAD_SETTINGS, parseDownloadSettings } from './settings';

describe('parseDownloadSettings', () => {
	it('reads every field it wrote', () => {
		const saved = {
			mode: 'laser',
			widthMm: 120,
			size: 9,
			fill: false,
			hearts: 4,
			sheet: { widthMm: 300, heightMm: 200 },
			format: 'dxf'
		};
		expect(parseDownloadSettings(JSON.stringify(saved))).toEqual(saved);
		// An older save's fold-scoring and picture flags are left behind.
		expect(parseDownloadSettings(JSON.stringify({ ...saved, scoreFold: true, previewImage: false }))).toEqual(saved);
		expect(parseDownloadSettings(JSON.stringify({ sheet: 'A3' })).sheet).toBe('A3');
	});

	it('takes a width saved before the sizes as the visitor\'s own, but not the 80 mm everybody began with', () => {
		expect(parseDownloadSettings(JSON.stringify({ widthMm: 95 })).size).toBe('own');
		expect(parseDownloadSettings(JSON.stringify({ widthMm: 80 })).size).toBe(4);
		expect(parseDownloadSettings(JSON.stringify({ widthMm: 80, size: 3 })).size).toBe(4);
	});

	it('drops what it does not offer, field by field', () => {
		const parsed = parseDownloadSettings(
			JSON.stringify({ mode: 'fax', widthMm: 900, hearts: 2.6, sheet: 'B5', format: 'pdf', scoreFold: 'yes' })
		);
		expect(parsed).toEqual({ ...DEFAULT_DOWNLOAD_SETTINGS, widthMm: 200, size: 'own', hearts: 3 });
		expect(parseDownloadSettings('not json')).toEqual(DEFAULT_DOWNLOAD_SETTINGS);
		expect(parseDownloadSettings('42')).toEqual(DEFAULT_DOWNLOAD_SETTINGS);
		expect(parseDownloadSettings(null)).toEqual(DEFAULT_DOWNLOAD_SETTINGS);
	});
});
