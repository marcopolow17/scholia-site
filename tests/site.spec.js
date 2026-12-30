// @ts-check
const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

const AUTH =
  'https://ep-young-forest-bo0vurlf.neonauth.c-11.us-east-2.aws.neon.tech/neondb/auth';

const CONTACT = 'marco.poloni@investmentsbymp.com';

const PAGES = [
  { path: '/', heading: /offline study desk|study desk|scholia/i },
  { path: '/features.html', heading: /scholars actually work|feature/i },
  { path: '/pricing.html', heading: /simple plans|pricing|plan/i },
  { path: '/privacy.html', heading: /privacy policy/i },
  { path: '/terms.html', heading: /terms of service/i },
  { path: '/accessibility.html', heading: /accessibility statement/i },
  { path: '/signup.html', heading: /create your free account/i },
  { path: '/verify.html', heading: /check your inbox/i },
  { path: '/login.html', heading: /^log in$/i },
  { path: '/reset.html', heading: /reset your password/i },
  { path: '/404.html', heading: /page not found/i },
];

const AXE_PAGES = [
  '/',
  '/features.html',
  '/pricing.html',
  '/privacy.html',
  '/terms.html',
  '/accessibility.html',
  '/signup.html',
  '/verify.html',
  '/login.html',
  '/reset.html',
  '/404.html',
  '/auth-callback.html',
  '/launcher.html',
];

