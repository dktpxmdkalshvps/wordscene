import { test, expect } from '@playwright/test';
import { answerCurrentQuestion, dismissOnboarding } from './helpers';

test('home movie selection opens a movie lesson and completion updates its garden', async ({ page }) => {
  await page.route('**/*', route => {
    if (route.request().resourceType() === 'image' && !route.request().url().includes('/mascots/')) {
      return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#eee4a1"/></svg>' });
    }
    return route.fallback();
  });
  await page.route('**://*.supabase.co/**', async route => {
    const path = new URL(route.request().url()).pathname;
    let body: unknown = [];
    if (path.endsWith('/works')) body = [{ id: 'BOOK_HP_1888', title: 'The Happy Prince', author: 'Oscar Wilde', sort_order: 1 }];
    if (path.endsWith('/book_contents')) body = [{ candidate_id: 'book-1', work_id: 'BOOK_HP_1888', original_text: 'High above the city stood a statue.', translation_ko: '도시 위에 동상이 있었다.', learning_focus: [], difficulty: 'Beginner', selection_score: 90 }];
    if (path.endsWith('/movie_quotes_ko_en')) body = [{ id: 1, movie_title: '테스트 영화', quote_no: '1', original_ko: '오늘은 새로운 날이야.', translation_en: 'Today is a new day.', notes: '테스트 전용 가상 영화와 대사' }];
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await page.goto('/');
  await dismissOnboarding(page);
  await page.getByRole('button', { name: '🎬 영화 명대사', exact: true }).click();
  const movies = page.getByRole('region', { name: '영화 명대사 작품' });
  await expect(movies).toContainText('테스트 영화');
  const cover = movies.getByRole('img', { name: '테스트 영화 이미지', exact: true });
  await expect(cover).toBeVisible();
  await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByRole('heading', { name: '오늘의 영화 대사' })).toBeVisible();
  await movies.getByRole('button', { name: /테스트 영화/ }).click();
  await expect(page.locator('main')).toContainText('테스트 영화');
  await expect(page.locator('main')).toContainText('Today');
  await answerCurrentQuestion(page);
  await expect(page.getByText('학습을 완주했어요')).toBeVisible();
  await page.getByRole('button', { name: /홈으로 돌아가기/ }).click();
  await expect(page.locator('.lemon-flower')).toContainText('테스트 영화');
});

test('unavailable movies never start a book lesson in their place', async ({ page }) => {
  await page.route('**://*.supabase.co/**', route => route.abort());
  await page.goto('/');
  await dismissOnboarding(page);
  await page.getByRole('button', { name: '🎬 영화 명대사', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('영화 콘텐츠를 불러오지 못했어요');
  await expect(page.getByRole('button', { name: /영화 학습 시작하기/ })).toBeDisabled();
  await page.getByRole('button', { name: '📖 원서 학습', exact: true }).click();
  await expect(page.getByRole('button', { name: /오늘의 학습 시작하기/ }).first()).toBeEnabled();
});

for (const bookFailure of ['empty', 'error']) {
  test(`movies remain available when books are ${bookFailure}`, async ({ page }) => {
    await page.route('**://*.supabase.co/**', async route => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith('/works') || path.endsWith('/book_contents')) {
        await route.fulfill({ status: bookFailure === 'error' ? 503 : 200, contentType: 'application/json', body: '[]' });
        return;
      }
      const body = path.endsWith('/movie_quotes_ko_en') ? [{ id: 1, movie_title: '독립 조회 영화', quote_no: '1', original_ko: '오늘은 새로운 날이야.', translation_en: 'Today is a new day.', notes: '가상 테스트 콘텐츠' }] : [];
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    });
    await page.goto('/');
    await dismissOnboarding(page);
    await page.getByRole('button', { name: '🎬 영화 명대사', exact: true }).click();
    const movies = page.getByRole('region', { name: '영화 명대사 작품' });
    await expect(movies).toContainText('독립 조회 영화');
    await movies.getByRole('button', { name: /독립 조회 영화/ }).click();
    await expect(page.locator('main')).toContainText('독립 조회 영화');
  });
}

test('successful empty movie query is distinguished from connection failure', async ({ page }) => {
  await page.route('**://*.supabase.co/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.goto('/');
  await dismissOnboarding(page);
  await page.getByRole('button', { name: '🎬 영화 명대사', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('현재 공개된 영화 콘텐츠가 없어요');
  await expect(page.getByRole('button', { name: /다시 불러오기/ })).toHaveCount(0);
});

test('broken movie image keeps a labelled fallback and clickable learning card', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 850 });
  await page.route('**/*', route => {
    if (route.request().resourceType() === 'image' && !route.request().url().includes('/mascots/')) return route.abort();
    return route.fallback();
  });
  await page.route('**://*.supabase.co/**', route => {
    const path = new URL(route.request().url()).pathname;
    const body = path.endsWith('/movie_quotes_ko_en') ? [{ id: 1, movie_title: '이미지 오류 영화', quote_no: '1', original_ko: '오늘은 새로운 날이야.', translation_en: 'Today is a new day.', notes: '가상 테스트 콘텐츠' }] : [];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await page.goto('/');
  await dismissOnboarding(page);
  await page.getByRole('button', { name: '🎬 영화 명대사', exact: true }).click();
  const movies = page.getByRole('region', { name: '영화 명대사 작품' });
  await expect(movies.getByRole('img', { name: '이미지 오류 영화 이미지 준비 중', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await movies.getByRole('button', { name: /이미지 오류 영화/ }).click();
  await expect(page.locator('main')).toContainText('이미지 오류 영화');
});

for (const [width, columns] of [[1280, 3], [360, 2]]) {
  test(`nine movie cards use ${columns} columns at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route('**/*', route => {
      if (route.request().resourceType() === 'image' && !route.request().url().includes('/mascots/')) {
        return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"/>' });
      }
      return route.fallback();
    });
    await page.route('**://*.supabase.co/**', route => {
      const path = new URL(route.request().url()).pathname;
      const body = path.endsWith('/movie_quotes_ko_en') ? Array.from({ length: 9 }, (_, i) => ({ id: i + 1, movie_title: `테스트 영화 ${i + 1}`, quote_no: '1', original_ko: '오늘은 새로운 날이야.', translation_en: 'Today is a new day.', notes: '가상 테스트 콘텐츠' })) : [];
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    });
    await page.goto('/');
    await dismissOnboarding(page);
    await page.getByRole('button', { name: '🎬 영화 명대사', exact: true }).click();
    const cards = page.locator('.lemon-movie-list .lemon-movie-choice');
    await expect(cards).toHaveCount(9);
    await expect.poll(() => page.locator('.lemon-movie-list').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(columns);
    const boxes = await cards.evaluateAll(els => els.map(el => ({ y: Math.round(el.getBoundingClientRect().top), width: el.getBoundingClientRect().width })));
    expect(new Set(boxes.map(box => box.y)).size).toBe(Math.ceil(9 / columns));
    expect(boxes.every(box => box.width > 0)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole('button', { name: '전체 작품 →', exact: true }).click();
    await page.getByRole('button', { name: '🎬 영화 명대사', exact: true }).click();
    const gallery = page.locator('.lemon-explore-movies');
    await expect(gallery.locator('.lemon-movie-choice')).toHaveCount(9);
    await expect.poll(() => gallery.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(columns);
    const search = page.getByPlaceholder('작품명, 작가, 키워드를 검색해보세요...');
    await search.fill('테스트 영화 9');
    await expect(gallery.locator('.lemon-movie-choice')).toHaveCount(1);
    await page.getByRole('button', { name: '고급', exact: true }).click();
    await expect(page.getByText('검색 결과가 없습니다.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '중급', exact: true }).click();
    await expect(gallery.locator('.lemon-movie-choice')).toHaveCount(1);
    await page.getByRole('button', { name: '테스트 영화 9 작품 상세', exact: true }).click();
    await expect(page.getByRole('heading', { name: '테스트 영화 9', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '닫기', exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await gallery.locator('.lemon-movie-choice').first().click();
    await expect(page.locator('main')).toContainText('테스트 영화 9');
  });
}
