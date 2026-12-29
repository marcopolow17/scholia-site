// @ts-check
const { test } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'screenshots');
const PAGES = [
  'index.html',
  'features.html',
  'pricing.html',
  'privacy.html',
  'terms.html',
  'accessibility.html',
  'signup.html',
  'verify.html',
  'login.html',
  'reset.html',
  '404.html',
];

test.beforeAll(() => {
  fs.mkdirSync(OUT, { recursive: true });
});

for (const file of PAGES) {
  test(`screenshot ${file}`, async ({ page }, testInfo) => {
    const project = testInfo.project.name;
    const url = file === 'index.html' ? '/' : `/${file}`;
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const name = `${file.replace('.html', '') || 'index'}-${project}.png`;
    await page.screenshot({
      path: path.join(OUT, name),
      fullPage: true,
    });
  });
}

test('screenshot login gated launcher redirect', async ({ page }, testInfo) => {
  await page.goto('/launcher.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const name = `launcher-redirect-${testInfo.project.name}.png`;
  await page.screenshot({ path: path.join(OUT, name), fullPage: true });
});
