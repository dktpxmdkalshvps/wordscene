import { expect, test, type Page } from '@playwright/test';
import { blockSupabase, dismissOnboarding } from './helpers';
import type { AccountProgress } from '../src/lib/accountProgress';
import { INITIAL_REVIEWS } from '../src/data/mockData';

const stamp = '2026-12-14T00:00:00+00:00';
const userId = '11111111-1111-4111-8111-111111111111';
const profile = { name: '계정 사용자', level: 1, levelTitle: '첫 문장', totalXp: 200, streakDays: 3, targetDailyMinutes: 10, selectedLanguage: '영어', soundEnabled: true, speechRate: 0.9 };
const remote: AccountProgress = { user: profile, workProgress: {}, reviews: [], saved: [], daily: { date: '2000-01-01', reading: false, quiz: false, review: false }, completion: null };
const mockUser = { id: userId, aud: 'authenticated', role: 'authenticated', email: 'learner@example.test', app_metadata: { provider: 'google', providers: ['google'] }, user_metadata: { full_name: '계정 사용자' }, created_at: '2026-01-01T00:00:00Z' };
const token = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify({ sub: userId, aud: 'authenticated', role: 'authenticated', exp: 4102444800 })).toString('base64url')}.dGVzdA`;

const seedSession = async (page: Page, importGuest = false) => {
  await page.addInitScript(({ user, token, importGuest, profile, review }) => {
    if (sessionStorage.getItem('ws_test_seeded')) return;
    sessionStorage.setItem('ws_test_seeded', 'yes');
    localStorage.setItem('sb-wordscene-e2e-auth-token', JSON.stringify({ access_token: token, refresh_token: 'test-refresh-token', expires_at: 4102444800, expires_in: 3600, token_type: 'bearer', user }));
    localStorage.setItem('ws_user', JSON.stringify({ ...profile, name: '체험 사용자', totalXp: 300 }));
    localStorage.setItem('ws_reviews', JSON.stringify([review]));
    if (importGuest) sessionStorage.setItem('ws_pending_guest_import', 'yes');
  }, { user: mockUser, token, importGuest, profile, review: INITIAL_REVIEWS[0] });
  await blockSupabase(page);
  await page.route('**/auth/v1/user', route => route.fulfill({ json: mockUser }));
};
const openProfile = async (page: Page) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await dismissOnboarding(page);
  await page.getByRole('navigation', { name: '주 메뉴', exact: true }).getByRole('button', { name: /프로필/ }).click();
};

test('Google OAuth uses PKCE and opens the learning home after callback', async ({ page }) => {
  await blockSupabase(page);
  await page.route('**/auth/v1/authorize?**', route => route.fulfill({ contentType: 'text/html', body: '<p>Mock Google authorization</p>' }));
  await page.goto('/');
  await openProfile(page);
  await page.getByRole('button', { name: 'Google로 계속하기' }).click();
  await expect(page).toHaveURL(/\/auth\/v1\/authorize\?/);
  const target = new URL(page.url());
  expect(target.searchParams.get('provider')).toBe('google');
  expect(target.searchParams.get('redirect_to')).toBe('http://localhost:3000/');
  expect(target.searchParams.get('code_challenge_method')).toBe('s256');
  expect(target.searchParams.get('code_challenge')).toBeTruthy();

  await page.route('**/auth/v1/token?grant_type=pkce', route => route.fulfill({
    json: { access_token: token, refresh_token: 'test-refresh-token', expires_in: 3600, token_type: 'bearer', user: mockUser },
  }));
  await page.route('**/rest/v1/user_progress**', route => route.fulfill({ json: { updated_at: stamp, snapshot: remote } }));
  await page.goto('/?code=test-google-code');
  await expect(page.getByRole('region', { name: '오늘의 학습', exact: true })).toBeVisible();
  await expect(page.locator('#entry-title')).toHaveCount(0);
  await page.getByRole('navigation', { name: '주 메뉴', exact: true }).getByRole('button', { name: /프로필/ }).click();
  await expect(page.getByRole('region', { name: '로그인 계정' })).toContainText('learner@example.test');
});

test('restores the account without importing unrelated guest records, then isolates logout', async ({ page }) => {
  await seedSession(page);
  const writes: unknown[] = [];
  await page.route('**/rest/v1/user_progress**', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { updated_at: stamp, snapshot: remote } });
    writes.push(route.request().postDataJSON());
    return route.fulfill({ json: [{ updated_at: stamp }] });
  });
  await page.route('**/auth/v1/logout**', route => route.fulfill({ status: 204 }));
  await page.goto('/');
  await openProfile(page);
  await expect(page.getByRole('region', { name: '로그인 계정' })).toContainText('learner@example.test');
  await expect(page.getByRole('button', { name: '계정의 학습 기록 초기화' })).toBeVisible();
  await expect(page.getByText(/레벨 1 · 200 XP/)).toBeVisible();
  await expect.poll(() => writes.length).toBeGreaterThan(0);
  await page.getByRole('button', { name: '로그아웃', exact: true }).click();
  await openProfile(page);
  await expect(page.getByRole('region', { name: '로그인 계정' })).not.toContainText('learner@example.test');
  await expect(page.getByRole('button', { name: 'Google로 계속하기' })).toBeVisible();
  await expect(page.getByText(/레벨 1 ·/)).toHaveCount(0);
  await expect(page.getByText('개인 프로필과 학습 설정은 로그인 후 확인할 수 있어요.')).toBeVisible();
});

test('imports guest records once and only clears them after successful account save', async ({ page }) => {
  await seedSession(page, true);
  await page.addInitScript(snapshot => {
    if (!sessionStorage.getItem('ws_visit_payload_seeded')) {
      sessionStorage.setItem('ws_visit_payload_seeded', 'yes');
      sessionStorage.setItem('ws_pending_guest_snapshot', JSON.stringify(snapshot));
    }
  }, { ...remote, user: { ...profile, totalXp: 450 } });
  const saved: { snapshot: AccountProgress | null } = { snapshot: null };
  await page.route('**/rest/v1/user_progress**', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { updated_at: stamp, snapshot: saved.snapshot ?? remote } });
    const body = route.request().postDataJSON();
    expect(new URL(route.request().url()).searchParams.get('user_id')).toBe('eq.' + userId);
    expect(route.request().headers().authorization).toBe(`Bearer ${token}`);
    saved.snapshot = body.snapshot;
    return route.fulfill({ json: [{ updated_at: stamp }] });
  });
  await page.goto('/');
  await openProfile(page);
  await expect(page.getByText(/레벨 1 · 450 XP/)).toBeVisible();
  expect(saved.snapshot?.reviews).toHaveLength(1);
  expect(await page.evaluate(() => sessionStorage.getItem('ws_pending_guest_import'))).toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem('ws_pending_guest_snapshot'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('ws_reviews'))).toBeNull();
  await page.reload();
  await openProfile(page);
  await expect(page.getByText(/레벨 1 · 450 XP/)).toBeVisible();
  expect(saved.snapshot?.reviews).toHaveLength(1);
});

test('failed account read never writes an empty snapshot', async ({ page }) => {
  await seedSession(page);
  let writes = 0;
  await page.route('**/rest/v1/user_progress**', route => {
    if (route.request().method() !== 'GET') writes++;
    return route.fulfill({ status: 403, json: { message: 'denied' } });
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: '다시 연결' })).toBeVisible();
  expect(writes).toBe(0);
});

test('failed import retains guest data for retry', async ({ page }) => {
  await seedSession(page, true);
  await page.route('**/rest/v1/user_progress**', route => route.request().method() === 'GET'
    ? route.fulfill({ json: { updated_at: stamp, snapshot: remote } })
    : route.fulfill({ status: 403, json: { message: 'denied' } }));
  await page.goto('/');
  await expect(page.getByRole('button', { name: '다시 연결' })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ws_reviews')!))).toHaveLength(1);
  expect(await page.evaluate(() => sessionStorage.getItem('ws_pending_guest_import'))).toBe(userId);
});

test('failed save preserves a deletion across reload and retries without reviving it', async ({ page }) => {
  await seedSession(page);
  let allowSave = false;
  const saved: { snapshot: AccountProgress | null } = { snapshot: null };
  await page.route('**/rest/v1/user_progress**', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { updated_at: stamp, snapshot: { ...remote, reviews: [INITIAL_REVIEWS[0]] } } });
    if (!allowSave) return route.fulfill({ status: 403, json: { message: 'denied' } });
    saved.snapshot = route.request().postDataJSON().snapshot;
    return route.fulfill({ json: [{ updated_at: stamp }] });
  });
  await page.goto('/');
  await openProfile(page);
  await page.getByRole('navigation', { name: '주 메뉴', exact: true }).getByRole('button', { name: /복습/ }).click();
  await page.getByRole('button', { name: /숙련 완료 처리/ }).click();
  await expect(page.getByRole('alert')).toContainText('계정에 저장하지 못했어요');
  await page.reload();
  await openProfile(page);
  await page.getByRole('navigation', { name: '주 메뉴', exact: true }).getByRole('button', { name: /복습/ }).click();
  await expect(page.getByText(INITIAL_REVIEWS[0].english, { exact: true })).toHaveCount(0);
  await expect(page.getByRole('alert')).toContainText('계정에 저장하지 못했어요');
  allowSave = true;
  await page.getByRole('button', { name: '다시 연결' }).click();
  await expect.poll(() => saved.snapshot?.reviews).toEqual([]);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('stale device cannot replace newer XP and can reconcile explicitly', async ({ page }) => {
  await seedSession(page);
  const newer = '2026-12-14T01:00:00+00:00';
  let conflict = false;
  let xp = 0;
  await page.route('**/rest/v1/user_progress**', route => {
    const req = route.request();
    if (req.method() === 'GET') return route.fulfill({ json: {
      updated_at: conflict ? newer : stamp,
      snapshot: conflict ? { ...remote, user: { ...profile, totalXp: 300 } } : remote,
    } });
    expect(req.method()).toBe('PATCH');
    const params = new URL(req.url()).searchParams;
    expect(params.get('updated_at')).toBe('eq.' + (conflict ? newer : stamp));
    if (!conflict) {
      conflict = true;
      return route.fulfill({ json: [] });
    }
    xp = req.postDataJSON().snapshot.user.totalXp;
    return route.fulfill({ json: [{ updated_at: newer }] });
  });
  await page.goto('/');
  await openProfile(page);
  await expect(page.getByRole('alert')).toContainText('다른 기기');
  expect(xp).toBe(0);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '기록 합치기' }).click();
  await expect.poll(() => xp).toBe(300);
});
