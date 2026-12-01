import { test, expect } from '@playwright/test';
import { answerCurrentQuestion, blockSupabase, dismissOnboarding, isInLearningSession } from './helpers';

for (const width of [360, 1280]) {
  test(`lemon landing and empty garden at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await blockSupabase(page);
    await page.goto('/');
    await expect(page.locator('#entry-title')).toBeVisible();
    await page.getByRole('button', { name: '소개 3 보기' }).click();
    await expect(page.locator('#entry-title')).toContainText('나만의 정원');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('#top').scrollIntoViewIfNeeded();
    await dismissOnboarding(page);
    await expect(page.getByText('첫 문장을 심어주세요')).toBeVisible();
    await expect(page.locator('.lemon-flower')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect.poll(() => page.locator('.lemon-lumi').first().evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  });
}

for (const width of [360, 1280]) {
  test(`shared landing brand and uncluttered home at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await blockSupabase(page);
    await page.goto('/');
    const landingBrand = await page.locator('.lemon-nav [data-testid="brand-logo"]').textContent();
    await dismissOnboarding(page);
    const visibleLogo = page.getByRole('button', { name: 'WordScene 홈으로', exact: true });
    await expect(visibleLogo).toBeVisible();
    await expect(visibleLogo.getByTestId('brand-logo')).toHaveText(landingBrand!);
    await expect(page.getByRole('group', { name: '학습 콘텐츠 선택' })).toHaveCount(0);
    await expect(page.locator('header button[title="연속 학습 기록 보기"]')).toHaveCount(0);
    await expect(page.locator('header button[title="경험치 및 레벨 보기"]')).toHaveCount(0);
    await expect(page.locator('aside')).not.toContainText('XP');
    await page.getByRole('button', { name: /탐색/ }).click();
    await expect(visibleLogo).toBeVisible();
    await visibleLogo.click();
    await expect(page.getByRole('heading', { name: /님의 오늘/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}


test('three onboarding pages follow the reference and enter home', async ({ page }) => {
  await blockSupabase(page);
  await page.goto('/');
  await expect(page.locator('#entry-title')).toHaveText('하루 5분, 한 문장씩');
  await page.getByRole('button', { name: '루미와 시작하기', exact: true }).click();
  await expect(page.locator('#entry-title')).toContainText('큰 변화로');
  await page.getByRole('button', { name: '첫 문장 만나보기', exact: true }).click();
  await expect(page.locator('#entry-title')).toContainText('나만의 정원');
  await page.getByRole('button', { name: '나의 학습 시작하기', exact: true }).click();
  await expect(page.getByRole('region', { name: '오늘의 학습', exact: true })).toBeVisible();
});

test('daily card counts only completed reading quiz and review, persists and resets by date', async ({ page }) => {
  await blockSupabase(page);
  await page.goto('/');
  await dismissOnboarding(page);
  const progress = page.locator('.reference-daily-count');
  await expect(progress).toHaveText('0/ 3');
  await page.getByRole('button', { name: /문장 읽기/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: '닫기', exact: true }).click();
  await expect(progress).toHaveText('0/ 3');
  await page.getByRole('button', { name: /문장 읽기/ }).click();
  await page.getByRole('button', { name: '읽었어요', exact: true }).click();
  await expect(progress).toHaveText('1/ 3');
  await page.reload();
  await dismissOnboarding(page);
  await expect(progress).toHaveText('1/ 3');
  await page.getByRole('button', { name: /퀴즈 풀기/ }).click();
  await expect.poll(() => isInLearningSession(page)).toBe(true);
  for (let i=0;i<10 && await isInLearningSession(page);i++) await answerCurrentQuestion(page);
  await page.getByRole('button', { name: /홈으로 돌아가기/ }).click();
  await expect(progress).toHaveText('2/ 3');
  await page.getByRole('button', { name: /표현 복습/ }).click();
  await expect.poll(() => isInLearningSession(page)).toBe(true);
  for (let i=0;i<20 && await isInLearningSession(page);i++) await answerCurrentQuestion(page);
  await page.getByRole('button', { name: /홈으로 돌아가기/ }).click();
  await expect(progress).toHaveText('3/ 3');
  await page.evaluate(() => { const v=JSON.parse(localStorage.getItem('ws_daily_learning')!);v.date='2000-01-01';localStorage.setItem('ws_daily_learning',JSON.stringify(v)); });
  await page.reload();
  await dismissOnboarding(page);
  await expect(progress).toHaveText('0/ 3');
});
