/**
 * The heart page's load for an id that is no gallery heart: it must come back
 * empty (no meta, design, prose or related row) so that the page falls through
 * to the browser-only lookups and, failing those, to its not-found page.
 */
import { describe, expect, it } from 'vitest';
import { load } from './+page';
import { designFetch } from '$lib/data/galleryDesign.test-helpers';

type LoadEvent = Parameters<typeof load>[0];

async function run(id: string, lang?: string) {
	return (await load({ params: { id, lang }, fetch: designFetch } as unknown as LoadEvent)) as Record<string, unknown>;
}

describe('heart page load', () => {
	it.each([undefined, 'en'])('returns nothing for an unknown id (lang %s)', async (lang) => {
		const data = await run('nope', lang);
		expect(data.meta).toBeNull();
		expect(data.design).toBeNull();
		expect(data.description).toBeNull();
		expect(data.shared).toBe(false);
		expect(data.categoryId).toBeNull();
		expect(data.related).toEqual([]);
	});

	it('asks for the designs of the heart and its row only, each from its own file', async () => {
		const asked: string[] = [];
		const fetch = ((input: RequestInfo | URL) => { asked.push(String(input)); return designFetch(input); }) as typeof designFetch;
		const data = (await load({ params: { id: 'stjerne' }, fetch } as unknown as LoadEvent)) as { design: { id: string }; related: { id: string; design: { id: string } }[] };
		expect(data.design.id).toBe('stjerne');
		expect(data.related.length).toBeGreaterThan(0);
		expect(data.related.every((heart) => heart.design.id === heart.id)).toBe(true);
		expect(asked).toEqual(['stjerne', ...data.related.map((heart) => heart.id)].map((id) => `/data/design/${id}.json`));
		// An id that is no gallery heart asks for nothing.
		asked.length = 0;
		await load({ params: { id: 'heart-123' }, fetch } as unknown as LoadEvent);
		expect(asked).toEqual([]);
	});

	it('returns the heart for a gallery id', async () => {
		const data = await run('stjerne');
		expect(data.meta).not.toBeNull();
		expect(data.design).not.toBeNull();
	});

	it("names the related hearts in the page's language", async () => {
		const names = async (lang?: string) =>
			((await run('amy-pattern', lang)).related as { id: string; name: string }[]).find((h) => h.id === 'amy-flowering')
				?.name;
		expect(await names()).toBe('Blomstring');
		expect(await names('en')).toBe('Flowering');
	});
});
