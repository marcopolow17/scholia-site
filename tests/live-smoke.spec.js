// @ts-check
/**
 * Read-only smoke against production when PLAYWRIGHT_BASE_URL points at the live host.
 * Never creates accounts on production.
 */
const { test, expect } = require('@playwright/test');

const AUTH =
  'https://ep-young-forest-bo0vurlf.neonauth.c-11.us-east-2.aws.neon.tech/neondb/auth';

const LIVE_HOST = 'almp.investmentsbymp.com';

const SMOKE_PAGES = [
  { path: '/', heading: /scholia|study desk/i },
  { path: '/features.html', heading: /feature|scholars/i },
  { path: '/pricing.html', heading: /plan|pricing/i },
  { path: '/privacy.html', heading: /privacy/i },
  { path: '/terms.html', heading: /terms/i },
  { path: '/accessibility.html', heading: /accessibility/i },
  { path: '/signup.html', heading: /create your free account/i },
  { path: '/login.html', heading: /^log in$/i },
  { path: '/verify.html', heading: /check your inbox/i },
  { path: '/reset.html', heading: /reset your password/i },
  { path: '/auth-callback.html', heading: /confirming your email/i },
];

function isLiveBase(baseURL) {
  try {
    return new URL(baseURL || '').hostname === LIVE_HOST;
  } catch {
    return false;
  }
}

test.describe('Live smoke (read-only)', () => {
  test.beforeEach(({ }, testInfo) => {
    const base = testInfo.project.use.baseURL || process.env.PLAYWRIGHT_BASE_URL || '';
    test.skip(!isLiveBase(base), 'Set PLAYWRIGHT_BASE_URL to the live host to run live smoke');
  });

  for (const page of SMOKE_PAGES) {
    test(`live ${page.path} loads`, async ({ page: p }) => {
      const warnings = [];
      p.on('console', (msg) => {
        if (msg.type() === 'error') warnings.push(msg.text());
      });
      const res = await p.goto(page.path, { waitUntil: 'domcontentloaded' });
      expect(res && res.ok()).toBeTruthy();
      await expect(p.locator('h1')).toContainText(page.heading);
      await expect(p.locator('.brand').first()).toContainText('Scholia');
      const body = await p.locator('body').innerText();
      expect(body.toLowerCase()).not.toMatch(/e-?sword/);
      expect(warnings.filter((w) => /frame-ancestors|Content Security Policy/i.test(w))).toEqual([]);
    });
  }

  test('live launcher redirects when signed out', async ({ page }) => {
    await page.goto('/launcher.html');
    await page.waitForURL(/login\.html/);
    expect(page.url()).toMatch(/next=launcher\.html/);
  });

  test('live releases.json lists Windows 1.0.2 public download', async ({ request }) => {
    const res = await request.get('/releases.json');
    expect(res.ok()).toBeTruthy();
    const data = await res.json();
    const release = (data.releases || [])[0];
    expect(release.tag_name).toMatch(/1\.0\.1/);
    const win = (release.assets || []).find((a) => /\.exe$/i.test(a.name));
    expect(win).toBeTruthy();
    expect(win.browser_download_url).toMatch(/^https:\/\//);
    expect(win.size).toBeGreaterThan(0);
    expect(String(win.digest || '')).toMatch(/[a-f0-9]{64}/i);

    const head = await request.fetch(win.browser_download_url, { method: 'HEAD', maxRedirects: 5 });
    expect(head.status()).toBeLessThan(400);
  });

  test('live get-session responds without 5xx', async ({ request }) => {
    const res = await request.get(`${AUTH}/get-session`, {
      headers: { Accept: 'application/json' },
    });
    expect(res.status()).toBeLessThan(500);
  });

  test('live home mentions Windows and Scholia brand', async ({ page }) => {
    await page.goto('/');
    const body = await page.locator('body').innerText();
    expect(body).toMatch(/Windows/i);
    expect(body).toMatch(/Scholia/);
    expect(body.toLowerCase()).not.toMatch(/e-?sword/);
  });
});
