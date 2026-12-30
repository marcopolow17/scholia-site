// @ts-check
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const AUTH =
  'https://ep-young-forest-bo0vurlf.neonauth.c-11.us-east-2.aws.neon.tech/neondb/auth';

const VERIFIED_SESSION = {
  user: {
    id: 'user_test',
    email: 'scholar@example.com',
    name: 'Test Scholar',
    emailVerified: true,
  },
  session: { id: 'sess_test', userId: 'user_test' },
};

const WIN_HASH = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const MAC_HASH = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';

/** Fully published installer release — URL, size > 0, and SHA-256 all present. */
const RELEASES_FIXTURE = {
  updatedAt: '2026-12-29T00:00:00Z',
  releases: [
    {
      tag_name: 'v1.0.0-demo',
      name: 'v1.0.0-demo',
      draft: false,
      published_at: '2026-12-28T12:00:00Z',
      body: 'Demo installers for Windows and macOS.',
      assets: [
        {
          name: 'Scholia_1.0.0_x64-setup.exe',
          size: 52428800,
          browser_download_url:
            'https://github.com/marcopolow17/scholia-site/releases/download/v1.0.0-demo/Scholia_1.0.0_x64-setup.exe',
          digest: 'sha256:' + WIN_HASH,
        },
        {
          name: 'Scholia_1.0.0_x64.msi',
          size: 48000000,
          browser_download_url:
            'https://github.com/marcopolow17/scholia-site/releases/download/v1.0.0-demo/Scholia_1.0.0_x64.msi',
          digest: 'sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
        },
        {
          name: 'Scholia_1.0.0_aarch64.dmg',
          size: 62914560,
          browser_download_url:
            'https://github.com/marcopolow17/scholia-site/releases/download/v1.0.0-demo/Scholia_1.0.0_aarch64.dmg',
          digest: 'sha256:' + MAC_HASH,
        },
      ],
    },
    {
      tag_name: 'packs-v1',
      name: 'packs-v1',
      draft: false,
      published_at: '2026-12-29T12:00:00Z',
      body: 'Content packs only — no installers.',
      assets: [
        {
          name: 'example.pack',
          size: 1024,
          browser_download_url:
            'https://github.com/marcopolow17/scholia-site/releases/download/packs-v1/example.pack',
        },
      ],
    },
  ],
};

/** Mirrors the honest unpublished releases.json shape (placeholder names, no real URL/size/SHA). */
const UNPUBLISHED_FIXTURE = {
  updatedAt: '2026-12-29T00:00:00Z',
  releases: [
    {
      tag_name: 'v1.0.0-demo',
      name: 'v1.0.0-demo',
      draft: false,
      published_at: null,
      body: 'Demo installers for Windows and macOS are not published yet. Downloads open here after final testing.',
      assets: [
        {
          name: 'Scholia_1.0.0_x64-setup.exe',
          size: 0,
          browser_download_url: '',
          digest: '',
        },
        {
          name: 'Scholia_1.0.0_aarch64.dmg',
          size: 0,
          browser_download_url: '',
          digest: '',
        },
      ],
    },
  ],
};

async function stubSignedInLauncher(page, releasesBody) {
  await page.route(AUTH + '/get-session', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(VERIFIED_SESSION),
    });
  });

  await page.route('**/releases.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(releasesBody || RELEASES_FIXTURE),
    });
  });

  await page.route('https://api.github.com/**', async (route) => {
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'should not be used when releases.json works' }),
    });
  });

  await page.route('https://github.com/**', async (route) => {
    await route.fulfill({ status: 404, body: '' });
  });
}

async function expectComingSoon(page) {
  const winBtn = page.locator('#win-btn');
  const macBtn = page.locator('#mac-btn');
  await expect(page.locator('#pending')).toBeVisible();
  await expect(winBtn).toHaveAttribute('aria-disabled', 'true');
  await expect(macBtn).toHaveAttribute('aria-disabled', 'true');
  await expect(winBtn).not.toHaveAttribute('href');
  await expect(macBtn).not.toHaveAttribute('href');
  await expect(winBtn).toHaveText(/Coming soon \/ build in progress/i);
  await expect(macBtn).toHaveText(/Mac coming soon/i);
  await expect(page.locator('#win-sha')).toContainText(/Available when the build is published/i);
  await expect(page.locator('#mac-sha')).toContainText(/Available when the build is published/i);
  await expect(page.locator('#win-meta')).toContainText(/Coming soon/i);
  await expect(page.locator('#mac-meta')).toContainText(/Coming soon/i);
  await expect(page.locator('[data-copy="win-sha"]')).toBeHidden();
  await expect(page.locator('[data-copy="mac-sha"]')).toBeHidden();
  await expect(page.locator('#win-hash-cmd')).toContainText('Scholia_1.0.3_x64-setup.exe');
  await expect(page.locator('#mac-h')).toHaveText('Mac');
}