function videosAreEmpty(manifest) {
  const items = [manifest && manifest.hero, ...((manifest && manifest.gallery) || [])].filter(Boolean);
  return items.every((item) => !(item.src || item.srcWebm || item.youtube));
}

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

  test('landing has demo area and pricing CTA', async ({ page, request }) => {
    await page.goto('/');
    const manifest = await (await request.get('/videos.json')).json();
    if (videosAreEmpty(manifest)) {
      const demo = page.locator('#demo, [data-videos]').first();
      const hidden =
        (await demo.count()) === 0 ||
        (await demo.isHidden()) ||
        (await page.locator('[data-video-hero]').isHidden().catch(() => true));
      if (!hidden) {
        await expect(page.locator('[data-video-hero]')).toBeVisible();
      }
    } else {
      await expect(page.locator('[data-video-hero]')).toBeVisible();
      await expect(page.locator('[data-video-gallery] .video-card')).toHaveCount(5);
    }
    if (videosAreEmpty(manifest)) {
      await expect(page.getByRole('link', { name: /watch overview/i })).toHaveCount(0);
    }
    const sales = page.getByRole('link', { name: /contact sales/i });
    if ((await sales.count()) > 0) {
      await expect(sales.first()).toBeVisible();
    }
    await expect(page.locator('a[href="privacy.html"]')).toHaveCount(1);
    await expect(page.locator('a[href="terms.html"]')).toHaveCount(1);
    await expect(page.locator('a[href="accessibility.html"]')).toHaveCount(1);
  });

  test('videos section hidden when manifest is empty', async ({ page, request }) => {
    const manifest = await (await request.get('/videos.json')).json();
    await page.goto('/');
    if (!videosAreEmpty(manifest)) {
      await expect(page.locator('.video-poster.coming').first()).toBeVisible();
      return;
    }
    const demo = page.locator('#demo');
    const hero = page.locator('[data-video-hero]');
    const galleryCards = page.locator('[data-video-gallery] .video-card');
    const sectionHidden = (await demo.count()) === 0 || (await demo.isHidden());
    const heroHidden = (await hero.count()) === 0 || (await hero.isHidden());
    const noCards = (await galleryCards.count()) === 0;
    expect(sectionHidden || (heroHidden && noCards)).toBeTruthy();
    await expect(page.getByRole('link', { name: /watch overview/i })).toHaveCount(0);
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
    expect(body).not.toMatch(/scholia\.io/i);
    expect(body).toContain(CONTACT);
    expect(body).toMatch(/30 days/i);
    expect(body).toMatch(/self-hosted/i);
    expect(body).toMatch(/Account & downloads/i);
    expect(body).toMatch(/Scholia account deletion/i);
    expect(body).not.toMatch(/self-serve deletion/i);
    expect(body).toMatch(/Self-serve password-confirmed deletion is not available/i);
  });

  test('landing qualifies offline use and labels collaboration as a local preview', async ({ page }) => {
    await page.goto('/');
    const body = await page.locator('body').innerText();
    expect(body).toMatch(/14-day/i);
    expect(body).toMatch(/local preview/i);
    expect(body).not.toMatch(/scholia\.io/i);
    expect(body).toContain(CONTACT);
  });

  test('FAQ and trust copy stay honest about downloads and account wording', async ({ page }) => {
    await page.goto('/');
    // textContent includes closed <details> answers; innerText does not.
    const faqText = await page.locator('#faq').textContent();
    expect(faqText).not.toMatch(/published openly/i);
    expect(faqText).not.toMatch(/open soon after final testing/i);
    expect(faqText).toMatch(/Windows 1\.0\.1 demo is available now/i);
    expect(faqText).toMatch(/macOS \(\.dmg\) is coming soon/i);
    const trust = await page.locator('#security').innerText();
    expect(trust).not.toMatch(/Neon Auth/i);
    expect(trust).toMatch(/secure account service/i);
  });

  test('marketing pages state Windows now and macOS coming soon', async ({ page }) => {
    await page.goto('/');
    const home = await page.locator('body').innerText();
    expect(home).toMatch(/Windows now|Windows installer \(macOS coming soon\)|Free demo for Windows/i);
    expect(home).toMatch(/macOS coming soon|macOS soon/i);
    await page.goto('/pricing.html');
    const pricing = await page.locator('main').innerText();
    expect(pricing).toMatch(/Windows installer \(macOS coming soon\)/i);
  });

  test('mobile menu includes Log in', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByRole('button', { name: /open menu/i }).click();
    const menuLogin = page.locator('#navlinks [data-nav-login]');
    await expect(menuLogin).toBeVisible();
    await expect(menuLogin).toHaveText(/log in/i);
    await expect(menuLogin).toHaveAttribute('href', 'login.html');
  });

  test('mobile menu closes on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const menuBtn = page.locator('.menu-btn');
    await menuBtn.click();
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'false');
    await expect(menuBtn).toHaveAttribute('aria-label', /open menu/i);
  });

  for (const width of [320, 375, 414]) {
    test(`university seats band fits viewport at ${width}px on home`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const seats = page.locator('.seats').first();
      await expect(seats).toBeVisible();
      const box = await seats.boundingBox();
      expect(box).toBeTruthy();
      expect(box.width).toBeLessThanOrEqual(width + 1);
      const overflow = await seats.evaluate((el) => {
        const kids = Array.from(el.querySelectorAll('h2, .btn, p, li'));
        return kids.every((node) => {
          const r = node.getBoundingClientRect();
          return r.right <= window.innerWidth + 1 && r.left >= -1;
        });
      });
      expect(overflow).toBe(true);
    });

    test(`university seats band fits viewport at ${width}px on pricing`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/pricing.html');
      const seats = page.locator('.seats').first();
      await expect(seats).toBeVisible();
      const overflow = await seats.evaluate((el) => {
        const kids = Array.from(el.querySelectorAll('h2, .btn, p, li'));
        return kids.every((node) => {
          const r = node.getBoundingClientRect();
          return r.right <= window.innerWidth + 1 && r.left >= -1;
        });
      });
      expect(overflow).toBe(true);
    });
  }

  test('pricing FAQ states every free account gets 30 Starter Credits', async ({ page }) => {
    await page.goto('/pricing.html');
    const faq = await page.locator('.faq').textContent();
    expect(faq).toMatch(/30 Starter Credits/i);
    expect(faq).toMatch(/enough to unlock one starter/i);
    expect(faq).not.toMatch(/Credits are planned/i);
  });

  test('features page lists real theme names without Slate alone', async ({ page }) => {
    await page.goto('/features.html');
    const body = await page.locator('main').innerText();
    expect(body).toMatch(/Bodleian Parchment/i);
    expect(body).toMatch(/Oxford Slate/i);
    expect(body).toMatch(/Scriptorium Obsidian/i);
    expect(body).toMatch(/Nordic Frost/i);
    expect(body).toMatch(/Kyoto Matcha/i);
    expect(body).toMatch(/Oxbridge Burgundy/i);
    expect(body).not.toMatch(/Bodleian · Slate/);
  });

  test('404 page uses root-relative assets', async ({ page }) => {
    await page.goto('/404.html');
    await expect(page.locator('link[rel="stylesheet"]')).toHaveAttribute('href', '/styles.css');
    await expect(page.locator('script[src="/site.js"]')).toHaveCount(1);
    await expect(page.locator('a.brand')).toHaveAttribute('href', '/index.html');
  });

  test('sitemap omits noindex pages', async ({ request }) => {
    const res = await request.get('/sitemap.xml');
    expect(res.ok()).toBeTruthy();
    const xml = await res.text();
    expect(xml).toContain('accessibility.html');
    expect(xml).not.toContain('signup.html');
    expect(xml).not.toContain('login.html');
    expect(xml).not.toContain('privacy.html');
    expect(xml).not.toContain('terms.html');
  });

  test('accessibility page has Open Graph tags', async ({ page }) => {
    await page.goto('/accessibility.html');
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      /Accessibility · Scholia/
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      /og-image\.png/
    );
  });

  test('legal pages do not say Neon Auth to visitors', async ({ page }) => {
    for (const path of ['/privacy.html', '/terms.html']) {
      await page.goto(path);
      const body = await page.locator('main').innerText();
      expect(body).not.toMatch(/Neon Auth/i);
      expect(body).toMatch(/secure account service/i);
    }
  });

  test('terms cover acceptable use, termination, and demo resets', async ({ page }) => {
    await page.goto('/terms.html');
    const body = await page.locator('main').innerText();
    expect(body).toMatch(/Acceptable use/i);
    expect(body).toMatch(/Demo accounts/i);
    expect(body).toMatch(/may be reset/i);
    expect(body).toMatch(/Account suspension and termination/i);
    expect(body).toMatch(/Account & downloads/i);
    expect(body).toMatch(/Scholia account deletion/i);
    expect(body).not.toMatch(/enter your password to confirm/i);
  });

  test('CSP no longer allows Google Fonts', async ({ page }) => {
    await page.goto('/');
    const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    expect(csp).toBeTruthy();
    expect(csp).not.toMatch(/fonts\.googleapis\.com/);
    expect(csp).not.toMatch(/fonts\.gstatic\.com/);
    expect(csp).toMatch(/font-src 'self'/);
  });

  test('pages do not log ignored frame-ancestors CSP warnings', async ({ page }) => {
    const warnings = [];
    page.on('console', (msg) => {
      const text = msg.text();
      if (/frame-ancestors/i.test(text) || /Content Security Policy/i.test(text)) warnings.push(text);
    });
    await page.goto('/');
    await page.goto('/signup.html');
    await page.goto('/privacy.html');
    expect(warnings).toEqual([]);
  });

  test('Greek passages on the landing mock use lang=grc', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[lang="grc"]').first()).toBeVisible();
    const greek = await page.locator('[lang="grc"]').allInnerTexts();
    expect(greek.join(' ')).toMatch(/λόγος/);
  });
});

