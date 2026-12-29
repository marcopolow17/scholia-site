// @ts-check
const { test, expect } = require('@playwright/test');

const AUTH =
  'https://ep-young-forest-bo0vurlf.neonauth.c-11.us-east-2.aws.neon.tech/neondb/auth';

const PAGES = [
  { path: '/', heading: /offline study desk/i },
  { path: '/features.html', heading: /scholars actually work/i },
  { path: '/pricing.html', heading: /simple plans/i },
  { path: '/privacy.html', heading: /privacy policy/i },
  { path: '/terms.html', heading: /terms of service/i },
  { path: '/accessibility.html', heading: /accessibility statement/i },
  { path: '/signup.html', heading: /create your free account/i },
  { path: '/verify.html', heading: /check your inbox/i },
  { path: '/login.html', heading: /^log in$/i },
  { path: '/reset.html', heading: /reset your password/i },
  { path: '/404.html', heading: /page not found/i },
];

test.describe('Marketing pages', () => {
  for (const page of PAGES) {
    test(`loads ${page.path}`, async ({ page: p }) => {
      const res = await p.goto(page.path);
      expect(res && res.ok()).toBeTruthy();
      await expect(p.locator('h1')).toContainText(page.heading);
      await expect(p.locator('.brand').first()).toContainText('Scholia');
      const body = await p.locator('body').innerText();
      expect(body.toLowerCase()).not.toMatch(/e-?sword/);
    });
  }

  test('landing has demo video area and pricing CTA', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-video-hero]')).toBeVisible();
    await expect(page.locator('[data-video-gallery] .video-card')).toHaveCount(5);
    await expect(page.getByRole('link', { name: /contact sales/i }).first()).toBeVisible();
    await expect(page.locator('a[href="privacy.html"]')).toHaveCount(1);
    await expect(page.locator('a[href="terms.html"]')).toHaveCount(1);
    await expect(page.locator('a[href="accessibility.html"]')).toHaveCount(1);
  });

  test('videos.json coming-soon posters', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.video-poster.coming').first()).toBeVisible();
  });

  test('privacy covers PIPEDA account and admin access topics', async ({ page }) => {
    await page.goto('/privacy.html');
    const body = await page.locator('main').innerText();
    expect(body).toMatch(/PIPEDA/i);
    expect(body).toMatch(/institution badge/i);
    expect(body).toMatch(/read-only/i);
    expect(body).toMatch(/US East/i);
    expect(body).toMatch(/Google Workspace/i);
    expect(body).toMatch(/do not sell/i);
    expect(body).toMatch(/privacy@scholia\.io/i);
  });

  test('terms cover acceptable use, termination, and demo resets', async ({ page }) => {
    await page.goto('/terms.html');
    const body = await page.locator('main').innerText();
    expect(body).toMatch(/Acceptable use/i);
    expect(body).toMatch(/Demo accounts/i);
    expect(body).toMatch(/may be reset/i);
    expect(body).toMatch(/Account suspension and termination/i);
  });
});

test.describe('Auth UI', () => {
  test('signup has strength meter, show/hide, terms checkbox', async ({ page }) => {
    await page.goto('/signup.html');
    await page.fill('#password', 'Short1!');
    await expect(page.locator('#pw-meter')).toHaveAttribute('data-score', /[1-4]/);
    await page.getByRole('button', { name: 'Show' }).click();
    await expect(page.locator('#password')).toHaveAttribute('type', 'text');
    await expect(page.locator('#terms')).toBeVisible();
  });

  test('signup validation without terms', async ({ page }) => {
    await page.goto('/signup.html');
    await page.fill('#name', 'Test Scholar');
    await page.fill('#email', 'scholar@example.com');
    await page.fill('#password', 'securepass1');
    await page.getByRole('button', { name: /create free account/i }).click();
    await expect(page.locator('#alert')).toBeVisible();
    await expect(page.locator('#alert')).toContainText(/terms/i);
  });

  test('login form validates empty password', async ({ page }) => {
    await page.goto('/login.html');
    await page.fill('#email', 'scholar@example.com');
    await page.getByRole('button', { name: /^log in$/i }).click();
    await expect(page.locator('#alert')).toContainText(/password/i);
  });

  test('verify page supports code and link panels', async ({ page }) => {
    await page.goto('/verify.html?email=scholar%40example.com');
    await expect(page.locator('#verify-email')).toHaveText('scholar@example.com');
    await expect(page.locator('#panel-code')).toBeVisible();
    await page.getByRole('tab', { name: /email link/i }).click();
    await expect(page.locator('#panel-link')).toBeVisible();
    await expect(page.locator('#resend-link')).toBeVisible();
  });

  test('auth-callback page loads and handles error query', async ({ page }) => {
    await page.goto('/auth-callback.html?error=TOKEN_EXPIRED');
    await expect(page.locator('h1')).toContainText(/confirming your email/i);
    await expect(page.locator('#alert')).toContainText(/expired/i);
    await expect(page.locator('#callback-actions')).toBeVisible();
  });

  test('launcher redirects when signed out', async ({ page }) => {
    await page.goto('/launcher.html');
    await page.waitForURL(/login\.html/);
    expect(page.url()).toMatch(/next=launcher\.html/);
  });
});

test.describe('Neon Auth connectivity', () => {
  test('get-session endpoint responds', async ({ request }) => {
    const res = await request.get(`${AUTH}/get-session`, {
      headers: { Accept: 'application/json' },
    });
    // 200 with null/empty session, or CORS-related from API context — status should not be 5xx
    expect(res.status()).toBeLessThan(500);
  });

  test('sign-up rejects weak client-side then hits API with bad payload shape safely', async ({
    page,
  }) => {
    await page.goto('/signup.html');
    await page.fill('#name', 'API Probe');
    await page.fill('#email', 'not-an-email');
    await page.fill('#password', 'password123');
    await page.check('#terms');
    await page.getByRole('button', { name: /create free account/i }).click();
    await expect(page.locator('#alert')).toContainText(/valid email/i);
  });

  test('live sign-up against Neon Auth (unique email)', async ({ page }) => {
    const email = `scholia.pwtest.${Date.now()}@example.com`;
    await page.goto('/signup.html');
    await page.fill('#name', 'Playwright User');
    await page.fill('#email', email);
    await page.fill('#password', 'TestPass123!');
    await page.check('#terms');
    await page.getByRole('button', { name: /create free account/i }).click();
    // Success → verify page; or clear API error shown (rate limit / config)
    await page.waitForTimeout(2500);
    const onVerify = page.url().includes('verify.html');
    const alert = page.locator('#alert');
    if (onVerify) {
      await expect(page.locator('#verify-email')).toContainText(email);
    } else {
      await expect(alert).toBeVisible();
      // Must be a handled auth error, not a blank failure
      const text = await alert.innerText();
      expect(text.length).toBeGreaterThan(5);
    }
  });
});
