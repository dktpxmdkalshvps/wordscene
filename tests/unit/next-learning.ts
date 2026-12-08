import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INITIAL_REVIEWS, INITIAL_WORKS } from '../../src/data/mockData';
import { getNextLearning, loadLearningCompletion } from '../../src/utils/nextLearning';
import type { Question } from '../../src/types';

const now = Date.parse('2026-12-08T00:00:00Z');
const completion = { workId: 'finished', workTitle: 'Finished work', completedAt: new Date(now).toISOString() };
const work = { ...INITIAL_WORKS[0], id: 'next', isLocked: false, completedSentences: 0, totalSentences: 10 };
const questions = { next: [{} as Question] };
const review = { ...INITIAL_REVIEWS[0], mastered: false, nextReviewAt: new Date(now + 86_400_000).toISOString() };

test('future review becomes due exactly at its scheduled time', () => {
  const before = getNextLearning([review], [work], questions, completion, now);
  assert.equal(before.dueCount, 0);
  assert.equal(before.nextReviewAt, review.nextReviewAt);
  assert.equal(before.nextWork?.id, work.id);
  const after = getNextLearning([review], [work], questions, completion, now + 86_400_000);
  assert.equal(after.dueCount, 1);
  assert.equal(after.nextReviewAt, null);
});

test('mastered sentences never appear in due counts or future reminders', () => {
  const plan = getNextLearning([
    { ...review, mastered: true },
    { ...review, mastered: true, nextReviewAt: new Date(now - 1).toISOString() },
  ], [work], questions, completion, now);
  assert.equal(plan.dueCount, 0);
  assert.equal(plan.nextReviewAt, null);
});

test('legacy review is due immediately and earliest valid future date is selected', () => {
  const plan = getNextLearning([
    { ...review, nextReviewAt: undefined }, review,
    { ...review, nextReviewAt: new Date(now + 1000).toISOString() },
    { ...review, nextReviewAt: 'invalid' },
  ], [], {}, completion, now);
  assert.equal(plan.dueCount, 1);
  assert.equal(plan.nextReviewAt, new Date(now + 1000).toISOString());
  assert.equal(plan.nextWork, undefined);
});

test('next work excludes locked, empty, and just-completed works when possible', () => {
  const finished = { ...work, id: 'finished' };
  const locked = { ...work, id: 'locked', isLocked: true };
  const empty = { ...work, id: 'empty' };
  const plan = getNextLearning([], [finished, locked, empty, work], {
    ...questions, finished: questions.next, locked: questions.next,
  }, completion, now);
  assert.equal(plan.nextWork?.id, 'next');
});

test('completion survives storage roundtrip; malformed records are ignored', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let saved = JSON.stringify(completion);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => saved } });
  try {
    assert.deepEqual(loadLearningCompletion(), completion);
    for (const value of ['{broken', 'null', '{}', JSON.stringify({ ...completion, completedAt: 'invalid' })]) {
      saved = value;
      assert.equal(loadLearningCompletion(), null);
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
