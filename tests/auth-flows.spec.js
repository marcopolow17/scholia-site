// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Auth flow branches (mocked)', () => {
  test('login wrong password shows friendly error', async ({ page }) => {
    await page.route('**/sign-in/email', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid' }),
      });
    });
    await page.goto('/login.html');
    await page.fill('#email', 'scholar@example.com');
    await page.fill('#password', 'WrongPassword1!');
    await page.getByRole('button', { name: /^log in$/i }).click();
    await expect(page.locator('#alert')).toContainText(/incorrect email or password/i);
  });

  test('login unverified user surfaces verify path', async ({ page }) => {
    await page.route('**/sign-in/email', async (route) => {
      await route.fulfill({
        status: 403,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'EMAIL_NOT_VERIFIED', message: 'Email not verified' }),
      });
    });
    await page.route('**/email-otp/send-verification-otp', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });
    await page.goto('/login.html');
    await page.fill('#email', 'unverified@example.com');
    await page.fill('#password', 'SecurePass12!');
    await page.getByRole('button', { name: /^log in$/i }).click();
    await expect(page.locator('#alert')).toContainText(/verify your email/i);
    await expect(page.locator('#alert a')).toHaveAttribute('href', /verify\.html/);
  });

  test('login success with verified user redirects after session confirm', async ({ page }) => {
    let signedIn = false;
    const sessionBody = JSON.stringify({
      user: { id: 'u1', email: 'scholar@example.com', emailVerified: true, name: 'Scholar' },
      session: { id: 's1' },
    });
    await page.route('**/sign-in/email', async (route) => {
      signedIn = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: sessionBody,
      });
    });
    await page.route('**/get-session', async (route) => {
      // Page load must stay signed-out so the form is usable; post-login confirm returns session.
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: signedIn ? sessionBody : 'null',
      });
    });
    await page.goto('/login.html?next=launcher.html');
    await page.fill('#email', 'scholar@example.com');
    await page.fill('#password', 'SecurePass12!');
    await page.getByRole('button', { name: /^log in$/i }).click();
    await page.waitForURL(/launcher\.html/);
  });

  test('login SEC-11 when session cookie does not stick', async ({ page }) => {
    await page.route('**/sign-in/email', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: { id: 'u1', email: 'scholar@example.com', emailVerified: true, name: 'Scholar' },
          session: { id: 's1' },
        }),
      });
    });
    await page.route('**/get-session', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: 'null' });
    });
    await page.goto('/login.html');
    await page.fill('#email', 'scholar@example.com');
    await page.fill('#password', 'SecurePass12!');
    await page.getByRole('button', { name: /^log in$/i }).click();
    await expect(page.locator('#alert')).toContainText(/session cookie/i);
  });

  test('login banners for verified and reset query params', async ({ page }) => {
    await page.goto('/login.html?verified=1');
    await expect(page.locator('#alert')).toContainText(/email is verified/i);
    await page.goto('/login.html?reset=1');
    await expect(page.locator('#alert')).toContainText(/password was updated/i);
    await page.goto('/login.html?next=launcher.html');
    await expect(page.locator('#alert')).toContainText(/log in to open Account/i);
  });

  test('login empty email validation', async ({ page }) => {
    await page.goto('/login.html');
    await page.fill('#password', 'SecurePass12!');
    await page.getByRole('button', { name: /^log in$/i }).click();
    await expect(page.locator('#alert')).toContainText(/valid email/i);
  });

  test('signup network failure shows reachability error', async ({ page }) => {
    await page.route('**/sign-up/email', async (route) => {
      await route.abort('failed');
    });
    await page.goto('/signup.html');
    await page.fill('#name', 'Test Scholar');
    await page.fill('#email', 'scholar@example.com');
    await page.fill('#password', 'securepass12');
    await page.check('#terms');
    await page.getByRole('button', { name: /create free account/i }).click();
    await expect(page.locator('#alert')).toContainText(/could not reach the account service/i);
  });

  test('signup duplicate email maps to friendly message', async ({ page }) => {
    await page.route('**/sign-up/email', async (route) => {
      await route.fulfill({
        status: 422,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'USER_ALREADY_EXISTS', message: 'User already exists' }),
      });
    });
    await page.goto('/signup.html');
    await page.fill('#name', 'Test Scholar');
    await page.fill('#email', 'exists@example.com');
    await page.fill('#password', 'securepass12');
    await page.check('#terms');
    await page.getByRole('button', { name: /create free account/i }).click();
    await expect(page.locator('#alert')).toContainText(/try logging in/i);
  });

  test('verify rejects empty and short OTP', async ({ page }) => {
    await page.goto('/verify.html?email=scholar%40example.com');
    await page.getByRole('button', { name: /verify email/i }).click();
    await expect(page.locator('#alert')).toContainText(/6-digit code/i);
    await page.fill('#otp', '12');
    await page.getByRole('button', { name: /verify email/i }).click();
    await expect(page.locator('#alert')).toContainText(/6-digit code/i);
  });

  test('verify wrong OTP and expired OTP', async ({ page }) => {
    await page.route('**/email-otp/verify-email', async (route) => {
      const body = route.request().postDataJSON();
      if (body && body.otp === '000000') {
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ code: 'OTP_EXPIRED', message: 'expired' }),
        });
        return;
      }
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'INVALID_OTP', message: 'bad' }),
      });
    });
    await page.goto('/verify.html?email=scholar%40example.com');
    await page.fill('#otp', '123456');
    await page.getByRole('button', { name: /verify email/i }).click();
    await expect(page.locator('#alert')).toContainText(/not valid/i);

    await page.fill('#otp', '000000');
    await page.getByRole('button', { name: /verify email/i }).click();
    await expect(page.locator('#alert')).toContainText(/expired/i);
  });

  test('verify resend code (mocked)', async ({ page }) => {
    await page.route('**/email-otp/send-verification-otp', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });
    await page.goto('/verify.html?email=scholar%40example.com');
    await page.locator('#resend').click();
    await expect(page.locator('#alert')).toContainText(/new code is on its way/i);
  });

  test('Safari-style missing session cookie shows clear cross-site message', async ({ page }) => {
    // Models WebKit / Safari ITP: sign-in API succeeds but third-party session cookie is dropped.
    await page.route('**/sign-in/email', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: { id: 'u1', email: 'scholar@example.com', emailVerified: true, name: 'Scholar' },
          session: { id: 's1' },
        }),
      });
    });
    await page.route('**/get-session', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: 'null' });
    });
    await page.goto('/login.html');
    await page.fill('#email', 'scholar@example.com');
    await page.fill('#password', 'SecurePass12!');
    await page.getByRole('button', { name: /^log in$/i }).click();
    const alert = page.locator('#alert');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(/session cookie/i);
    await expect(alert).toContainText(/cross-site tracking|third-party cookies/i);
    await expect(alert).toContainText(/Chrome, Firefox, or Edge/i);
  });

  test('reset request empty email and success path', async ({ page }) => {
    await page.route('**/email-otp/request-password-reset', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });
    await page.goto('/reset.html');
    await page.getByRole('button', { name: /send reset code/i }).click();
    await expect(page.locator('#alert')).toContainText(/valid email/i);

    await page.fill('#email', 'scholar@example.com');
    await page.getByRole('button', { name: /send reset code/i }).click();
    await expect(page.locator('#reset-confirm-form')).toBeVisible();
    await expect(page.locator('#reset-intro')).toContainText(/reset code is on its way/i);
  });

  test('reset confirm rejects short password and expired code', async ({ page }) => {
    await page.route('**/email-otp/request-password-reset', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });
    await page.route('**/email-otp/reset-password', async (route) => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'OTP_EXPIRED', message: 'expired' }),
      });
    });
    await page.goto('/reset.html');
    await page.fill('#email', 'scholar@example.com');
    await page.getByRole('button', { name: /send reset code/i }).click();
    await expect(page.locator('#reset-confirm-form')).toBeVisible();

    await page.fill('#otp', '123456');
    await page.fill('#password', 'short');
    await page.getByRole('button', { name: /set new password/i }).click();
    await expect(page.locator('#alert')).toContainText(/12 characters/i);

    await page.fill('#password', 'NewSecurePass1');
    await page.getByRole('button', { name: /set new password/i }).click();
    await expect(page.locator('#alert')).toContainText(/not valid or has expired/i);
  });

  test('reset confirm success redirects to login', async ({ page }) => {
    await page.route('**/email-otp/request-password-reset', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });
    await page.route('**/email-otp/reset-password', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });
    await page.goto('/reset.html');
    await page.fill('#email', 'scholar@example.com');
    await page.getByRole('button', { name: /send reset code/i }).click();
    await page.fill('#otp', '654321');
    await page.fill('#password', 'NewSecurePass1');
    await page.getByRole('button', { name: /set new password/i }).click();
    await page.waitForURL(/login\.html\?reset=1/);
  });

  test('nav CTA swaps to Account & downloads when verified', async ({ page }) => {
    await page.route('**/get-session', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: 'u1',
            email: 'scholar@example.com',
            emailVerified: true,
            name: 'Scholar',
          },
          session: { id: 's1' },
        }),
      });
    });
    await page.goto('/');
    await expect(page.locator('#navcta a')).toHaveText(/Account & downloads/i);
    await expect(page.locator('#navcta a')).toHaveAttribute('href', /launcher\.html/);
  });
});
