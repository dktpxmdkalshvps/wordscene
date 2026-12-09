import { test, expect } from '@playwright/test';
import { answerCurrentQuestion, seedAccount, accountKey, blockSupabase, dismissOnboarding, isInLearningSession } from './helpers';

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
    await expect(page.getByRole('region', { name: '학습 기록 로그인 안내' })).toBeVisible();
    await expect(page.getByText('나의 문장 정원', { exact: true })).toHaveCount(0);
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
    await page.getByRole('navigation', { name: '주 메뉴', exact: true }).getByRole('button', { name: /탐색/ }).click();
    await expect(visibleLogo).toBeVisible();
    await visibleLogo.click();
    await expect(page.getByRole('heading', { name: /오늘의 문장 학습/ })).toBeVisible();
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
  const account = await seedAccount(page);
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
  await expect.poll(() => page.evaluate(key => localStorage.getItem(key), accountKey('ws_account_dirty'))).toBeNull();
  account.snapshot.daily.date = '2000-01-01';
  await page.reload();
  await dismissOnboarding(page);
  await expect(progress).toHaveText('0/ 3');
});

test('onboarding advances every two seconds, loops, and manual choice restarts the timer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const now = new Date('2026-12-01T00:00:00Z');
  await page.clock.install({ time: now });
  // install() starts a running clock; pause in the future, never at a time already elapsed.
  await page.clock.pauseAt(new Date(now.getTime() + 60_000));
  await blockSupabase(page);
  await page.goto('/');
  const title = page.locator('#entry-title');
  await expect(title).toContainText('하루 5분');
  // Anchor the timer to a visible user action after asynchronous Auth initialization.
  await page.getByRole('button', { name: '자동 넘김 일시정지' }).click();
  await page.getByRole('button', { name: '자동 넘김 재생' }).click();
  await expect(page.getByRole('button', { name: '자동 넘김 일시정지' })).toBeVisible();
  await page.clock.runFor(1999);
  await expect(title).toContainText('하루 5분');
  await page.clock.runFor(1);
  await expect(title).toContainText('큰 변화로');
  await page.clock.runFor(2000);
  await expect(title).toContainText('나만의 정원');
  await page.clock.runFor(2000);
  await expect(title).toContainText('하루 5분');
  await page.clock.runFor(1500);
  await page.getByRole('button', { name: '소개 1 보기' }).click();
  await page.clock.runFor(1000);
  await expect(title).toContainText('하루 5분');
  await page.clock.runFor(1000);
  await expect(title).toContainText('큰 변화로');
  await page.getByRole('button', { name: '자동 넘김 일시정지' }).click();
  await page.clock.runFor(6000);
  await expect(title).toContainText('큰 변화로');
  await page.getByRole('button', { name: '자동 넘김 재생' }).click();
  await page.clock.runFor(2000);
  await expect(title).toContainText('나만의 정원');
});

test('mobile swipes follow direction while vertical drags and cancelled touches do not navigate', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await blockSupabase(page);
  await page.goto('/');
  await page.getByRole('button', { name: '자동 넘김 일시정지' }).click();
  const swipe = async (dx: number, dy = 0, cancel = false) => {
    await page.locator('.reference-slide-art:visible').evaluate((el, { dx, dy, cancel }) => {
      const point = (x: number, y: number) => new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
      const start = point(220, 300), end = point(220+dx,300+dy);
      el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [start], changedTouches: [start] }));
      el.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, touches: [end], changedTouches: [end] }));
      el.dispatchEvent(new TouchEvent(cancel ? 'touchcancel' : 'touchend', { bubbles: true, touches: [], changedTouches: [end] }));
    }, { dx, dy, cancel });
  };
  await swipe(-130);
  await expect(page.locator('#entry-title')).toContainText('큰 변화로');
  await expect(page.locator('.reference-onboarding')).toHaveClass(/reference-direction-next/);
  await swipe(130);
  await expect(page.locator('#entry-title')).toContainText('하루 5분');
  await expect(page.locator('.reference-onboarding')).toHaveClass(/reference-direction-prev/);
  await swipe(-10, 150);
  await expect(page.locator('#entry-title')).toContainText('하루 5분');
  await swipe(-20);
  await expect(page.locator('#entry-title')).toContainText('하루 5분');
  await swipe(-130, 0, true);
  await expect(page.locator('#entry-title')).toContainText('하루 5분');
  await swipe(130);
  await expect(page.locator('#entry-title')).toContainText('나만의 정원');
});

test('short mobile onboarding keeps the primary button in place across slides', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await blockSupabase(page);
  await page.goto('/');
  await page.getByRole('button', { name: '자동 넘김 일시정지' }).click();
  const button = page.locator('.reference-onboarding-actions > .lemon-button');
  const top = () => button.evaluate(el => el.getBoundingClientRect().top + window.scrollY);
  const firstTop = await top();
  for (const slide of [2, 3]) {
    await page.getByRole('button', { name: `소개 ${slide} 보기` }).click();
    await expect.poll(top).toBeCloseTo(firstTop, 0);
  }
});
