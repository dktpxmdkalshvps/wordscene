import type { Question } from '../types';

export type SentenceHistory = Record<string, string[]>;

export function combineHistory(left: SentenceHistory = {}, right: SentenceHistory = {}) {
  const result = { ...left };
  for (const [work, ids] of Object.entries(right)) {
    result[work] = [...new Set([...(left[work] ?? []), ...ids])];
  }
  return result;
}

export function nextBatch(pool: Question[], done: string[] = []) {
  const seen = new Set(done);
  const unseen = pool.filter(q => !seen.has(q.sentenceId));
  return (unseen.length ? unseen : pool).slice(0, 3);
}

export function completionDay(iso?: string) {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isFinite(date.getTime())
    ? [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-')
    : '';
}

// Use calendar dates even across daylight-saving transitions.
export function nextStreak(count: number, previous: string, today: string) {
  if (previous === today) return Math.max(1, count);
  return Date.parse(today) - Date.parse(previous) === 86400000 ? count + 1 : 1;
}
