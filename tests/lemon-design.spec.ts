import { test, expect } from '@playwright/test';
import { blockSupabase, dismissOnboarding } from './helpers';

for (const width of [360, 1280]) {
  test(`lemon landing and empty garden at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await blockSupabase(page);
    await page.goto('/');
    await expect(page.locator('#entry-title')).toBeVisible();
    await page.locator('#garden').scrollIntoViewIfNeeded();
    await expect(page.locator('#garden h2')).toBeVisible();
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
    await page.getByRole('button', { name: '탐색', exact: true }).click();
    await expect(visibleLogo).toBeVisible();
    await visibleLogo.click();
    await expect(page.getByRole('heading', { name: /님의 오늘/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