test.describe('Launcher release picking', () => {
  test('picks installer release even when a newer packs-only tag exists', async ({ page }) => {
    await stubSignedInLauncher(page);
    await page.goto('/launcher.html');

    await expect(page.locator('#user-email')).toHaveText('scholar@example.com');
    await expect(page.locator('#release-line')).toContainText('v1.0.0-demo');
    await expect(page.locator('#notes')).toContainText('Demo installers');

    const winBtn = page.locator('#win-btn');
    const macBtn = page.locator('#mac-btn');
    await expect(winBtn).not.toHaveAttribute('aria-disabled', 'true');
    await expect(macBtn).not.toHaveAttribute('aria-disabled', 'true');
    await expect(winBtn).toHaveAttribute(
      'href',
      /Scholia_1\.0\.0_x64-setup\.exe$/
    );
    await expect(macBtn).toHaveAttribute(
      'href',
      /Scholia_1\.0\.0_aarch64\.dmg$/
    );
    await expect(winBtn).toHaveText(/Download for Windows/i);
    await expect(macBtn).toHaveText(/Download for macOS/i);
    await expect(page.locator('#pending')).toBeHidden();

    await expect(page.locator('#mac-arch')).toHaveText(
      'Apple silicon · macOS 12 or later'
    );
    await expect(page.locator('#win-hash-cmd')).toContainText('Scholia_1.0.0_x64-setup.exe');
    await expect(page.locator('#mac-hash-cmd')).toContainText('Scholia_1.0.0_aarch64.dmg');
    await expect(page.locator('#win-sha')).toHaveText(WIN_HASH);
    await expect(page.locator('#mac-sha')).toHaveText(MAC_HASH);
    await expect(page.locator('[data-copy="win-sha"]')).toBeVisible();
    await expect(page.locator('[data-copy="mac-sha"]')).toBeVisible();
    await expect(page.locator('#win-hash')).toHaveClass(/is-ready/);
    await expect(page.locator('#mac-hash')).toHaveClass(/is-ready/);
  });

  test('prefers a universal macOS dmg and labels Apple silicon and Intel', async ({ page }) => {
    const universal = JSON.parse(JSON.stringify(RELEASES_FIXTURE));
    universal.releases[0].assets.push({
      name: 'Scholia_1.0.0_universal.dmg',
      size: 70000000,
      browser_download_url:
        'https://github.com/marcopolow17/scholia-site/releases/download/v1.0.0-demo/Scholia_1.0.0_universal.dmg',
      digest: 'sha256:dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd',
    });
    await stubSignedInLauncher(page, universal);
    await page.goto('/launcher.html');
    await expect(page.locator('#mac-btn')).toHaveAttribute(
      'href',
      /Scholia_1\.0\.0_universal\.dmg$/
    );
    await expect(page.locator('#mac-arch')).toHaveText(
      'Universal (Apple silicon & Intel) · macOS 12 or later'
    );
    await expect(page.locator('#mac-hash-cmd')).toContainText('Scholia_1.0.0_universal.dmg');
  });

  test('falls back to GitHub API when releases.json has no installer release', async ({ page }) => {
    await page.route(AUTH + '/get-session', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(VERIFIED_SESSION),
      });
    });
    await page.route('**/releases.json', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          updatedAt: '2026-12-29T00:00:00Z',
          releases: [
            {
              tag_name: 'packs-v1',
              name: 'packs-v1',
              draft: false,
              published_at: '2026-12-29T12:00:00Z',
              body: 'Content packs only.',
              assets: [{ name: 'example.pack', size: 1024, browser_download_url: 'https://example.test/example.pack' }],
            },
          ],
        }),
      });
    });
    await page.route('https://api.github.com/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(RELEASES_FIXTURE.releases),
      });
    });
    await page.route('https://github.com/**', async (route) => {
      await route.fulfill({ status: 404, body: '' });
    });

    await page.goto('/launcher.html');
    await expect(page.locator('#release-line')).toContainText('v1.0.0-demo');
    await expect(page.locator('#win-btn')).not.toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('#mac-btn')).not.toHaveAttribute('aria-disabled', 'true');
  });

  test('unpublished assets show Coming soon instead of download buttons', async ({ page }) => {
    await stubSignedInLauncher(page, UNPUBLISHED_FIXTURE);
    await page.goto('/launcher.html');
    await expect(page.locator('#user-email')).toHaveText('scholar@example.com');
    await expect(page.locator('#release-line')).toContainText(/not published yet/i);
    await expectComingSoon(page);
  });

  test('placeholder URLs with size 0 do not enable downloads even if named like installers', async ({
    page,
  }) => {
    const broken = {
      updatedAt: '2026-12-29T00:00:00Z',
      releases: [
        {
          tag_name: 'v1.0.0-demo',
          name: 'v1.0.0-demo',
          draft: false,
          published_at: '2026-12-28T12:00:00Z',
          body: 'Fake published URLs with size 0 — must stay Coming soon.',
          assets: [
            {
              name: 'Scholia_1.0.0_x64-setup.exe',
              size: 0,
              browser_download_url:
                'https://github.com/marcopolow17/scholia-site/releases/download/v1.0.0-demo/Scholia_1.0.0_x64-setup.exe',
            },
            {
              name: 'Scholia_1.0.0_aarch64.dmg',
              size: 0,
              browser_download_url:
                'https://github.com/marcopolow17/scholia-site/releases/download/v1.0.0-demo/Scholia_1.0.0_aarch64.dmg',
            },
          ],
        },
      ],
    };
    await stubSignedInLauncher(page, broken);
    await page.goto('/launcher.html');
    await expectComingSoon(page);
  });

  test('committed releases.json renders its actual Windows release state', async ({ page }) => {
    await page.route(AUTH + '/get-session', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(VERIFIED_SESSION),
      });
    });
    await page.route('https://api.github.com/**', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'do not use GitHub when committed file works' }),
      });
    });

    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'releases.json'), 'utf8'));
    const release = manifest.releases.find((r) => r.tag_name === 'demo-v1.0.3');
    expect(release).toBeTruthy();
    const asset = release.assets.find((a) => a.name === 'Scholia_1.0.3_x64-setup.exe');
    expect(asset.browser_download_url).toBe(
      'https://github.com/marcopolow17/scholia-site/releases/download/demo-v1.0.3/Scholia_1.0.3_x64-setup.exe'
    );

    await page.goto('/launcher.html');
    await expect(page.locator('#user-email')).toHaveText('scholar@example.com');
    if (typeof asset.size === 'number' && asset.size > 0 && /^sha256:[a-f0-9]{64}$/.test(asset.digest)) {
      await expect(page.locator('#win-btn')).toHaveAttribute('href', asset.browser_download_url);
      await expect(page.locator('#win-btn')).not.toHaveAttribute('aria-disabled', 'true');
      await expect(page.locator('#win-sha')).toHaveText(asset.digest.slice(7));
      await expect(page.locator('#win-meta')).toContainText('1.0.3');
      await expect(page.locator('#mac-btn')).toHaveAttribute('aria-disabled', 'true');
      await expect(page.locator('#pending')).toBeHidden();
    } else {
      await expectComingSoon(page);
    }
    await expect(page.locator('#release-line')).toContainText('December 30, 2026');
    await expect(page.locator('#win-hash-cmd')).toHaveText('Get-FileHash .\\Scholia_1.0.3_x64-setup.exe');
    await expect(page.locator('#mac-coming')).toHaveText(/Mac version of Scholia is coming soon/);
  });

});

