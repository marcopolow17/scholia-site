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

  var btn = document.querySelector('.menu-btn');
  var links = document.getElementById('navlinks');
  if (links && !links.querySelector('[data-nav-login]')) {
    var loginItem = document.createElement('li');
    loginItem.className = 'nav-mobile-only';
    loginItem.innerHTML = '<a href="login.html" data-nav-login>Log in</a>';
    links.appendChild(loginItem);
  }
  if (btn && links) {
    btn.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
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
            : '<a class="btn btn-primary" href="launcher.html">Account &amp; downloads</a>';
        }
      })
      .catch(function () {});
  }
})();
