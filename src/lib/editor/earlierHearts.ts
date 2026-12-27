/**
 * The hearts worked on in Tegn in this browser, newest first: "Tidligere hjerter" in the editor's
 * Handlinger box.
 *
 * Every heart drawn on is noted here as it is autosaved, whether it is in "Mine hjerter" or not, so
 * opening another never costs the one on screen. A heart that is not in "Mine hjerter" is kept here
 * only: it must not make a card before the visitor presses "Gem". (Until 2026-12-27 there was one such
 * heart, the draft, offered back with "Fortsæt / Start forfra"; the wrong button threw away a new heart.)
 *
 *   * a heart has one entry, by its id, moved to the front as it is drawn on;
 *   * the list keeps the newest MAX_ENTRIES, and fewer where they take more than MAX_LENGTH: it shares
 *     the browser's storage with "Mine hjerter", which must not find it full;
 *   * it is read after mount, never during render, so the server's markup and the browser's agree;
 *   * an entry that is no heart this site can read is left out, and a storage failure costs only the memory.
 *
 * The functions take the Storage to use, so a test can hand them a stub.
 */
import type { HeartDesign } from '$lib/types/heart';
import { readableVersion } from '$lib/utils/formatVersion';
import { decodeHeartDesign, encodeHeartDesign } from '$lib/utils/storedDesign';
import { getLocalStorage, readStorage, removeStorage, writeStorage } from '$lib/utils/safeStorage';
import { sameCuts } from './cutProblems';

export const HISTORY_KEY = 'paperheart.history';
/** Where the one draft was kept until 2026-12-27: `{ v?, design, source, savedAt }`. */
export const DRAFT_KEY = 'paperheart.draft';
export const HISTORY_VERSION = 1;
export const MAX_ENTRIES = 25;
/** Characters of JSON; browsers give a site about five million. */
export const MAX_LENGTH = 1_000_000;

export type HistoryEntry = {
	design: HeartDesign;
	/** When it was last drawn on, in milliseconds since the epoch. */
	savedAt: number;
};

function parse(stored: string | null): unknown {
	try {
		return stored ? JSON.parse(stored) : null;
	} catch {
		return null;
	}
}

function decodeEntry(raw: unknown): HistoryEntry | null {
	if (!raw || typeof raw !== 'object') return null;
	const { design: rawDesign, savedAt } = raw as { design?: unknown; savedAt?: unknown };
	const design = decodeHeartDesign(rawDesign);
	return design?.id ? { design, savedAt: typeof savedAt === 'number' && Number.isFinite(savedAt) ? savedAt : 0 } : null;
}

/** The hearts worked on, newest first, a draft from before the list among them. */
export function readHistory(storage: Storage | null = getLocalStorage()): HistoryEntry[] {
	const raw = parse(readStorage(HISTORY_KEY, storage)) as { v?: unknown; entries?: unknown } | null;
	const entries = raw && typeof raw === 'object' && readableVersion(raw.v, HISTORY_VERSION) && Array.isArray(raw.entries)
		? raw.entries.map(decodeEntry).filter((entry) => entry !== null) : [];
	const old = parse(readStorage(DRAFT_KEY, storage)) as { v?: unknown } | null;
	const draft = old && typeof old === 'object' && readableVersion(old.v, 1) ? decodeEntry(old) : null;
	if (draft && !entries.some(({ design }) => design.id === draft.design.id)) entries.push(draft);
	return entries.sort((a, b) => b.savedAt - a.savedAt);
}

function writeHistory(entries: HistoryEntry[], storage: Storage | null): void {
	const kept = entries.slice(0, MAX_ENTRIES).map(({ design, savedAt }) => JSON.stringify({ design: encodeHeartDesign(design), savedAt }));
	const text = () => `{"v":${HISTORY_VERSION},"entries":[${kept.join(',')}]}`;
	while (kept.length > 1 && text().length > MAX_LENGTH) kept.pop();
	// With the storage full the oldest go until the rest fit.
	while (!writeStorage(HISTORY_KEY, text(), storage)) if (!storage || !kept.pop()) return;
	removeStorage(DRAFT_KEY, storage);
}

/** Note a heart as the last one drawn on, in place of what was kept of it, or of another with the very same cuts. */
export function noteWorkedOn(design: HeartDesign, savedAt = Date.now(), storage: Storage | null = getLocalStorage()): void {
	// Storing a heart draws its edges in one way: the cuts are compared as stored.
	const cuts = decodeHeartDesign(encodeHeartDesign(design))?.fingers ?? design.fingers;
	const others = readHistory(storage).filter(({ design: other }) => other.id !== design.id &&
		!((other.weaveParity ?? 0) === (design.weaveParity ?? 0) && sameCuts(other.fingers, cuts)));
	writeHistory([{ design, savedAt }, ...others], storage);
}

/** Take a heart off the list; one in "Mine hjerter" stays there. */
export function forgetWorkedOn(id: string, storage: Storage | null = getLocalStorage()): void {
	writeHistory(readHistory(storage).filter(({ design }) => design.id !== id), storage);
}