test.describe('SEC-11 session cookie after login', () => {
  test('does not redirect when get-session is empty after successful sign-in', async ({ page }) => {
    await page.route(AUTH + '/get-session', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: 'null',
      });
    });
    await page.route(AUTH + '/sign-in/email', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: { email: 'scholar@example.com', emailVerified: true },
        }),
      });
    });

    await page.goto('/login.html');
    await page.fill('#email', 'scholar@example.com');
    await page.fill('#password', 'correct-horse');
    await page.getByRole('button', { name: /^log in$/i }).click();

    await expect(page.locator('#alert')).toBeVisible();
    await expect(page.locator('#alert')).toContainText(/session cookie/i);
    await expect(page.locator('#alert')).toContainText(/Chrome, Firefox, or Edge/i);
    expect(page.url()).toMatch(/login\.html/);
  });

  test('redirects to launcher when session is present after sign-in', async ({ page }) => {
    let signedIn = false;
    await page.route(AUTH + '/get-session', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(signedIn ? VERIFIED_SESSION : null),
      });
    });
    await page.route(AUTH + '/sign-in/email', async (route) => {
      signedIn = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: { email: 'scholar@example.com', emailVerified: true },
        }),
      });
    });
    await page.route('**/releases.json', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(UNPUBLISHED_FIXTURE),
      });
    });
    await page.route('https://github.com/**', async (route) => {
      await route.fulfill({ status: 404, body: '' });
    });

    await page.goto('/login.html');
    await page.fill('#email', 'scholar@example.com');
    await page.fill('#password', 'correct-horse');
    await page.getByRole('button', { name: /^log in$/i }).click();
    await page.waitForURL(/launcher\.html/);
    await expect(page.locator('#user-email')).toHaveText('scholar@example.com');
  });
});
