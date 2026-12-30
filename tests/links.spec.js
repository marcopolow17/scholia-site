// @ts-check
const { test, expect } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

const HTML_PAGES = [
  '/',
  '/index.html',
  '/features.html',
  '/pricing.html',
  '/privacy.html',
  '/terms.html',
  '/accessibility.html',
  '/signup.html',
  '/login.html',
  '/verify.html',
  '/reset.html',
  '/auth-callback.html',
  '/launcher.html',
  '/404.html',
];

const SKIP_HREF = /^(mailto:|tel:|javascript:|#|https?:\/\/)/i;

function collectLocalTargets(href, pageUrl) {
  if (!href || SKIP_HREF.test(href) || href.startsWith('data:')) return null;
  try {
    const abs = new URL(href, pageUrl);
    if (abs.origin !== new URL(pageUrl).origin) return null;
    // Strip hash for existence check
    abs.hash = '';
    return abs.pathname + abs.search;
  } catch {
    return null;
  }
}

test.describe('Link checker', () => {
  test('every same-origin href resolves (no dead ends)', async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'link crawl once on desktop');

    const checked = new Map();
    const failures = [];

    async function checkPath(target) {
      if (checked.has(target)) return checked.get(target);
      const res = await request.get(target);
      const ok = res.status() < 400;
      checked.set(target, { ok, status: res.status() });
      return checked.get(target);
    }

    for (const start of HTML_PAGES) {
      if (start === '/launcher.html') {
        await page.route('**/get-session', async (route) => {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              user: {
                id: 'link-user',
                email: 'scholar@example.com',
                emailVerified: true,
                name: 'Link Scholar',
              },
              session: { id: 'link-session' },
            }),
          });
        });
      } else {
        await page.unroute('**/get-session').catch(() => {});
      }

      const res = await page.goto(start, { waitUntil: 'domcontentloaded' });
      expect(res && res.ok(), `${start} should load`).toBeTruthy();

      const hrefs = await page.$$eval('a[href]', (anchors) =>
        anchors.map((a) => a.getAttribute('href'))
      );
      for (const href of hrefs) {
        const target = collectLocalTargets(href, page.url());
        if (!target) continue;
        const result = await checkPath(target);
        if (!result.ok) {
          failures.push({ from: start, href, target, status: result.status });
        }
      }

      // Also check stylesheet / script / icon assets referenced from head
      const assets = await page.$$eval(
        'link[href], script[src], img[src]',
        (nodes) =>
          nodes
            .map((n) => n.getAttribute('href') || n.getAttribute('src'))
            .filter(Boolean)
      );
      for (const href of assets) {
        const target = collectLocalTargets(href, page.url());
        if (!target) continue;
        const result = await checkPath(target);
        if (!result.ok) {
          failures.push({ from: start, href, target, status: result.status });
        }
      }
    }

    expect(failures, JSON.stringify(failures, null, 2)).toEqual([]);
  });

  test('sitemap and robots are consistent', async ({ request }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'once on desktop');
    const sitemap = await (await request.get('/sitemap.xml')).text();
    const robots = await (await request.get('/robots.txt')).text();
    expect(sitemap).toContain('features.html');
    expect(sitemap).toContain('pricing.html');
    expect(sitemap).toContain('accessibility.html');
    expect(sitemap).not.toContain('signup.html');
    expect(sitemap).not.toContain('launcher.html');
    expect(robots).toMatch(/Disallow:\s*\/verify\.html/i);
    expect(robots).toMatch(/Disallow:\s*\/auth-callback\.html/i);
    expect(robots).toMatch(/Disallow:\s*\/launcher\.html/i);
  });

  test('committed HTML files are covered by the crawl list', async () => {
    const root = path.join(__dirname, '..');
    const files = fs
      .readdirSync(root)
      .filter((f) => f.endsWith('.html'))
      .sort();
    const covered = new Set(
      HTML_PAGES.map((p) => (p === '/' ? 'index.html' : p.replace(/^\//, '')))
    );
    for (const f of files) {
      expect(covered.has(f), `Add ${f} to HTML_PAGES in links.spec.js`).toBeTruthy();
    }
  });
});
