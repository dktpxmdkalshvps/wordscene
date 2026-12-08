import type { Question, ReviewItem, Work } from '../types';

export type LearningCompletion = { workId: string; workTitle: string; completedAt: string };

export const loadLearningCompletion = (storage: Pick<Storage, 'getItem'> = localStorage): LearningCompletion | null => {
  try {
    const value = JSON.parse(storage.getItem('ws_learning_completion') || 'null');
    if (typeof value?.workId === 'string' && typeof value?.workTitle === 'string' &&
        typeof value?.completedAt === 'string' && Number.isFinite(Date.parse(value.completedAt))) return value;
  } catch { /* A missing or invalid completion starts without a return-visit card. */ }
  return null;
};

export const getNextLearning = (
  reviews: ReviewItem[], works: Work[], questions: Record<string, Question[]>,
  completion: LearningCompletion, now = Date.now(),
) => {
  const pending = reviews.filter(item => !item.mastered);
  const dueCount = pending.filter(item => !item.nextReviewAt || Date.parse(item.nextReviewAt) <= now).length;
  const futureDates = pending.map(item => Date.parse(item.nextReviewAt ?? '')).filter(date => date > now);
  const available = works.filter(work => !work.isLocked && questions[work.id]?.length);
  const nextWork = available.find(work => work.id !== completion.workId && work.completedSentences < work.totalSentences)
    ?? available.find(work => work.completedSentences < work.totalSentences)
    ?? available[0];
  return { dueCount, nextReviewAt: futureDates.length ? new Date(Math.min(...futureDates)).toISOString() : null, nextWork };
};
