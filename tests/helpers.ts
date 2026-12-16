import { expect, Page } from '@playwright/test';
import type { AccountProgress } from '../src/lib/accountProgress';

export const TEST_ACCOUNT_ID = '33333333-3333-4333-8333-333333333333';
export const accountKey = (key: string) => `ws_account:${TEST_ACCOUNT_ID}:${key}`;
export const seedAccount = async (page: Page, initial: Partial<AccountProgress> = {}) => {
  const state = { snapshot: {
    user: { name: '학습자', level: 1, levelTitle: '첫 문장', totalXp: 0, streakDays: 0, targetDailyMinutes: 10, selectedLanguage: '영어', soundEnabled: true, speechRate: 0.9 },
    workProgress: {}, reviews: [], saved: [], daily: { date: '2000-01-01', reading: false, quiz: false, review: false }, completion: null,
    ...initial,
  } as AccountProgress };
  const user = { id: TEST_ACCOUNT_ID, aud: 'authenticated', role: 'authenticated', email: 'test@example.test', user_metadata: {}, app_metadata: { provider: 'google' }, created_at: '2026-01-01T00:00:00Z' };
  const token = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify({ sub: user.id, exp: 4102444800, role: 'authenticated' })).toString('base64url')}.dGVzdA`;
  await page.addInitScript(({ user, token }) => {
    if (sessionStorage.getItem('ws_account_test_seeded')) return;
    sessionStorage.setItem('ws_account_test_seeded', 'yes');
    localStorage.setItem('sb-wordscene-e2e-auth-token', JSON.stringify({ access_token: token, refresh_token: 'test-refresh', token_type: 'bearer', expires_at: 4102444800, expires_in: 3600, user }));
  }, { user, token });
  await page.route('**/auth/v1/user', route => route.fulfill({ json: user }));
  let revision = Date.UTC(2026, 0, 1);
  await page.route('**/rest/v1/user_progress**', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { snapshot: state.snapshot, updated_at: new Date(revision).toISOString() } });
    if (route.request().method() === 'DELETE') return route.fulfill({ json: [{ user_id: TEST_ACCOUNT_ID }] });
    state.snapshot = route.request().postDataJSON().snapshot;
    return route.fulfill({ json: [{ updated_at: new Date(++revision).toISOString() }] });
  });
  return state;
};

export const dismissOnboarding = async (page: Page) => {
  const cta = page.getByRole('button', { name: '학습 홈으로 바로 가기', exact: true });
  await cta.click();
};

// Blocking every Supabase host makes local-fallback content deterministic
// (always INITIAL_WORKS / HAPPY_PRINCE_QUESTIONS from mockData.ts) so tests
// don't depend on whatever's currently curated in the live database.
export const blockSupabase = async (page: Page) => {
  await page.route('**://*.supabase.co/**', route => route.abort());
};

// Select only answer controls; never depend on unrelated buttons or animation timing.
export const answerCurrentQuestion = async (page: Page) => {
  const check = page.getByRole('button', { name: /정답 확인하기/ });
  await expect(check).toBeVisible();
  const words = page.getByTestId('word-option');
  if (await words.count()) {
    // Each occurrence is a separate choice, including repeated words.
    for (let i = 0; i < await words.count(); i += 1) {
      await words.nth(i).click();
    }
  } else {
    await page.getByTestId('answer-option').first().click();
  }
  await expect(check).toBeEnabled();
  await check.click();
  const next = page.getByRole('button', { name: /다음 문제로 이동|결과 보기/ });
  await expect(next).toBeEnabled();
  await next.click();
};

export const isInLearningSession = (page: Page) => page.locator('header').filter({ hasText: '문장' }).isVisible().catch(() => false);
