import { combineHistory, nextBatch, nextStreak } from '../../src/utils/progress';
import { HAPPY_PRINCE_QUESTIONS } from '../../src/data/mockData';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AccountProgress } from '../../src/lib/accountProgress';
import { INITIAL_REVIEWS, INITIAL_SAVED } from '../../src/data/mockData';
import { mergeGuestProgress } from '../../src/utils/mergeLearning';
import { createMemoryStorage, learningStorage, LEARNING_KEYS } from '../../src/lib/learningStorage';

test('guest visit state is ephemeral and cannot restore a previous visit', () => {
  const firstVisit = learningStorage(undefined, createMemoryStorage());
  firstVisit.setItem('ws_user', JSON.stringify({ totalXp: 150 }));
  assert.equal(firstVisit.getItem('ws_user'), '{"totalXp":150}');
  const nextVisit = learningStorage(undefined, createMemoryStorage());
  assert.equal(nextVisit.getItem('ws_user'), null);
});

const snapshot = (): AccountProgress => ({
  user: { name: '계정', level: 1, levelTitle: '첫 문장', totalXp: 100, streakDays: 2, targetDailyMinutes: 10, selectedLanguage: '영어', soundEnabled: true, speechRate: 0.9 },
  workProgress: { book: 3 }, reviews: [], saved: [],
  daily: { date: '2026-12-08', reading: true, quiz: false, review: false }, completion: null,
});

test('guest import is idempotent and does not add XP or duplicate sentences on retry', () => {
  const account = snapshot();
  const guest = { ...snapshot(), user: { ...account.user, totalXp: 80, streakDays: 5 }, reviews: [INITIAL_REVIEWS[0]], saved: [INITIAL_SAVED[0]], workProgress: { book: 5 } };
  const merged = mergeGuestProgress(account, guest);
  assert.equal(merged.user.totalXp, 100);
  assert.equal(merged.user.streakDays, 5);
  assert.equal(merged.workProgress.book, 5);
  assert.equal(merged.reviews.length, 1);
  assert.equal(merged.saved.length, 1);
  assert.deepEqual(mergeGuestProgress(merged, guest), merged);
});

test('newer review state wins, including mastery, while account settings survive import', () => {
  const account = { ...snapshot(), reviews: [{ ...INITIAL_REVIEWS[0], mastered: true, lastReviewedAt: '2026-12-08T10:00:00Z' }] };
  const guest = { ...snapshot(), user: { ...snapshot().user, name: '체험 사용자' }, reviews: [{ ...INITIAL_REVIEWS[0], mastered: false, lastReviewedAt: '2026-12-07T10:00:00Z' }] };
  assert.equal(mergeGuestProgress(account, guest).reviews[0].mastered, true);
  assert.equal(mergeGuestProgress(account, guest).user.name, '계정');
  guest.reviews[0].lastReviewedAt = '2026-12-09T10:00:00Z';
  assert.equal(mergeGuestProgress(account, guest).reviews[0].mastered, false);
});

test('daily completion only combines matching days and latest completion is kept', () => {
  const account = snapshot();
  account.completion = { workId: 'a', workTitle: 'A', completedAt: '2026-12-08T10:00:00Z' };
  const guest = snapshot();
  guest.daily.quiz = true;
  guest.completion = { workId: 'b', workTitle: 'B', completedAt: '2026-12-08T11:00:00Z' };
  const merged = mergeGuestProgress(account, guest);
  assert.deepEqual(merged.daily, { date: '2026-12-08', reading: true, quiz: true, review: false });
  assert.equal(merged.completion?.workId, 'b');
  guest.daily = { date: '2026-12-07', reading: false, quiz: true, review: true };
  assert.deepEqual(mergeGuestProgress(account, guest).daily, account.daily);
});

test('guest and two accounts cannot read or reset each other through scoped storage', () => {
  const values = new Map<string, string>();
  const source = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  } as Storage;
  const guest = learningStorage(undefined, source);
  const accountA = learningStorage('a', source);
  const accountB = learningStorage('b', source);
  for (const key of LEARNING_KEYS) { guest.setItem(key, 'guest'); accountA.setItem(key, 'a'); accountB.setItem(key, 'b'); }
  accountA.clear();
  for (const key of LEARNING_KEYS) {
    assert.equal(accountA.getItem(key), null);
    assert.equal(accountB.getItem(key), 'b');
    assert.equal(guest.getItem(key), 'guest');
  }
  guest.clear();
  assert.equal(accountB.getItem('ws_user'), 'b');
});

test('streak counts calendar days across midnight, leap day and gaps', () => {
  assert.equal(nextStreak(4, '2026-12-30', '2026-12-30'), 4);
  assert.equal(nextStreak(4, '2026-12-31', '2027-01-01'), 5);
  assert.equal(nextStreak(1, '2028-02-29', '2028-03-01'), 2);
  assert.equal(nextStreak(5, '2026-12-28', '2026-12-30'), 1);
  assert.equal(nextStreak(0, '', '2026-12-30'), 1);
});

test('ten sentences are reachable without duplicates before replay', () => {
  const pool = Array.from({ length: 10 }, (_, i) => ({ ...HAPPY_PRINCE_QUESTIONS[0], sentenceId: String(i) }));
  let ids: string[] = [];
  for (const size of [3, 3, 3, 1]) {
    const batch = nextBatch(pool, ids);
    assert.equal(batch.length, size);
    ids = combineHistory({ book: ids }, { book: batch.map(q => q.sentenceId) }).book;
  }
  assert.deepEqual(ids, pool.map(q => q.sentenceId));
  assert.equal(nextBatch(pool, ids).length, 3);
  assert.deepEqual(combineHistory({ book: ids }, { book: ids }).book, ids);
});

test('device merge keeps distinct IDs, legacy counts and the most recent streak', () => {
  const a = snapshot(), b = snapshot();
  a.user.completedByWork = { book: ['a','b','c'] };
  b.user.completedByWork = { book: ['c','d'] };
  a.workProgress.legacy = 8;
  a.user.lastStudyDay = '2026-12-20';
  b.user.lastStudyDay = '2026-12-30';
  b.user.streakDays = 1;
  const merged = mergeGuestProgress(a,b);
  assert.deepEqual(merged.workProgress, { book: 4, legacy: 8 });
  assert.equal(merged.user.streakDays, 1);
  assert.deepEqual(mergeGuestProgress(merged,b), merged);
});
