import { expect, test } from '@playwright/test';
import { answerCurrentQuestion, blockSupabase, dismissOnboarding, isInLearningSession } from './helpers';

test('guest can finish a lesson without persisting or requesting personal progress', async ({ page }) => {
  await blockSupabase(page);
  const progressRequests: string[] = [];
  page.on('request', request => { if (/\/rest\/v1\/(device_progress|user_progress)/.test(request.url())) progressRequests.push(request.url()); });
  await page.goto('/');
  await dismissOnboarding(page);
  await expect(page.getByRole('heading', { name: /오늘의 문장 학습/ })).toBeVisible();
  await expect(page.getByText('나의 문장 정원', { exact: true })).toHaveCount(0);
  await expect(page.locator('.reference-daily-count')).toHaveCount(0);
  await page.getByRole('button', { name: /퀴즈 풀기/ }).click();
  await page.getByTitle('로그인하면 문장을 저장할 수 있어요').click();
  await expect(page.getByText('로그인하면 문장을 저장할 수 있어요.', { exact: true })).toBeVisible();
  for (let i = 0; i < 10 && await isInLearningSession(page); i++) await answerCurrentQuestion(page);
  await expect(page.getByText('학습을 완주했어요')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Google로 학습 기록 이어가기' })).toBeVisible();
  await expect(page.getByText('연속 스트릭', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('region', { name: '다음에 할 일' })).toHaveCount(0);
  expect(await page.evaluate(() => ['ws_user', 'ws_reviews', 'ws_saved', 'ws_daily_learning', 'ws_work_progress', 'ws_learning_completion', 'ws_device_id'].map(key => localStorage.getItem(key)))).toEqual(Array(7).fill(null));
  expect(progressRequests).toEqual([]);
  await page.reload();
  await dismissOnboarding(page);
  await expect(page.getByText('학습을 완주했어요')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /오늘의 문장 학습/ })).toBeVisible();
});

test('guest private tabs show sign-in while legacy and account caches remain hidden', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await blockSupabase(page);
  await page.addInitScript(() => {
    localStorage.setItem('ws_user', JSON.stringify({ name: '숨겨진 기존 사용자', totalXp: 999 }));
    localStorage.setItem('ws_reviews', JSON.stringify([{ id: 'old', english: 'Private old review', mastered: false }]));
    localStorage.setItem('ws_account:other:ws_user', JSON.stringify({ name: '다른 계정', totalXp: 888 }));
  });
  await page.goto('/');
  await dismissOnboarding(page);
  await expect(page.getByText(/숨겨진 기존 사용자|Private old review|다른 계정/)).toHaveCount(0);
  await page.getByRole('navigation', { name: '주 메뉴', exact: true }).getByRole('button', { name: /복습/ }).click();
  await expect(page.getByRole('heading', { name: '오답 복습은 로그인 후 이용해요' })).toBeVisible();
  await expect(page.getByText('Private old review')).toHaveCount(0);
  await page.getByRole('button', { name: '로그인 없이 작품 탐색하기' }).click();
  await expect(page.getByRole('heading', { name: /원서 & 미디어 서재 탐색/ })).toBeVisible();
  await page.getByRole('navigation', { name: '주 메뉴', exact: true }).getByRole('button', { name: /프로필/ }).click();
  await expect(page.getByRole('button', { name: 'Google로 계속하기' })).toBeVisible();
  await expect(page.getByText(/레벨 1 ·|999 XP|888 XP/)).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ws_user')!).totalXp)).toBe(999);
});

test('result sign-in stages this visit only after the learner chooses Google login', async ({ page }) => {
  await blockSupabase(page);
  await page.route('**/auth/v1/authorize?**', route => route.fulfill({ contentType: 'text/html', body: '<p>Mock Google authorization</p>' }));
  await page.goto('/');
  await dismissOnboarding(page);
  await page.getByRole('button', { name: /퀴즈 풀기/ }).click();
  for (let i = 0; i < 10 && await isInLearningSession(page); i++) await answerCurrentQuestion(page);
  expect(await page.evaluate(() => sessionStorage.getItem('ws_pending_guest_snapshot'))).toBeNull();
  await page.getByRole('button', { name: 'Google로 학습 기록 이어가기' }).click();
  await expect(page).toHaveURL(/\/auth\/v1\/authorize\?/);
  await page.goBack();
  await expect(page.locator('#entry-title')).toBeVisible();
  const staged = await page.evaluate(() => JSON.parse(sessionStorage.getItem('ws_pending_guest_snapshot')!));
  expect(staged.completion?.workTitle).toBeTruthy();
  expect(staged.user.totalXp).toBeGreaterThan(0);
  expect(await page.evaluate(() => localStorage.getItem('ws_learning_completion'))).toBeNull();
});
