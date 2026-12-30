// @ts-check
const { test, expect } = require('@playwright/test');

async function stubVerifiedSession(page) {
  await page.route('**/get-session', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        user: {
          id: 'launcher-user',
          email: 'scholar@example.com',
          emailVerified: true,
          name: 'Launcher Scholar',
        },
        session: { id: 'launcher-session' },
      }),
    });
  });
}

test.describe('Launcher account actions', () => {
  test('unverified session redirects to verify', async ({ page }) => {
    await page.route('**/get-session', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: 'uv',
            email: 'unverified@example.com',
            emailVerified: false,
            name: 'Unverified',
          },
          session: { id: 'uv-session' },
        }),
      });
    });
    await page.goto('/launcher.html');
    await page.waitForURL(/verify\.html/);
    expect(page.url()).toMatch(/email=unverified/);
  });

  test('verified session shows downloads and Windows enabled', async ({ page }) => {
    await stubVerifiedSession(page);
    await page.goto('/launcher.html');
    await expect(page.locator('h1')).toContainText(/download scholia/i);
    await expect(page.locator('#user-email')).toContainText('scholar@example.com');
    await expect(page.locator('#win-btn')).not.toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('#win-btn')).toHaveAttribute('href', /Scholia_1\.0\.3_x64-setup\.exe/);
    await expect(page.locator('#mac-btn')).toHaveText(/Mac coming soon/i);
    await expect(page.locator('#mac-btn')).toHaveAttribute('aria-disabled', 'true');
  });

  test('copy SHA-256 button writes digest', async ({ page, context }, testInfo) => {
    test.skip(testInfo.project.name === 'webkit', 'WebKit lacks clipboard-write permission grants in Playwright');
    await stubVerifiedSession(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/launcher.html');
    const copyBtn = page.locator('[data-copy="win-sha"]').first();
    await expect(copyBtn).toBeVisible();
    await copyBtn.click();
    await expect(copyBtn).toHaveText(/Copied/i);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toMatch(/^[a-f0-9]{64}$/i);
  });

  test('sign out redirects home', async ({ page }) => {
    await stubVerifiedSession(page);
    await page.route('**/sign-out', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });
    await page.goto('/launcher.html');
    await page.locator('#logout').click();
    await page.waitForURL(/index\.html|\/$/);
  });

  test('sign out of all devices confirms then redirects', async ({ page }) => {
    await stubVerifiedSession(page);
    await page.route('**/revoke-sessions', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });
    page.on('dialog', (d) => d.accept());
    await page.goto('/launcher.html');
    await page.locator('#logout-all').click();
    await page.waitForURL(/index\.html|\/$/);
  });

  test('delete account is email-assisted, not self-serve password form', async ({ page }) => {
    await stubVerifiedSession(page);
    await page.goto('/launcher.html');
    await expect(page.locator('#delete-form')).toHaveCount(0);
    await expect(page.locator('#delete-password')).toHaveCount(0);
    const cta = page.locator('#delete-email-cta');
    await expect(cta).toBeVisible();
    await expect(cta).toHaveAttribute('href', /mailto:marco\.poloni@investmentsbymp\.com/);
    await expect(cta).toHaveAttribute('href', /Scholia%20account%20deletion/);
    await expect(page.locator('#delete-alert')).toContainText(/marco\.poloni@investmentsbymp\.com/i);
    const copy = await page.locator('#delete-h').locator('..').innerText();
    expect(copy).toMatch(/Self-serve deletion is not available/i);
  });

  test('WebView2 docs link is external https', async ({ page }) => {
    await stubVerifiedSession(page);
    await page.goto('/launcher.html');
    const link = page.getByRole('link', { name: /WebView2/i }).first();
    await expect(link).toHaveAttribute('href', /^https:\/\//);
  });
});
