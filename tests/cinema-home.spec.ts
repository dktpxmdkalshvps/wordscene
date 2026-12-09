import { test, expect, Page } from '@playwright/test';
import { answerCurrentQuestion, dismissOnboarding, seedAccount } from './helpers';

async function catalog(page: Page, options: { books?: 'empty' | 'error'; movies?: 'empty' | 'error'; brokenImage?: boolean } = {}) {
  await page.route('**/*', route => {
    if (route.request().resourceType() === 'image' && !route.request().url().includes('/mascots/')) {
      return options.brokenImage ? route.abort() : route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"/>' });
    }
    return route.fallback();
  });
  await page.route('**://*.supabase.co/**', route => {
    const path = new URL(route.request().url()).pathname;
    let body: unknown = [];
    let status = 200;
    if (path.endsWith('/works') || path.endsWith('/book_contents')) {
      status = options.books === 'error' ? 503 : 200;
      if (!options.books) body = path.endsWith('/works') ? [{ id: 'BOOK_HP_1888', title: 'The Happy Prince', author: 'Oscar Wilde', sort_order: 1 }] : [{ candidate_id: 'book-1', work_id: 'BOOK_HP_1888', original_text: 'High above the city stood a statue.', translation_ko: '도시 위에 동상이 있었다.', learning_focus: [], difficulty: 'Beginner', selection_score: 90 }];
    }
    if (path.endsWith('/movie_quotes_ko_en')) {
      status = options.movies === 'error' ? 503 : 200;
      if (!options.movies) body = Array.from({ length: 9 }, (_, i) => ({ id: i + 1, movie_title: `테스트 영화 ${i + 1}`, quote_no: '1', original_ko: '오늘은 새로운 날이야.', translation_en: 'Today is a new day.', notes: '가상 테스트 콘텐츠' }));
    }
    return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  });
}
async function exploreMovies(page: Page) {
  await page.goto('/');
  await dismissOnboarding(page);
  await page.getByRole('navigation', { name: '주 메뉴', exact: true }).getByRole('button', { name: /탐색/ }).click();
  await page.getByRole('button', { name: '🎬 영화 명대사', exact: true }).click();
}

for (const [width, columns] of [[1280, 3], [360, 2]]) {
  test(`explore movies retain grid filters details and learning at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await catalog(page);
    await seedAccount(page);
    await exploreMovies(page);
    const gallery = page.locator('.lemon-explore-movies');
    await expect(gallery.locator('.lemon-movie-choice')).toHaveCount(9);
    await expect.poll(() => gallery.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(columns);
    await expect.poll(() => gallery.locator('img').first().evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await page.getByPlaceholder('작품명, 작가, 키워드를 검색해보세요...').fill('테스트 영화 9');
    await expect(gallery.locator('.lemon-movie-choice')).toHaveCount(1);
    await page.getByRole('button', { name: '고급', exact: true }).click();
    await expect(page.getByText('검색 결과가 없습니다.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '중급', exact: true }).click();
    await page.getByRole('button', { name: '테스트 영화 9 작품 상세', exact: true }).click();
    await expect(page.getByRole('heading', { name: '테스트 영화 9', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '닫기', exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await gallery.locator('.lemon-movie-choice').click();
    await expect(page.locator('main')).toContainText('테스트 영화 9');
    await answerCurrentQuestion(page);
    await expect(page.getByText('학습을 완주했어요')).toBeVisible();
    await page.getByRole('button', { name: /홈으로 돌아가기/ }).click();
    await expect(page.locator('.lemon-flower')).toContainText('테스트 영화 9');
  });
}
for (const books of ['empty', 'error'] as const) {
  test(`movies remain available when books are ${books}`, async ({ page }) => {
    await catalog(page, { books });
    await exploreMovies(page);
    await expect(page.locator('.lemon-explore-movies .lemon-movie-choice')).toHaveCount(9);
    await page.locator('.lemon-explore-movies .lemon-movie-choice').first().click();
    await expect(page.locator('main')).toContainText('테스트 영화 1');
  });
}
for (const movies of ['empty', 'error'] as const) {
  test(`movie ${movies} state is clear in exploration`, async ({ page }) => {
    await catalog(page, { movies });
    await exploreMovies(page);
    await expect(page.getByRole('status')).toContainText(movies === 'empty' ? '현재 공개된 영화 콘텐츠가 없어요' : '영화 콘텐츠를 불러오지 못했어요');
    await expect(page.locator('.lemon-explore-movies .lemon-movie-choice')).toHaveCount(0);
    await page.getByRole('button', { name: '📖 클래식 도서', exact: true }).click();
    await expect(page.locator('main')).toContainText('행복한 왕자');
  });
}
test('broken movie artwork still allows learning', async ({ page }) => {
  await catalog(page, { brokenImage: true });
  await exploreMovies(page);
  await expect(page.locator('.lemon-explore-movies').getByRole('img', { name: '테스트 영화 1 이미지 준비 중', exact: true })).toBeVisible();
  await page.locator('.lemon-explore-movies .lemon-movie-choice').first().click();
  await expect(page.locator('main')).toContainText('테스트 영화 1');
});
