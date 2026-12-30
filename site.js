/* Shared UI: frame-busting, mobile menu, header session state. */
(function () {
  'use strict';

  try {
    if (window.top !== window.self) {
      window.top.location = window.self.location.href;
    }
  } catch (e) {
    document.documentElement.innerHTML = '';
    throw new Error('Framing not allowed');
  }

  /* Prefer root-relative links when the page itself uses them (e.g. 404 on nested paths). */
  var assetRoot =
    document.querySelector('link[rel="stylesheet"][href^="/"], script[src^="/"]') ? '/' : '';

  var btn = document.querySelector('.menu-btn');
  var links = document.getElementById('navlinks');
  if (links && !links.querySelector('[data-nav-login]')) {
    var loginItem = document.createElement('li');
    loginItem.className = 'nav-mobile-only';
    loginItem.innerHTML =
      '<a href="' + assetRoot + 'login.html" data-nav-login>Log in</a>';
    links.appendChild(loginItem);
  }
  function setMenuOpen(open) {
    if (!btn || !links) return;
    links.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  if (btn && links) {
    btn.addEventListener('click', function () {
      setMenuOpen(!links.classList.contains('open'));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && links.classList.contains('open')) {
        setMenuOpen(false);
        btn.focus();
      }
    });
  }

  var cta = document.getElementById('navcta');
  if (cta && window.ScholiaAuth) {
    var gated = document.body.classList.contains('gated');
    window.ScholiaAuth.getSession()
      .then(function (s) {
        if (s && s.user && s.user.emailVerified) {
          cta.innerHTML = gated
            ? ''
            : '<a class="btn btn-primary" href="' +
              assetRoot +
              'launcher.html">Account &amp; downloads</a>';
        }
      })
      .catch(function () {});
  }
})();
