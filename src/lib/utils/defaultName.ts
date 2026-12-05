import { t } from '$lib/i18n';

/**
 * A name nobody typed: a new heart's ("Mit hjerte", Mal's "Malet hjerte") or a copy's ("Bølger (Kopi)"),
 * in either language.
 * The editor has no field for the name; a heart that arrives on its own page with such a name is asked
 * for one there.
 */
export function hasDefaultName(name: string): boolean {
	const trimmed = name.trim();
	const given = ['myHeart', 'paintHeartFromMask', 'paintHeartFromImage', 'paintHeartFromTemplate'] as const;
	return (['da', 'en'] as const).some((l) => given.some((key) => trimmed === t(key, l)) || trimmed.endsWith(t('copy', l)));
}

const KEY = 'juleflet:name-heart';

/** Note that the heart's page is to open its name form as the heart arrives there. */
export function askForName(id: string): void {
	try {
		sessionStorage.setItem(KEY, id);
	} catch {
		// Without the note the form stays behind its link.
	}
}

/** Whether `id` was noted by `askForName`; the note is spent by the asking. */
export function takeNameAsk(id: string): boolean {
	try {
		if (sessionStorage.getItem(KEY) !== id) return false;
		sessionStorage.removeItem(KEY);
		return true;
	} catch {
		return false;
	}
}
