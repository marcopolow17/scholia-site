/* Scholia account flows — Neon Auth (Managed Better Auth) over HTTPS.
   The auth URL is a public endpoint; no secrets live in this site. */
(function () {
  'use strict';
  var AUTH = 'https://ep-young-forest-bo0vurlf.neonauth.c-11.us-east-2.aws.neon.tech/neondb/auth';

  function api(path, opts) {
    opts = opts || {};
    var init = {
      method: opts.method || (opts.body ? 'POST' : 'GET'),
      credentials: 'include',
      headers: { Accept: 'application/json' }
    };
    if (opts.body) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(opts.body);
    }
    return fetch(AUTH + path, init).then(function (res) {
      return res.text().then(function (t) {
        var data = null;
        try { data = t ? JSON.parse(t) : null; } catch (e) { data = null; }
        return { ok: res.ok, status: res.status, data: data };
      });
    });
  }

  function getSession() {
    return api('/get-session').then(function (r) { return r.ok ? r.data : null; }).catch(function () { return null; });
  }

  window.ScholiaAuth = {
    AUTH: AUTH,
    getSession: getSession,
    signOut: function () { return api('/sign-out', { method: 'POST', body: {} }); },
    /* Revoke every session for this user, including the current browser. */
    signOutAll: function () {
      return api('/revoke-sessions', { method: 'POST', body: {} }).then(function (r) {
        if (!r.ok) return api('/sign-out', { method: 'POST', body: {} });
        return r;
      });
    },
    deleteUser: function (password) {
      return api('/delete-user', { method: 'POST', body: { password: password } });
    },
    api: api
  };

  function $(id) { return document.getElementById(id); }
  function show(kind, msg, html) {
    var a = $('alert');
    if (!a) return;
    a.className = 'alert alert-' + kind;
    a.hidden = false;
    if (html) a.innerHTML = msg; else a.textContent = msg;
  }
  function clearAlert() {
    var a = $('alert');
    if (a) a.hidden = true;
  }
  function busy(form, on, label) {
    var b = form.querySelector('button[type=submit]');
    if (!b) return;
    if (on) {
      b.dataset.label = b.textContent;
      b.textContent = label || 'Please wait…';
      b.disabled = true;
    } else {
      b.textContent = b.dataset.label || b.textContent;
      b.disabled = false;
    }
  }
  function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
  function msgOf(r, fallback) {
    var d = r.data || {};
    if (r.status === 429) return 'Too many attempts. Please wait a minute and try again.';
    var code = String(d.code || '');
    var message = String(d.message || '').trim();
    if (
      code === 'VALIDATION_ERROR' ||
      /\[body\./i.test(message) ||
      /Invalid email/i.test(message)
    ) {
      return 'Please check your details and try again.';
    }
    if (!message || /^(Bad request|Internal server error|Unauthorized|Forbidden)$/i.test(message)) {
      return fallback;
    }
    if (/^\[/.test(message)) return fallback;
    return message;
  }
  function netErr() {
    show('error', 'Could not reach the account service. Check your connection and try again.');
  }
  function nextUrl() {
    var n = new URLSearchParams(location.search).get('next');
    return n === 'launcher.html' ? n : 'launcher.html';
  }

  /* SEC-11: session cookie detection */
  var SESSION_COOKIE_LOST_MSG =
    'Sign-in appeared to succeed, but this browser did not keep the session cookie. ' +
    'This is common when the sign-in service is on a different host than this site. ' +
    'Allow cross-site tracking (or third-party cookies) for this site, or use Chrome, Firefox, or Edge.';

  function sessionLooksPresent(s) {
    return !!(s && s.user);
  }

  function confirmSessionAfterLogin() {
    return getSession().then(function (s) {
      return sessionLooksPresent(s) ? s : null;
    });
  }
  function rememberEmail(e) {
    try { sessionStorage.setItem('scholia_verify_email', e); } catch (x) {}
  }
  function recalledEmail() {
    try { return sessionStorage.getItem('scholia_verify_email') || ''; } catch (x) { return ''; }
  }
  /* Canonical post-verify redirect target for Neon Auth link emails. */
  var VERIFY_CALLBACK_PATH = 'auth-callback.html';

  function callbackUrl(path) {
    try {
      return new URL(path || VERIFY_CALLBACK_PATH, location.href).href;
    } catch (e) {
      return location.origin + '/' + (path || VERIFY_CALLBACK_PATH);
    }
  }

  function verifyCallbackUrl() {
    return callbackUrl(VERIFY_CALLBACK_PATH);
  }

  /* Password helpers: strength meter + show/hide */
  function scorePassword(pw) {
    if (!pw) return 0;
    var s = 0;
    if (pw.length >= 12) s++;
    if (pw.length >= 16) s++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
    if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) s++;
    return Math.min(4, s);
  }
  function strengthLabel(score) {
    return ['', 'Weak', 'Fair', 'Good', 'Strong'][score] || '';
  }
  function wirePasswordUI() {
    document.querySelectorAll('[data-pw-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-pw-toggle');
        var input = $(id);
        if (!input) return;
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.textContent = show ? 'Hide' : 'Show';
        btn.setAttribute('aria-pressed', String(show));
      });
    });
    var pw = $('password');
    var meter = $('pw-meter');
    var label = $('pw-score');
    if (pw && meter) {
      pw.addEventListener('input', function () {
        var s = scorePassword(pw.value);
        meter.dataset.score = String(s);
        if (label) label.textContent = strengthLabel(s);
      });
    }
  }
  wirePasswordUI();

  /* ---------- Sign up ---------- */
  var su = $('signup-form');
  if (su) {
    su.addEventListener('submit', function (ev) {
      ev.preventDefault();
      clearAlert();
      var name = $('name').value.trim();
      var email = $('email').value.trim().toLowerCase();
      var pw = $('password').value;
      var terms = $('terms');
      if (!name) return show('error', 'Please enter your name.');
      if (!validEmail(email)) return show('error', 'Please enter a valid email address.');
      if (!pw.trim() || pw.length < 12) return show('error', 'Your password must be at least 12 characters.');
      if (terms && !terms.checked) return show('error', 'Please accept the Terms of Service and Privacy Policy.');
      busy(su, true, 'Creating account…');
      api('/sign-up/email', {
        body: {
          name: name,
          email: email,
          password: pw,
          callbackURL: verifyCallbackUrl()
        }
      }).then(function (r) {
        if (r.ok) {
          rememberEmail(email);
          /* Best-effort: also request a 6-digit code so both link and OTP work when available. */
          api('/email-otp/send-verification-otp', {
            body: { email: email, type: 'email-verification' }
          }).catch(function () {});
          location.href = 'verify.html?email=' + encodeURIComponent(email);
          return;
        }
        busy(su, false);
        var m = msgOf(r, 'Could not create the account. Please try again.');
        if (/exist/i.test(m) || /already/i.test(m) || (r.data && /USER_ALREADY_EXISTS/i.test(String(r.data.code || '')))) {
          return show('error', 'Could not create the account with that email. Try logging in, or use a different email.');
        }
        show('error', m);
      }).catch(function () { busy(su, false); netErr(); });
    });
  }

  /* ---------- Log in ---------- */
  var li = $('login-form');
  if (li) {
    var q = new URLSearchParams(location.search);
    if (q.get('next') === 'launcher.html') show('info', 'Please log in to open Account & downloads.');
    if (q.get('verified') === '1') show('ok', 'Your email is verified. Log in to continue.');
    if (q.get('reset') === '1') show('ok', 'Your password was updated. Log in with your new password.');
    getSession().then(function (s) {
      if (s && s.user && s.user.emailVerified) location.replace(nextUrl());
    });
    li.addEventListener('submit', function (ev) {
      ev.preventDefault();
      clearAlert();
      var email = $('email').value.trim().toLowerCase();
      var pw = $('password').value;
      if (!validEmail(email)) return show('error', 'Please enter a valid email address.');
      if (!pw) return show('error', 'Please enter your password.');
      busy(li, true, 'Logging in…');
      api('/sign-in/email', { body: { email: email, password: pw } }).then(function (r) {
        if (r.ok && r.data && r.data.user) {
          if (r.data.user.emailVerified === false) {
            rememberEmail(email);
            location.href = 'verify.html?email=' + encodeURIComponent(email);
            return;
          }
          /* SEC-11: session cookie detection — confirm the cookie survived before redirect. */
          return confirmSessionAfterLogin().then(function (session) {
            if (!session) {
              busy(li, false);
              show('error', SESSION_COOKIE_LOST_MSG);
              return;
            }
            location.href = nextUrl();
          });
        }
        busy(li, false);
        var code = (r.data && r.data.code) || '';
        if (code === 'EMAIL_NOT_VERIFIED' || r.status === 403) {
          rememberEmail(email);
          api('/email-otp/send-verification-otp', {
            body: { email: email, type: 'email-verification' }
          }).catch(function () {});
          show(
            'info',
            'Please verify your email first. We sent a new code to your inbox. <a href="verify.html?email=' +
              encodeURIComponent(email) +
              '">Enter verification code</a>',
            true
          );
          return;
        }
        if (r.status === 401 || code === 'INVALID_EMAIL_OR_PASSWORD') {
          return show('error', 'Incorrect email or password.');
        }
        show('error', msgOf(r, 'Could not log in. Please try again.'));
      }).catch(function () { busy(li, false); netErr(); });
    });
  }

  /* ---------- Verify email: OTP + link callback ---------- */
  var vf = $('verify-form');
  var onCallbackPage = /auth-callback\.html$/i.test(location.pathname) || !!$('callback-copy');
  if (vf || $('verify-link-status') || onCallbackPage) {
    var params = new URLSearchParams(location.search);
    var email = (params.get('email') || recalledEmail() || '').trim().toLowerCase();
    var token = params.get('token');
    var err = params.get('error');
    var via = params.get('via');
    var isCallbackLanding = onCallbackPage || via === 'link' || !!token || !!err;

    if ($('verify-email') && email) {
      $('verify-email').textContent = email;
      rememberEmail(email);
    } else if ($('verify-email') && !email) {
      if ($('email-field')) $('email-field').hidden = false;
      $('verify-email').textContent = 'your email address';
    }

    function showCallbackActions() {
      var actions = $('callback-actions');
      if (actions) actions.hidden = false;
    }

    function goAfterVerify() {
      try { sessionStorage.removeItem('scholia_verify_email'); } catch (x) {}
      return getSession().then(function (s) {
        if (s && s.user) location.href = 'launcher.html';
        else location.href = 'login.html?verified=1';
      });
    }

    /* Link callback: Neon Auth redirects here after /verify-email, or we receive ?token= */
    function handleLinkFlow() {
      var status = $('verify-link-status');
      var copy = $('callback-copy');

      if (err) {
        var friendly =
          err === 'TOKEN_EXPIRED' || err === 'token_expired' || /expired/i.test(err)
            ? 'That verification link has expired. Request a new one or enter a 6-digit code instead.'
            : 'That verification link is not valid. Request a new one or enter a 6-digit code instead.';
        show('error', friendly);
        if (status) status.hidden = true;
        if (copy) copy.textContent = 'We could not confirm this link.';
        showCallbackActions();
        return Promise.resolve();
      }

      if (token) {
        if (status) {
          status.hidden = false;
          status.textContent = 'Confirming your email…';
        }
        if (copy) copy.textContent = 'Finishing verification with Scholia Auth…';
        /* Hand token to Neon Auth so the session cookie is set, then return here. */
        location.replace(
          AUTH +
            '/verify-email?token=' +
            encodeURIComponent(token) +
            '&callbackURL=' +
            encodeURIComponent(verifyCallbackUrl())
        );
        return Promise.resolve();
      }

      if (!isCallbackLanding) {
        return getSession().then(function (s) {
          if (s && s.user && s.user.emailVerified) {
            show('ok', 'Your email is already verified.');
            setTimeout(function () { location.href = 'launcher.html'; }, 600);
          }
        });
      }

      if (status) {
        status.hidden = false;
        status.textContent = 'Checking your session…';
      }
      if (copy) copy.textContent = 'Checking whether your email is verified…';

      return getSession().then(function (s) {
        if (s && s.user && s.user.emailVerified) {
          show('ok', 'Email verified. Opening Account & downloads…');
          if (copy) copy.textContent = 'You are verified. Redirecting…';
          if (status) status.textContent = 'Success';
          return goAfterVerify();
        }
        show(
          'info',
          'If you just clicked a verification link, wait a moment and refresh — or <a href="verify.html">enter a 6-digit code</a>.',
          true
        );
        if (copy) {
          copy.textContent = 'No verified session yet. You can open the launcher after verifying, or enter a code.';
        }
        if (status) status.hidden = true;
        showCallbackActions();
      });
    }

    handleLinkFlow();

    if ($('otp') && !onCallbackPage) {
      setTimeout(function () { $('otp').focus(); }, 50);
      $('otp').addEventListener('input', function () {
        this.value = this.value.replace(/\D/g, '').slice(0, 6);
      });
    }

    if (vf) {
      vf.addEventListener('submit', function (ev) {
        ev.preventDefault();
        clearAlert();
        var em = email || ($('email') && $('email').value.trim().toLowerCase()) || '';
        var otp = $('otp').value.trim();
        if (!validEmail(em)) return show('error', 'Please enter the email address you signed up with.');
        if (!/^\d{6}$/.test(otp)) return show('error', 'Enter the 6-digit code from your email.');
        busy(vf, true, 'Verifying…');
        api('/email-otp/verify-email', { body: { email: em, otp: otp } }).then(function (r) {
          if (r.ok) return goAfterVerify();
          busy(vf, false);
          var code = (r.data && r.data.code) || '';
          if (code === 'OTP_EXPIRED') return show('error', 'That code has expired. Send a new code and try again.');
          if (code === 'TOO_MANY_ATTEMPTS') {
            return show('error', 'Too many incorrect attempts. Send a new code and try again.');
          }
          show('error', 'That code is not valid. Check the latest email and try again.');
        }).catch(function () { busy(vf, false); netErr(); });
      });
    }

    var resend = $('resend');
    if (resend) {
      resend.addEventListener('click', function () {
        clearAlert();
        var em = email || ($('email') && $('email').value.trim().toLowerCase()) || '';
        if (!validEmail(em)) return show('error', 'Please enter your email address first.');
        var btn = this;
        btn.disabled = true;
        api('/email-otp/send-verification-otp', {
          body: { email: em, type: 'email-verification' }
        }).then(function (r) {
          if (r.ok) show('ok', 'A new code is on its way to ' + em + '.');
          else show('error', msgOf(r, 'Could not send a new code. Please try again shortly.'));
          setTimeout(function () { btn.disabled = false; }, 30000);
        }).catch(function () { btn.disabled = false; netErr(); });
      });
    }

    var resendLink = $('resend-link');
    if (resendLink) {
      resendLink.addEventListener('click', function () {
        clearAlert();
        var em = email || ($('email') && $('email').value.trim().toLowerCase()) || '';
        if (!validEmail(em)) return show('error', 'Please enter your email address first.');
        var btn = this;
        btn.disabled = true;
        api('/send-verification-email', {
          body: { email: em, callbackURL: verifyCallbackUrl() }
        }).then(function (r) {
          if (r.ok) {
            show('ok', 'A new verification link is on its way to ' + em + '.');
          } else {
            show(
              'info',
              msgOf(r, 'Could not send a link right now.') +
                ' You can still use a 6-digit code from the Enter code tab.'
            );
          }
          setTimeout(function () { btn.disabled = false; }, 30000);
        }).catch(function () { btn.disabled = false; netErr(); });
      });
    }

    /* Mode tabs */
    document.querySelectorAll('[data-verify-mode]').forEach(function (tab) {
      tab.addEventListener('click', function () {
        var mode = tab.getAttribute('data-verify-mode');
        document.querySelectorAll('[data-verify-mode]').forEach(function (t) {
          t.setAttribute('aria-selected', String(t === tab));
        });
        document.querySelectorAll('.verify-panel').forEach(function (p) {
          p.hidden = p.id !== 'panel-' + mode;
        });
      });
    });
  }

  /* ---------- Password reset (code) ---------- */
  var rr = $('reset-request-form');
  if (rr) {
    var resetEmail = '';
    rr.addEventListener('submit', function (ev) {
      ev.preventDefault();
      clearAlert();
      var em = $('email').value.trim().toLowerCase();
      if (!validEmail(em)) return show('error', 'Please enter a valid email address.');
      busy(rr, true, 'Sending…');
      api('/email-otp/request-password-reset', { body: { email: em } }).then(function (r) {
        busy(rr, false);
        if (!r.ok && r.status !== 400) return show('error', msgOf(r, 'Could not send a reset code.'));
        resetEmail = em;
        rr.hidden = true;
        $('reset-confirm-form').hidden = false;
        $('reset-intro').textContent =
          'If an account exists for ' + em + ', a reset code is on its way. Enter it with your new password.';
      }).catch(function () { busy(rr, false); netErr(); });
    });
    $('reset-confirm-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      clearAlert();
      var f = this;
      var otp = $('otp').value.trim();
      var pw = $('password').value;
      if (!/^\d{6}$/.test(otp)) return show('error', 'Enter the 6-digit code from your email.');
      if (!pw.trim() || pw.length < 12) return show('error', 'Your new password must be at least 12 characters.');
      busy(f, true, 'Updating…');
      api('/email-otp/reset-password', {
        body: { email: resetEmail, otp: otp, password: pw }
      }).then(function (r) {
        if (r.ok) {
          location.href = 'login.html?reset=1';
          return;
        }
        busy(f, false);
        show('error', 'That code is not valid or has expired. Request a new code and try again.');
      }).catch(function () { busy(f, false); netErr(); });
    });
  }
})();
