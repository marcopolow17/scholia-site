/* Scholia account flows — Neon Auth (Managed Better Auth) over HTTPS.
   The auth URL is a public endpoint; no secrets live in this site. */
(function () {
  'use strict';
  var AUTH = 'https://ep-young-forest-bo0vurlf.neonauth.c-11.us-east-2.aws.neon.tech/neondb/auth';

  function api(path, opts) {
    opts = opts || {};
    var init = { method: opts.method || (opts.body ? 'POST' : 'GET'), credentials: 'include', headers: { 'Accept': 'application/json' } };
    if (opts.body) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.body); }
    return fetch(AUTH + path, init).then(function (res) {
      return res.text().then(function (t) {
        var data = null; try { data = t ? JSON.parse(t) : null; } catch (e) { data = null; }
        return { ok: res.ok, status: res.status, data: data };
      });
    });
  }

  function getSession() {
    return api('/get-session').then(function (r) { return r.ok ? r.data : null; }).catch(function () { return null; });
  }

  window.ScholiaAuth = {
    getSession: getSession,
    signOut: function () { return api('/sign-out', { method: 'POST', body: {} }); }
  };

  function $(id) { return document.getElementById(id); }
  function show(kind, msg, html) {
    var a = $('alert'); if (!a) return;
    a.className = 'alert alert-' + kind; a.hidden = false;
    if (html) a.innerHTML = msg; else a.textContent = msg;
  }
  function clearAlert() { var a = $('alert'); if (a) a.hidden = true; }
  function busy(form, on, label) {
    var b = form.querySelector('button[type=submit]');
    if (!b) return;
    if (on) { b.dataset.label = b.textContent; b.textContent = label || 'Please wait…'; b.disabled = true; }
    else { b.textContent = b.dataset.label || b.textContent; b.disabled = false; }
  }
  function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
  function msgOf(r, fallback) {
    var d = r.data || {};
    if (r.status === 429) return 'Too many attempts. Please wait a minute and try again.';
    return d.message || fallback;
  }
  function netErr() { show('error', 'Could not reach the account service. Check your connection and try again.'); }
  function nextUrl() {
    var n = new URLSearchParams(location.search).get('next');
    return n === 'launcher.html' ? n : 'launcher.html';
  }
  function rememberEmail(e) { try { sessionStorage.setItem('scholia_verify_email', e); } catch (x) {} }
  function recalledEmail() { try { return sessionStorage.getItem('scholia_verify_email') || ''; } catch (x) { return ''; } }

  /* ---------- Sign up ---------- */
  var su = $('signup-form');
  if (su) su.addEventListener('submit', function (ev) {
    ev.preventDefault(); clearAlert();
    var name = $('name').value.trim(), email = $('email').value.trim().toLowerCase(), pw = $('password').value;
    if (!name) return show('error', 'Please enter your name.');
    if (!validEmail(email)) return show('error', 'Please enter a valid email address.');
    if (pw.length < 8) return show('error', 'Your password must be at least 8 characters.');
    busy(su, true, 'Creating account…');
    api('/sign-up/email', { body: { name: name, email: email, password: pw } }).then(function (r) {
      if (r.ok) {
        rememberEmail(email);
        location.href = 'verify.html?email=' + encodeURIComponent(email);
        return;
      }
      busy(su, false);
      var m = msgOf(r, 'Could not create the account. Please try again.');
      if (/exist/i.test(m)) return show('error', 'An account with this email already exists. <a href="login.html">Log in</a> instead.', true);
      show('error', m);
    }).catch(function () { busy(su, false); netErr(); });
  });

  /* ---------- Log in ---------- */
  var li = $('login-form');
  if (li) {
    var q = new URLSearchParams(location.search);
    if (q.get('next') === 'launcher.html') show('info', 'Please log in to open the Download Launcher.');
    if (q.get('verified') === '1') show('ok', 'Your email is verified. Log in to continue.');
    if (q.get('reset') === '1') show('ok', 'Your password was updated. Log in with your new password.');
    getSession().then(function (s) { if (s && s.user && s.user.emailVerified) location.replace(nextUrl()); });
    li.addEventListener('submit', function (ev) {
      ev.preventDefault(); clearAlert();
      var email = $('email').value.trim().toLowerCase(), pw = $('password').value;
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
          location.href = nextUrl(); return;
        }
        busy(li, false);
        var code = (r.data && r.data.code) || '';
        if (code === 'EMAIL_NOT_VERIFIED' || r.status === 403) {
          rememberEmail(email);
          api('/email-otp/send-verification-otp', { body: { email: email, type: 'email-verification' } }).catch(function () {});
          show('info', 'Please verify your email first. We sent a new code to your inbox. <a href="verify.html?email=' + encodeURIComponent(email) + '">Enter verification code</a>', true);
          return;
        }
        if (r.status === 401 || code === 'INVALID_EMAIL_OR_PASSWORD') return show('error', 'Incorrect email or password.');
        show('error', msgOf(r, 'Could not log in. Please try again.'));
      }).catch(function () { busy(li, false); netErr(); });
    });
  }

  /* ---------- Verify email (6-digit code) ---------- */
  var vf = $('verify-form');
  if (vf) {
    var email = (new URLSearchParams(location.search).get('email') || recalledEmail() || '').trim().toLowerCase();
    if (email) { $('verify-email').textContent = email; rememberEmail(email); }
    else { $('email-field').hidden = false; $('verify-email').textContent = 'your email address'; }
    setTimeout(function () { $('otp').focus(); }, 50);
    $('otp').addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 6); });
    vf.addEventListener('submit', function (ev) {
      ev.preventDefault(); clearAlert();
      var em = email || $('email').value.trim().toLowerCase();
      var otp = $('otp').value.trim();
      if (!validEmail(em)) return show('error', 'Please enter the email address you signed up with.');
      if (!/^\d{6}$/.test(otp)) return show('error', 'Enter the 6-digit code from your email.');
      busy(vf, true, 'Verifying…');
      api('/email-otp/verify-email', { body: { email: em, otp: otp } }).then(function (r) {
        if (r.ok) {
          try { sessionStorage.removeItem('scholia_verify_email'); } catch (x) {}
          return getSession().then(function (s) {
            if (s && s.user) location.href = 'launcher.html';
            else location.href = 'login.html?verified=1';
          });
        }
        busy(vf, false);
        var code = (r.data && r.data.code) || '';
        if (code === 'OTP_EXPIRED') return show('error', 'That code has expired. Send a new code and try again.');
        if (code === 'TOO_MANY_ATTEMPTS') return show('error', 'Too many incorrect attempts. Send a new code and try again.');
        show('error', 'That code is not valid. Check the latest email and try again.');
      }).catch(function () { busy(vf, false); netErr(); });
    });
    $('resend').addEventListener('click', function () {
      clearAlert();
      var em = email || $('email').value.trim().toLowerCase();
      if (!validEmail(em)) return show('error', 'Please enter your email address first.');
      var btn = this; btn.disabled = true;
      api('/email-otp/send-verification-otp', { body: { email: em, type: 'email-verification' } }).then(function (r) {
        if (r.ok) show('ok', 'A new code is on its way to ' + em + '.');
        else show('error', msgOf(r, 'Could not send a new code. Please try again shortly.'));
        setTimeout(function () { btn.disabled = false; }, 30000);
      }).catch(function () { btn.disabled = false; netErr(); });
    });
  }

  /* ---------- Password reset (code) ---------- */
  var rr = $('reset-request-form');
  if (rr) {
    var resetEmail = '';
    rr.addEventListener('submit', function (ev) {
      ev.preventDefault(); clearAlert();
      var em = $('email').value.trim().toLowerCase();
      if (!validEmail(em)) return show('error', 'Please enter a valid email address.');
      busy(rr, true, 'Sending…');
      api('/email-otp/request-password-reset', { body: { email: em } }).then(function (r) {
        busy(rr, false);
        if (!r.ok && r.status !== 400) return show('error', msgOf(r, 'Could not send a reset code.'));
        resetEmail = em;
        rr.hidden = true; $('reset-confirm-form').hidden = false;
        $('reset-intro').textContent = 'If an account exists for ' + em + ', a reset code is on its way. Enter it with your new password.';
      }).catch(function () { busy(rr, false); netErr(); });
    });
    $('reset-confirm-form').addEventListener('submit', function (ev) {
      ev.preventDefault(); clearAlert();
      var f = this, otp = $('otp').value.trim(), pw = $('password').value;
      if (!/^\d{6}$/.test(otp)) return show('error', 'Enter the 6-digit code from your email.');
      if (pw.length < 8) return show('error', 'Your new password must be at least 8 characters.');
      busy(f, true, 'Updating…');
      api('/email-otp/reset-password', { body: { email: resetEmail, otp: otp, password: pw } }).then(function (r) {
        if (r.ok) { location.href = 'login.html?reset=1'; return; }
        busy(f, false);
        show('error', 'That code is not valid or has expired. Request a new code and try again.');
      }).catch(function () { busy(f, false); netErr(); });
    });
  }
})();
