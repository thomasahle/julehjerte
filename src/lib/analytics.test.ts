/**
 * Which client-side navigations send their own GA4 page_view: only a change of
 * pathname. The stream's history-based page views are off, so this decision is
 * all there is between a ?selected= tick and an inflated page-view count.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/environment', () => ({ browser: true, dev: false }));

const { isPageViewNavigation, sentTitle, trackColorMode, trackHeartDownload, trackHeartEdit, trackHeartSelect, trackHeartShare, trackHeartTrace, trackHeartView, trackImportError, trackLaserDownload, trackMultiDownload, trackMultiLaserDownload, trackPageView } =
	await import('./analytics');

const nav = (from: string | null, to: string) => ({
	from: from === null ? null : { url: new URL(from, 'https://juleflet.dk') },
	to: { url: new URL(to, 'https://juleflet.dk') }
});

describe('isPageViewNavigation', () => {
	it('leaves the initial load to the config call', () => {
		expect(isPageViewNavigation(nav(null, '/'))).toBe(false);
	});

	it('ignores a ?selected= rewrite on the same path', () => {
		expect(isPageViewNavigation(nav('/', '/?selected=jul'))).toBe(false);
		expect(isPageViewNavigation(nav('/?selected=jul', '/?selected=jul,stjerne'))).toBe(false);
	});

	it('ignores a hash jump', () => {
		expect(isPageViewNavigation(nav('/', '/#skabeloner'))).toBe(false);
		expect(isPageViewNavigation(nav('/#skabeloner', '/#heart-jul'))).toBe(false);
	});

	it('counts a change of path', () => {
		expect(isPageViewNavigation(nav('/', '/hjerte/jul/'))).toBe(true);
		expect(isPageViewNavigation(nav('/?selected=jul#skabeloner', '/om/'))).toBe(true);
		expect(isPageViewNavigation(nav('/', '/en/'))).toBe(true);
	});

	it('counts a step back through history to another path', () => {
		// popstate: from and to as SvelteKit reports them, the target being an
		// earlier entry; the decision does not depend on the navigation type.
		const popstate = { ...nav('/hjerte/jul/', '/?selected=jul'), type: 'popstate', delta: -1 };
		expect(isPageViewNavigation(popstate)).toBe(true);
		const backToSamePath = { ...nav('/?selected=jul,stjerne', '/?selected=jul'), type: 'popstate', delta: -1 };
		expect(isPageViewNavigation(backToSamePath)).toBe(false);
	});

	it('does nothing without a destination', () => {
		expect(isPageViewNavigation({ from: { url: new URL('https://juleflet.dk/') }, to: null })).toBe(false);
	});

	// The 404.html fallback hydrates as an error, and SvelteKit hands the
	// layout a `from` whose url is null: that threw on every not-found page.
	it('does nothing when an end has no URL (the not-found fallback)', () => {
		const to = { url: new URL('https://juleflet.dk/does-not-exist/') };
		expect(isPageViewNavigation({ from: { url: null }, to })).toBe(false);
		expect(isPageViewNavigation({ from: to, to: { url: null } })).toBe(false);
	});
});

describe('trackPageView', () => {
	afterEach(() => {
		delete (window as { gtag?: unknown }).gtag;
	});

	it('sends page_view with location, path, title and the in-site referrer', () => {
		const gtag = vi.fn();
		window.gtag = gtag;
		trackPageView(new URL('https://juleflet.dk/hjerte/jul/?ref=x#top'), 'Jul', new URL('https://juleflet.dk/?selected=jul'));
		expect(gtag).toHaveBeenCalledWith('event', 'page_view', {
			page_location: 'https://juleflet.dk/hjerte/jul/?ref=x',
			page_path: '/hjerte/jul/',
			page_title: 'Jul',
			page_referrer: 'https://juleflet.dk/?selected=jul'
		});
	});
});

describe("a visitor's own heart", () => {
	const id = 'user-0b9f3c1e-7a51-4f0a-9d3e-2f6f3f1c9a10';
	afterEach(() => {
		delete (window as { gtag?: unknown }).gtag;
		vi.restoreAllMocks();
	});

	it('never has its name sent, by any event', () => {
		const gtag = vi.fn();
		window.gtag = gtag;
		vi.spyOn(console, 'error').mockImplementation(() => {});
		trackHeartView(id, 'Malene');
		trackHeartDownload(id, 'Malene');
		trackMultiDownload([{ id: 'jul', name: 'JUL' }, { id, name: 'Malene' }]);
		trackHeartSelect(id, 'Malene', true);
		trackHeartShare(id, 'Malene', 'clipboard');
		trackHeartEdit(id, 'Malene');
		trackHeartTrace(id, 'Malene');
		trackLaserDownload(id, 'Malene', 'svg', 80);
		trackMultiLaserDownload([{ id, name: 'Malene' }], 'dxf', 80);
		trackImportError('Malene.svg', 'No paths in Malene.svg');
		trackPageView(new URL(`https://juleflet.dk/hjerte/${id}/`), 'Malene | Juleflet');
		expect(gtag.mock.calls.length).toBeGreaterThan(11);
		expect(JSON.stringify(gtag.mock.calls)).not.toContain('Malene');
		expect(JSON.stringify(gtag.mock.calls)).toContain('"JUL"');
	});

	it('gives its page no title of its own, nor one received by link', () => {
		expect(sentTitle(`/hjerte/${id}/`, 'Malene')).toBe('(own design)');
		expect(sentTitle('/en/hjerte/heart-1798482080137-ab12cd3/', 'Malene')).toBe('(own design)');
		expect(sentTitle('/hjerte/delt/', 'Malene')).toBe('(own design)');
		expect(sentTitle('/hjerte/jul/', 'JUL')).toBe('JUL');
		expect(sentTitle('/om/', 'Om')).toBe('Om');
	});
});

describe('trackColorMode', () => {
	afterEach(() => {
		delete (window as { gtag?: unknown }).gtag;
	});

	it('sends color_mode with the press count, or off', () => {
		const gtag = vi.fn();
		window.gtag = gtag;
		trackColorMode(true, 1);
		trackColorMode(true, 2);
		trackColorMode(false);
		expect(gtag.mock.calls).toEqual([
			['event', 'color_mode', { on: true, shuffle: 1 }],
			['event', 'color_mode', { on: true, shuffle: 2 }],
			['event', 'color_mode', { on: false }]
		]);
	});
});

describe('Plausible downloads', () => {
	afterEach(() => {
		delete (window as { plausible?: unknown }).plausible;
	});

	it('sends one Download per heart, with the heart and the file type', () => {
		const plausible = vi.fn();
		window.plausible = plausible;
		trackHeartDownload('jul', 'JUL');
		trackMultiDownload([
			{ id: 'stjerne', name: 'Stjerne' },
			{ id: 'classic-3x3', name: 'Klassisk 3×3' }
		]);
		trackMultiLaserDownload([{ id: 'sun', name: 'Sol' }], 'dxf', 120);
		expect(plausible.mock.calls).toEqual([
			['Download', { props: { heart: 'jul', file: 'pdf' } }],
			['Download', { props: { heart: 'stjerne', file: 'pdf' } }],
			['Download', { props: { heart: 'classic-3x3', file: 'pdf' } }],
			['Download', { props: { heart: 'sun', file: 'dxf' } }]
		]);
	});

	it('does nothing without Plausible', () => {
		expect(() => trackHeartDownload('jul', 'JUL')).not.toThrow();
	});
});