test.describe('Auth UI', () => {
  test('signup has strength meter, show/hide, terms checkbox', async ({ page }) => {
    await page.goto('/signup.html');
    await expect(page.locator('#password')).toHaveAttribute('minlength', '12');
    await page.fill('#password', 'Short1!');
    await expect(page.locator('#pw-meter')).toHaveAttribute('data-score', /[0-4]/);
    await page.getByRole('button', { name: 'Show' }).click();
    await expect(page.locator('#password')).toHaveAttribute('type', 'text');
    await expect(page.locator('#terms')).toBeVisible();
  });

  test('signup validation without terms', async ({ page }) => {
    await page.goto('/signup.html');
    await page.fill('#name', 'Test Scholar');
    await page.fill('#email', 'scholar@example.com');
    await page.fill('#password', 'securepass12');
    await page.getByRole('button', { name: /create free account/i }).click();
    await expect(page.locator('#alert')).toBeVisible();
    await expect(page.locator('#alert')).toContainText(/terms/i);
  });

  test('signup rejects passwords shorter than 12 characters', async ({ page }) => {
    await page.goto('/signup.html');
    await page.fill('#name', 'Test Scholar');
    await page.fill('#email', 'scholar@example.com');
    await page.fill('#password', 'shortpass1');
    await page.check('#terms');
    await page.getByRole('button', { name: /create free account/i }).click();
    await expect(page.locator('#alert')).toContainText(/12 characters/i);
  });

  test('signup rejects whitespace-only passwords', async ({ page }) => {
    await page.goto('/signup.html');
    await page.fill('#name', 'Test Scholar');
    await page.fill('#email', 'scholar@example.com');
    await page.fill('#password', '            ');
    await page.check('#terms');
    await page.getByRole('button', { name: /create free account/i }).click();
    await expect(page.locator('#alert')).toContainText(/12 characters/i);
  });

  test('signup maps raw validation errors to a friendly message', async ({ page }) => {
    await page.route('**/sign-up/email', async (route) => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'VALIDATION_ERROR',
          message: '[body.email] Invalid email address',
        }),
      });
    });
    await page.goto('/signup.html');
    await page.fill('#name', 'Test Scholar');
    await page.fill('#email', 'scholar@example.com');
    await page.fill('#password', 'securepass12');
    await page.check('#terms');
    await page.getByRole('button', { name: /create free account/i }).click();
    await expect(page.locator('#alert')).toContainText(/check your details/i);
    await expect(page.locator('#alert')).not.toContainText(/\[body\.email\]/i);
    await expect(page.locator('#alert')).not.toContainText(/^Bad request$/i);
  });

  test('login form validates empty password', async ({ page }) => {
    await page.goto('/login.html');
    await page.fill('#email', 'scholar@example.com');
    await page.getByRole('button', { name: /^log in$/i }).click();
    await expect(page.locator('#alert')).toContainText(/password/i);
  });

  test('verify page is OTP-first with resend code', async ({ page }) => {
    await page.goto('/verify.html?email=scholar%40example.com');
    await expect(page.locator('#verify-email')).toHaveText('scholar@example.com');
    await expect(page.locator('#panel-code')).toBeVisible();
    await expect(page.locator('#otp')).toBeVisible();
    await expect(page.locator('#resend')).toBeVisible();
    await expect(page.locator('#resend-link')).toHaveCount(0);
    await expect(page.getByRole('tab', { name: /email link/i })).toHaveCount(0);
    const copy = await page.locator('.auth-card').innerText();
    expect(copy).toMatch(/single 6-digit code/i);
  });

  test('signup does not fire extra verification emails after create', async ({ page }) => {
    const authCalls = [];
    await page.route('**/sign-up/email', async (route) => {
      authCalls.push('sign-up');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: { id: 'u1', email: 'scholar@example.com', emailVerified: false } }),
      });
    });
    await page.route('**/email-otp/send-verification-otp', async (route) => {
      authCalls.push('otp');
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });
    await page.route('**/send-verification-email', async (route) => {
      authCalls.push('link');
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });
    await page.goto('/signup.html');
    await page.fill('#name', 'Test Scholar');
    await page.fill('#email', 'scholar@example.com');
    await page.fill('#password', 'securepass12');
    await page.check('#terms');
    await page.getByRole('button', { name: /create free account/i }).click();
    await page.waitForURL(/verify\.html/);
    expect(authCalls).toEqual(['sign-up']);
  });

  test('auth-callback page loads and handles error query', async ({ page }) => {
    await page.goto('/auth-callback.html?error=TOKEN_EXPIRED');
    await expect(page.locator('h1')).toContainText(/confirming your email/i);
    await expect(page.locator('#alert')).toContainText(/expired/i);
    await expect(page.locator('#callback-actions')).toBeVisible();
    await expect(page.locator('#callback-actions a.btn-primary')).toHaveText(/^Log in$/i);
    await expect(page.locator('#callback-actions a.btn-primary')).toHaveAttribute('href', 'login.html');
  });

  test('launcher redirects when signed out', async ({ page }) => {
    await page.goto('/launcher.html');
    await page.waitForURL(/login\.html/);
    expect(page.url()).toMatch(/next=launcher\.html/);
  });

  test('auth asides are decorative and not keyboard-focusable', async ({ page }) => {
    await page.goto('/signup.html');
    const aside = page.locator('aside.auth-aside');
    await expect(aside).toHaveAttribute('aria-hidden', 'true');
    await expect(aside.locator('a')).toHaveCount(0);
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
    await page.fill('#password', 'password1234');
    await page.check('#terms');
    await page.getByRole('button', { name: /create free account/i }).click();
    await expect(page.locator('#alert')).toContainText(/valid email/i);
  });

  test('live sign-up against Neon Auth (unique email, local only)', async ({ page }, testInfo) => {
    const base = testInfo.project.use.baseURL || process.env.PLAYWRIGHT_BASE_URL || '';
    // Never create accounts while pointed at the production marketing host.
    test.skip(/almp\.investmentsbymp\.com/i.test(base), 'Skip Neon account creation on production host');

    const email = `scholia.pwtest.${Date.now()}@example.com`;
    const password = 'TestPass123!';
    await page.goto('/signup.html');
    await page.fill('#name', 'Playwright User');
    await page.fill('#email', email);
    await page.fill('#password', password);
    await page.check('#terms');
    await page.getByRole('button', { name: /create free account/i }).click();
    // Success → verify page; or clear API error shown (rate limit / config)
    await page.waitForTimeout(2500);
    const onVerify = page.url().includes('verify.html');
    const alert = page.locator('#alert');
    if (onVerify) {
      await expect(page.locator('#verify-email')).toContainText(email);
      // Best-effort cleanup: delete disposable test account if session exists.
      await page.route('**/get-session', async (route) => route.continue()).catch(() => {});
      try {
        await page.evaluate(
          async ({ auth, email: em, password: pw }) => {
            await fetch(auth + '/sign-in/email', {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify({ email: em, password: pw }),
            });
            await fetch(auth + '/delete-user', {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify({ password: pw }),
            });
            await fetch(auth + '/sign-out', {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: '{}',
            });
          },
          { auth: AUTH, email, password }
        );
      } catch {
        /* cleanup is best-effort; unverified users may not delete without OTP */
      }
    } else {
      await expect(alert).toBeVisible();
      // Must be a handled auth error, not a blank failure
      const text = await alert.innerText();
      expect(text.length).toBeGreaterThan(5);
    }
  });
});

test.describe('Accessibility (axe)', () => {
  for (const viewport of [
    { name: '1366', width: 1366, height: 900 },
    { name: '390', width: 390, height: 844 },
  ]) {
    for (const path of AXE_PAGES) {
      test(`0 WCAG violations on ${path} at ${viewport.name}px`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'desktop', 'axe scans run once on desktop Chromium');
        await page.setViewportSize({ width: viewport.width, height: viewport.height });

        if (path === '/launcher.html') {
          await page.route('**/get-session', async (route) => {
            await route.fulfill({
              status: 200,
              contentType: 'application/json',
              body: JSON.stringify({
                user: {
                  id: 'axe-user',
                  email: 'scholar@example.com',
                  emailVerified: true,
                  name: 'Axe Scholar',
                },
                session: { id: 'axe-session' },
              }),
            });
          });
        }

        await page.goto(path, { waitUntil: 'networkidle' });
        if (path === '/launcher.html') {
          await expect(page.locator('h1')).toContainText(/download scholia/i);
        }
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze();
        expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
      });
    }
  }
});
