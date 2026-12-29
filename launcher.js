/* Download Launcher: gate on a verified session, then read the latest GitHub release. */
(function () {
  'use strict';
  var REPO = 'marcopolow17/scholia-site';
  var $ = function (id) { return document.getElementById(id); };

  function gate() {
    return window.ScholiaAuth.getSession().then(function (s) {
      if (!s || !s.user) { location.replace('login.html?next=launcher.html'); return null; }
      if (s.user.emailVerified === false) { location.replace('verify.html?email=' + encodeURIComponent(s.user.email || '')); return null; }
      $('user-email').textContent = s.user.email || 'Signed in';
      $('user-email').classList.remove('skeleton');
      document.body.classList.remove('gated');
      return s;
    });
  }

  $('logout').addEventListener('click', function () {
    var b = this; b.disabled = true;
    window.ScholiaAuth.signOut().catch(function () {}).then(function () { location.replace('index.html'); });
  });

  function fmtSize(n) {
    if (!n && n !== 0) return '—';
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
  }
  function fmtDate(s) {
    try { return new Date(s).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' }); } catch (e) { return ''; }
  }
  function setMeta(id, version, file, size) {
    $(id).innerHTML = '';
    [['Version', version], ['File', file], ['Size', size]].forEach(function (row) {
      var dt = document.createElement('dt'); dt.textContent = row[0];
      var dd = document.createElement('dd'); dd.textContent = row[1];
      $(id).appendChild(dt); $(id).appendChild(dd);
    });
  }
  function pending(os, version) {
    setMeta(os + '-meta', version || '—', 'Coming soon', '—');
    $(os + '-sha').textContent = 'Available when the build is published';
    var b = $(os + '-btn');
    b.setAttribute('aria-disabled', 'true'); b.removeAttribute('href');
    b.textContent = os === 'win' ? 'Windows build coming soon' : 'macOS build coming soon';
  }
  function ready(os, asset, version, sha) {
    setMeta(os + '-meta', version, asset.name, fmtSize(asset.size));
    $(os + '-sha').textContent = sha || 'Not published for this file';
    $(os + '-sha').classList.remove('skeleton');
    var b = $(os + '-btn');
    b.removeAttribute('aria-disabled'); b.href = asset.browser_download_url; b.rel = 'noopener';
    b.textContent = os === 'win' ? 'Download for Windows' : 'Download for macOS';
  }

  function shaFromAsset(assets, fileName) {
    // Look for "<file>.sha256", "<file>.sha256.txt" or a SHA256SUMS-style file.
    var exact = assets.find(function (a) { return a.name.toLowerCase() === (fileName + '.sha256').toLowerCase() || a.name.toLowerCase() === (fileName + '.sha256.txt').toLowerCase(); });
    var sums = assets.find(function (a) { return /sha256(sums)?(\.txt)?$/i.test(a.name) && !/\.(exe|msi|dmg)\./i.test(a.name); });
    var src = exact || sums;
    if (!src) return Promise.resolve(null);
    return fetch(src.browser_download_url).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      var lines = t.split(/\r?\n/);
      var line = exact ? lines[0] : (lines.find(function (l) { return l.indexOf(fileName) !== -1; }) || '');
      var m = line.match(/\b[a-fA-F0-9]{64}\b/);
      return m ? m[0].toLowerCase() : null;
    }).catch(function () { return null; });
  }
  function digestOf(a) {
    if (a && typeof a.digest === 'string' && a.digest.indexOf('sha256:') === 0) return a.digest.slice(7).toLowerCase();
    return null;
  }

  function pickRelease(list) {
    var pub = (list || []).filter(function (r) { return !r.draft; });
    pub.sort(function (a, b) { return new Date(b.published_at || b.created_at) - new Date(a.published_at || a.created_at); });
    return pub[0] || null;
  }

  function loadRelease() {
    return fetch('https://api.github.com/repos/' + REPO + '/releases?per_page=10', { headers: { 'Accept': 'application/vnd.github+json' } })
      .then(function (r) {
        if (r.status === 404) return [];
        if (!r.ok) throw new Error('GitHub returned ' + r.status);
        return r.json();
      })
      .then(function (list) {
        var rel = pickRelease(list);
        var assets = rel ? (rel.assets || []) : [];
        var version = rel ? (rel.tag_name || rel.name || '—') : null;
        var win = assets.find(function (a) { return /\.exe$/i.test(a.name); }) || assets.find(function (a) { return /\.msi$/i.test(a.name); });
        var mac = assets.find(function (a) { return /\.dmg$/i.test(a.name); });

        if (!win && !mac) {
          $('pending').hidden = false;
          pending('win', version); pending('mac', version);
        } else {
          if (win) {
            var ws = digestOf(win);
            (ws ? Promise.resolve(ws) : shaFromAsset(assets, win.name)).then(function (s) { ready('win', win, version, s); });
          } else pending('win', version);
          if (mac) {
            var ms = digestOf(mac);
            (ms ? Promise.resolve(ms) : shaFromAsset(assets, mac.name)).then(function (s) { ready('mac', mac, version, s); });
          } else pending('mac', version);
          if (!win || !mac) $('pending').hidden = false;
        }

        if (rel) {
          $('release-line').textContent = (rel.name || rel.tag_name) + (rel.published_at ? ' · published ' + fmtDate(rel.published_at) : '');
          $('notes').textContent = (rel.body && rel.body.trim()) || 'No release notes yet.';
        } else {
          $('release-line').textContent = 'No release published yet.';
          $('notes').textContent = 'Release notes will appear here with the first demo build.';
        }
      })
      .catch(function (e) {
        var er = $('release-error'); er.hidden = false;
        er.textContent = 'Could not load release information right now. Please refresh in a moment.';
        pending('win'); pending('mac');
        $('release-line').textContent = ''; $('notes').textContent = '—';
      });
  }

  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var t = $(btn.dataset.copy).textContent.trim();
      if (!/^[a-f0-9]{64}$/.test(t) || !navigator.clipboard) return;
      navigator.clipboard.writeText(t).then(function () { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy'; }, 1500); });
    });
  });

  gate().then(function (s) { if (s) return loadRelease(); });
})();
