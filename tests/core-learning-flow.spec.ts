import { INITIAL_REVIEWS } from '../src/data/mockData';
import { test, expect } from '@playwright/test';
import { answerCurrentQuestion, accountKey, seedAccount, blockSupabase, dismissOnboarding, isInLearningSession } from './helpers';

// The happy path: onboarding -> start a lesson -> answer every question type
// (fill_blank, word_order, translation_match, source_guess all appear in the
// local fallback deck) -> result screen -> navigate back out. The last step
// is a direct regression test for a real bug found this session: the result
// screen's "홈으로 돌아가기" button called setActiveTab() without clearing
// `lastResult`, so AppShell kept rendering the result screen forever.
test('onboarding through a full lesson to the result screen, then navigates home', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', err => pageErrors.push(err.message));

  await blockSupabase(page); // deterministic local content, not whatever's live
  await page.goto('/');
  await dismissOnboarding(page);

  await page.getByRole('button', { name: /퀴즈 풀기/ }).click();
  await expect.poll(() => isInLearningSession(page)).toBe(true);
  await expect(page.locator('header [data-testid="brand-logo"]')).toHaveCount(0);
  await expect(page.locator('button[title="학습 종료"]')).toBeVisible();

  for (let i = 0; i < 10 && (await isInLearningSession(page)); i += 1) {
    await answerCurrentQuestion(page);
  }

  await expect(page.getByText('학습을 완주했어요')).toBeVisible({ timeout: 10000 });

  await expect(page.getByText(/^(정답 제출 완료|해설: )/)).toHaveCount(4);
  await page.getByRole('button', { name: /홈으로 돌아가기/ }).click();
  await expect(page.getByText('학습을 완주했어요')).not.toBeVisible();
  await expect(page.getByText('행복한 왕자').first()).toBeVisible();

  expect(pageErrors).toEqual([]);
});

const completionDestinations = [
  { tab: '홈', target: /님의 오늘/ },
  { tab: '탐색', target: /원서 & 미디어 서재 탐색/ },
  { tab: '복습', target: /복습 센터/ },
  { tab: '프로필', target: /프로필 & 학습 설정/ },
];
for (const { tab, target } of completionDestinations) {
  test(`mobile result navigation opens ${tab}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await blockSupabase(page);
    await seedAccount(page);
    await page.goto('/');
    await dismissOnboarding(page);
    await page.getByRole('button', { name: /퀴즈 풀기/ }).click();
    await expect.poll(() => isInLearningSession(page)).toBe(true);
    for (let i = 0; i < 10 && await isInLearningSession(page); i++) await answerCurrentQuestion(page);
    await expect(page.getByText('학습을 완주했어요')).toBeVisible();
    const nav = page.getByRole('navigation', { name: '주 메뉴', exact: true });
    await nav.getByRole('button', { name: new RegExp(tab) }).click();
    await expect(page.getByText('학습을 완주했어요')).toHaveCount(0);
    await expect(page.locator('main').getByRole('heading', { name: target }).first()).toBeVisible();
    await page.reload();
    await dismissOnboarding(page);
    await expect(page.getByText('학습을 완주했어요')).toHaveCount(0);
    expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).totalXp, accountKey('ws_user'))).toBeGreaterThan(0);
  });
}
test('desktop navigation leaves results and return-home action uses lemon theme', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await blockSupabase(page);
  await page.goto('/');
  await dismissOnboarding(page);
  await page.getByRole('button', { name: /퀴즈 풀기/ }).click();
  await expect.poll(() => isInLearningSession(page)).toBe(true);
  for (let i = 0; i < 10 && await isInLearningSession(page); i++) await answerCurrentQuestion(page);
  const home = page.getByRole('button', { name: /홈으로 돌아가기/ });
  await expect(home).toBeVisible();
  const palette = await home.evaluate(el => {
    const style = getComputedStyle(el);
    return { image: style.backgroundImage, color: style.backgroundColor };
  });
  expect(palette.image).toBe('none');
  expect(palette.color).toBe('rgb(255, 232, 92)');
  await page.getByRole('navigation', { name: '주 메뉴', exact: true }).getByRole('button', { name: /탐색/ }).click();
  await expect(page.getByText('학습을 완주했어요')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /원서 & 미디어 서재 탐색/ })).toBeVisible();
});

for (const correct of [true, false]) {
  test(`single review includes the final ${correct ? 'correct' : 'wrong'} answer in score and XP`, async ({ page }) => {
    await blockSupabase(page);
    const sentence = INITIAL_REVIEWS[0];
    await seedAccount(page, { reviews: [{ ...sentence, mastered: false, nextReviewAt: '2000-01-01T00:00:00.000Z' }] });
    await page.goto('/');
    await dismissOnboarding(page);
    await page.getByRole('navigation', { name: '주 메뉴', exact: true }).getByRole('button', { name: /복습/ }).click();
    await page.getByRole('button', { name: /오늘 복습 퀴즈 시작/ }).click();
    const options = page.getByTestId('answer-option');
    await (correct ? options.filter({ hasText: sentence.korean }) : options.filter({ hasNotText: sentence.korean }).first()).click();
    await page.getByRole('button', { name: /정답 확인하기/ }).click();
    await page.getByRole('button', { name: /결과 보기/ }).click();
    await expect(page.getByText(correct ? '100%' : '0%', { exact: true })).toBeVisible();
    await expect(page.getByText(correct ? '+55 XP' : '+45 XP', { exact: true })).toBeVisible();
    await expect(page.getByText(correct ? /^정답 제출 완료$/ : /^해설: /)).toHaveCount(1);
    await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).totalXp, accountKey('ws_user'))).toBe(correct ? 55 : 45);
  });
}

test('same-day replay keeps sentence count and streak after reload', async ({ page }) => {
  await blockSupabase(page);
  const state = await seedAccount(page);
  await page.goto('/');
  let firstXp = 0;
  for (let round = 1; round <= 2; round++) {
    await dismissOnboarding(page);
    await page.getByRole('button', { name: /퀴즈 풀기/ }).click();
    for (let i = 0; i < 4; i++) await answerCurrentQuestion(page);
    await expect(page.getByText('학습을 완주했어요')).toBeVisible();
    await expect.poll(() => state.snapshot.user.totalXp).toBeGreaterThan(round === 1 ? 0 : firstXp);
    expect(state.snapshot.workProgress['happy-prince']).toBe(4);
    expect(state.snapshot.user.streakDays).toBe(1);
    if (round === 1) {
      firstXp = state.snapshot.user.totalXp;
      await page.reload();
    }
  }
});
