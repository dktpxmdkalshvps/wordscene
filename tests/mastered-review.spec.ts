import { test, expect } from '@playwright/test';
import { INITIAL_REVIEWS } from '../src/data/mockData';
import { calculateSM2, isItemDueForReview } from '../src/utils/srs';
import { blockSupabase, dismissOnboarding } from './helpers';

const sentence = INITIAL_REVIEWS[0];

test('automatic mastery stays excluded even after its next review date', async ({ page }) => {
  const mastered = { ...sentence, ...calculateSM2({ ...sentence, repetition: 3, interval: 15 }, 4) };
  expect(mastered.mastered).toBe(true);
  expect(mastered.nextReviewAt).toBeTruthy();
  const overdue = { ...mastered, nextReviewAt: '2000-01-01T00:00:00.000Z' };
  expect(isItemDueForReview(overdue)).toBe(false);
  await blockSupabase(page);
  await page.addInitScript(item => localStorage.setItem('ws_reviews', JSON.stringify([item])), overdue);
  await page.goto('/');
  await dismissOnboarding(page);
  await page.getByRole('navigation', { name: '주 메뉴', exact: true }).getByRole('button', { name: /복습/ }).click();
  await expect(page.getByText(sentence.english, { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /오답 전체 복습 시작/ })).toBeDisabled();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ws_reviews')!))).toEqual([overdue]);
});

test('same overdue sentence without mastery enters the actual review quiz', async ({ page }) => {
  await blockSupabase(page);
  await page.addInitScript(item => localStorage.setItem('ws_reviews', JSON.stringify([item])), {
    ...sentence, mastered: false, nextReviewAt: '2000-01-01T00:00:00.000Z',
  });
  await page.goto('/');
  await dismissOnboarding(page);
  await page.getByRole('navigation', { name: '주 메뉴', exact: true }).getByRole('button', { name: /복습/ }).click();
  await expect(page.getByText(sentence.english, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /오늘 복습 퀴즈 시작/ }).click();
  await expect(page.getByTestId('answer-option').filter({ hasText: sentence.korean })).toBeVisible();
});

test('manual mastery deletes the single review record and persists after reload', async ({ page }) => {
  await blockSupabase(page);
  await page.goto('/');
  await page.evaluate(item => localStorage.setItem('ws_reviews', JSON.stringify([item])), sentence);
  await page.reload();
  await dismissOnboarding(page);
  await page.getByRole('navigation', { name: '주 메뉴', exact: true }).getByRole('button', { name: /복습/ }).click();
  await page.getByRole('button', { name: /숙련 완료 처리/ }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('ws_reviews')!))).toEqual([]);
  await page.reload();
  await dismissOnboarding(page);
  await page.getByRole('navigation', { name: '주 메뉴', exact: true }).getByRole('button', { name: /복습/ }).click();
  await expect(page.getByRole('button', { name: /오답 전체 복습 시작/ })).toBeDisabled();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ws_reviews')!))).toEqual([]);
});
