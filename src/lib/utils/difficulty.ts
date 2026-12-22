import type { TranslationKey } from '$lib/i18n/translations';

export type DifficultyLevel = 'beginner' | 'easy' | 'medium' | 'hard' | 'expert';

/**
 * Easiest first: the order of the gallery bar's toggles and of the dots.
 * The one list of levels; $lib/front/levelFilter and DifficultyDots read it.
 * How a heart gets its level: $lib/utils/difficultyRating.
 */
export const LEVELS: readonly DifficultyLevel[] = ['beginner', 'easy', 'medium', 'hard', 'expert'];

/** Each level's name ("Begynder", "Let", …): the dots' label and the toggles' word. */
export const LEVEL_LABEL_KEYS: Readonly<Record<DifficultyLevel, TranslationKey>> = {
  beginner: 'difficultyBeginner',
  easy: 'difficultyEasy',
  medium: 'difficultyMedium',
  hard: 'difficultyHard',
  expert: 'difficultyExpert'
};

/** 1 for beginner up to 5 for expert (the number of filled dots); 0 for a value that is no level. */
export function levelRank(level: DifficultyLevel): number {
  return LEVELS.indexOf(level) + 1;
}
