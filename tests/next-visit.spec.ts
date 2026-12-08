import { expect, test } from '@playwright/test';
import { INITIAL_REVIEWS } from '../src/data/mockData';
import { answerCurrentQuestion, blockSupabase, dismissOnboarding, isInLearningSession } from './helpers';

test('completion connects to a next action after returning to the app', async ({ page }) => {
  await blockSupabase(page);
  await page.goto('/');
  await dismissOnboarding(page);
  await expect(page.getByRole('region', { name: '다음에 할 일' })).toHaveCount(0);
  await page.getByRole('button', { name: /퀴즈 풀기/ }).click();
  await expect.poll(() => isInLearningSession(page)).toBe(true);
  for (let i = 0; i < 10 && await isInLearningSession(page); i++) await answerCurrentQuestion(page);
  const card = page.getByRole('region', { name: '다음에 할 일' });
  await expect(card.getByRole('heading', { name: '다음 방문은 이렇게 이어가요' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('ws_learning_completion') || 'null')?.workTitle)).toBeTruthy();
  await page.reload();
  await dismissOnboarding(page);
  await expect(card.getByRole('heading', { name: /다시 만나 반가워요/ })).toBeVisible();
  await card.getByRole('button').click();
  await expect.poll(() => isInLearningSession(page)).toBe(true);
});

test('next visit prioritizes overdue reviews and ignores mastered sentences', async ({ page }) => {
  await blockSupabase(page);
  await page.addInitScript(item => {
    localStorage.setItem('ws_learning_completion', JSON.stringify({ workId: 'finished', workTitle: '지난 작품', completedAt: '2026-01-01T00:00:00Z' }));
    localStorage.setItem('ws_reviews', JSON.stringify([
      { ...item, mastered: false, nextReviewAt: '2000-01-01T00:00:00Z' },
      { ...item, id: 'mastered', mastered: true, nextReviewAt: '2000-01-01T00:00:00Z' },
    ]));
  }, INITIAL_REVIEWS[0]);
  await page.goto('/');
  await dismissOnboarding(page);
  await page.getByRole('region', { name: '다음에 할 일' }).getByRole('button', { name: '복습 1문장 시작하기' }).click();
  await expect(page.getByTestId('answer-option').filter({ hasText: INITIAL_REVIEWS[0].korean })).toBeVisible();
});
