import { combineHistory, completionDay } from './progress';
import type { AccountProgress } from '../lib/accountProgress';

// Import is idempotent: maxima for counters; latest review state per sentence.
// Remote account state is authoritative on ordinary sign-ins, so deleted items do not return.
export const mergeGuestProgress = (account: AccountProgress, guest: AccountProgress): AccountProgress => {
  const reviews = new Map(account.reviews.map(item => [item.sentenceId, item]));
  for (const item of guest.reviews) {
    const existing = reviews.get(item.sentenceId);
    if (!existing || Date.parse(item.lastReviewedAt ?? '') > Date.parse(existing.lastReviewedAt ?? '1970-01-01')) reviews.set(item.sentenceId, item);
  }
  const saved = new Map(account.saved.map(item => [item.sentenceId, item]));
  for (const item of guest.saved) if (!saved.has(item.sentenceId)) saved.set(item.sentenceId, item);
  const workProgress = { ...account.workProgress };
  for (const [id, count] of Object.entries(guest.workProgress)) workProgress[id] = Math.max(workProgress[id] ?? 0, count);
  const completedByWork = combineHistory(account.user.completedByWork, guest.user.completedByWork);
  for (const [work, ids] of Object.entries(completedByWork)) {
    workProgress[work] = Math.max(workProgress[work] ?? 0, ids.length);
  }
  const a = account.user.lastStudyDay || completionDay(account.completion?.completedAt);
  const b = guest.user.lastStudyDay || completionDay(guest.completion?.completedAt);
  const streakDays = a === b ? Math.max(account.user.streakDays, guest.user.streakDays)
    : a > b ? account.user.streakDays : guest.user.streakDays;
  const daily = account.daily.date === guest.daily.date ? {
    date: account.daily.date, reading: account.daily.reading || guest.daily.reading,
    quiz: account.daily.quiz || guest.daily.quiz, review: account.daily.review || guest.daily.review,
  } : account.daily.date > guest.daily.date ? account.daily : guest.daily;
  return {
    ...account, user: { ...account.user, totalXp: Math.max(account.user.totalXp, guest.user.totalXp), streakDays, lastStudyDay: (a > b ? a : b) || undefined, completedByWork },
    workProgress, reviews: [...reviews.values()], saved: [...saved.values()], daily,
    completion: Date.parse(guest.completion?.completedAt ?? '') > Date.parse(account.completion?.completedAt ?? '1970-01-01') ? guest.completion : account.completion,
  };
};
