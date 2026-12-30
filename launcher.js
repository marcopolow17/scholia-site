/* Download Launcher: gate on a verified session, then load the latest installer release. */
(function () {
  'use strict';
  var REPO = 'marcopolow17/scholia-site';
  var RELEASES_JSON = 'releases.json';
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

  function showBox(id, kind, msg) {
    var a = $(id);
    if (!a) return;
    a.className = 'alert alert-' + kind;
    a.hidden = false;
    a.textContent = msg;
  }

  function signOutAll(btn) {
    if (!window.confirm('Sign out of all devices? This also signs you out of this browser.')) return;
    if (btn) btn.disabled = true;
    window.ScholiaAuth.signOutAll()
      .catch(function () { return window.ScholiaAuth.signOut(); })
      .then(function () { location.replace('index.html'); });
  }

  if ($('logout-all')) {
    $('logout-all').addEventListener('click', function () { signOutAll(this); });
  }
  if ($('logout-all-panel')) {
    $('logout-all-panel').addEventListener('click', function () { signOutAll(this); });
  }

  var del = $('delete-form');
  if (del) {
    del.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var pw = ($('delete-password') && $('delete-password').value) || '';
      if (!pw) return showBox('delete-alert', 'error', 'Enter your password to delete this account.');
      if (!window.confirm('Delete your Scholia account permanently? This cannot be undone.')) return;
      var btn = del.querySelector('button[type=submit]');
      if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = 'Deleting…'; }
      window.ScholiaAuth.deleteUser(pw).then(function (r) {
        if (r.ok) {
          return window.ScholiaAuth.signOut().catch(function () {}).then(function () {
            location.replace('index.html');
          });
        }
        if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label || 'Delete my account'; }
        if (r.status === 404 || r.status === 501) {
          return showBox(
            'delete-alert',
            'error',
            'Self-serve deletion is not available right now. Email marco.poloni@investmentsbymp.com from your account address and we will delete the account.'
          );
        }
        if (r.status === 401 || r.status === 403) {
          return showBox('delete-alert', 'error', 'Could not delete the account. Check your password and try again.');
        }
        var msg = (r.data && r.data.message) || 'Could not delete the account. Please try again.';
        showBox('delete-alert', 'error', msg);
      }).catch(function () {
        if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label || 'Delete my account'; }
        showBox('delete-alert', 'error', 'Could not reach the account service. Check your connection and try again.');
      });
    });
  }

  function fmtSize(n) {
    if (!n && n !== 0) return '—';
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
  }
  function fmtDate(s) {
    try {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
      var d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(s);
      return d.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' }); } catch (e) { return ''; }
  }
  function setMeta(id, version, file, size) {
    $(id).innerHTML = '';
    [['Version', version], ['File', file], ['Size', size]].forEach(function (row) {
      var dt = document.createElement('dt'); dt.textContent = row[0];
      var dd = document.createElement('dd'); dd.textContent = row[1];
      $(id).appendChild(dt); $(id).appendChild(dd);
    });
  }

  function hashCommand(os, fileName) {
    var file = fileName || (os === 'win' ? 'Scholia_1.0.1_x64-setup.exe' : 'Scholia_1.0.1_universal.dmg');
    if (os === 'win') return 'Get-FileHash .\\' + file;
    return 'shasum -a 256 ~/Downloads/' + file;
  }
  function setHashCmd(os, fileName) {
    var el = $(os + '-hash-cmd');
    if (el) el.textContent = hashCommand(os, fileName);
  }
  function setChecksumUi(os, sha) {
    var box = $(os + '-hash');
    var btn = document.querySelector('[data-copy="' + os + '-sha"]');
    var ready = isValidSha(sha);
    if (box) box.classList.toggle('is-ready', ready);
    if (btn) btn.hidden = !ready;
  }

  function setMacArch(label) {
    var el = $('mac-arch');
    if (el) el.textContent = label;
  }
  function macArchLabel(asset) {
    if (!asset || !asset.name) return 'macOS 12 or later';
    var n = asset.name;
    if (/universal/i.test(n)) return 'Universal (Apple silicon & Intel) · macOS 12 or later';
    if (/aarch64|arm64/i.test(n)) return 'Apple silicon · macOS 12 or later';
    if (/x64|x86_64|intel/i.test(n)) return 'Intel · macOS 12 or later';
    return 'macOS 12 or later';
  }

  function pending(os, version) {
    setMeta(os + '-meta', os === 'mac' ? '—' : (version || '—'), 'Coming soon', '—');
    $(os + '-sha').textContent = 'Available when the build is published';
    $(os + '-sha').classList.remove('skeleton');
    setChecksumUi(os, null);
    var b = $(os + '-btn');
    b.setAttribute('aria-disabled', 'true'); b.removeAttribute('href');
    b.textContent = 'Coming soon / build in progress';
    setHashCmd(os, null);
    if (os === 'mac') {
      setMacArch('Coming soon');
      b.textContent = 'Mac coming soon';
      $('mac-coming').hidden = false;
      $('mac-install').hidden = true;
      $('mac-verify').hidden = true;
    }
  }

  /* Fail-safe: only enable a download when URL, positive size, and SHA-256 are all real. */
  function isPublishedAsset(a) {
    if (!a || !a.name) return false;
    var url = typeof a.browser_download_url === 'string' ? a.browser_download_url.trim() : '';
    if (!/^https:\/\//i.test(url)) return false;
    if (!(typeof a.size === 'number' && a.size > 0)) return false;
    return true;
  }
  function isValidSha(sha) {
    return typeof sha === 'string' && /^[a-f0-9]{64}$/i.test(sha);
  }

  function ready(os, asset, version, sha) {
    setMeta(os + '-meta', version, asset.name, fmtSize(asset.size));
    $(os + '-sha').textContent = sha;
    $(os + '-sha').classList.remove('skeleton');
    setChecksumUi(os, sha);
    var b = $(os + '-btn');
    b.removeAttribute('aria-disabled'); b.href = asset.browser_download_url; b.rel = 'noopener';
    b.textContent = os === 'win' ? 'Download for Windows' : 'Download for macOS';
    setHashCmd(os, asset.name);
    if (os === 'mac') {
      setMacArch(macArchLabel(asset));
      $('mac-coming').hidden = true;
      $('mac-install').hidden = false;
      $('mac-verify').hidden = false;
    }
  }

  function resolveOs(os, asset, version, assets) {
    if (!isPublishedAsset(asset)) {
      pending(os, version);
      return Promise.resolve(false);
    }
    var embedded = digestOf(asset);
    return (embedded ? Promise.resolve(embedded) : shaFromAsset(assets, asset.name)).then(function (sha) {
      if (!isValidSha(sha)) {
        pending(os, version);
        return false;
      }
      ready(os, asset, version, sha.toLowerCase());
      return true;
    });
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

  function isInstallerAsset(a) {
    return !!(a && a.name && /\.(exe|msi|dmg)$/i.test(a.name));
  }
  function hasInstaller(rel) {
    return !!(rel && (rel.assets || []).some(isInstallerAsset));
  }

  /* Newest published release that ships at least one Windows/macOS installer.
     Content-pack-only tags (no .exe/.msi/.dmg) are skipped even if newer. */
  function pickRelease(list) {
    var pub = (list || []).filter(function (r) { return r && !r.draft && hasInstaller(r); });
    pub.sort(function (a, b) {
      return new Date(b.published_at || b.created_at || 0) - new Date(a.published_at || a.created_at || 0);
    });
    return pub[0] || null;
  }

  function releasesFromPayload(data) {
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.releases)) return data.releases;
    return [];
  }

  function pickWinAsset(assets) {
    return assets.find(function (a) { return /\.exe$/i.test(a.name); })
      || assets.find(function (a) { return /\.msi$/i.test(a.name); })
      || null;
  }
  function pickMacAsset(assets) {
    var dmgs = (assets || []).filter(function (a) { return /\.dmg$/i.test(a.name); });
    var universal = dmgs.find(function (a) { return /universal/i.test(a.name); });
    if (universal) return universal;
    var arm = dmgs.find(function (a) { return /aarch64|arm64/i.test(a.name); });
    if (arm) return arm;
    return dmgs[0] || null;
  }

  function applyRelease(rel) {
    var assets = rel ? (rel.assets || []) : [];
    var version = rel ? (rel.version || rel.tag_name || rel.name || '—') : null;
    var win = pickWinAsset(assets);
    var mac = pickMacAsset(assets);

    Promise.all([
      resolveOs('win', win, version, assets),
      resolveOs('mac', mac, version, assets)
    ]).then(function (states) {
      var bothReady = states[0] && states[1];
      var windowsOnly = states[0] && !mac;
      $('pending').hidden = !!(bothReady || windowsOnly);
    });

    if (rel) {
      var when = rel.published_at ? ' · published ' + fmtDate(rel.published_at) : ' · not published yet';
      $('release-line').textContent = (rel.name || rel.tag_name || 'Release') + when;
      $('notes').textContent = (rel.body && rel.body.trim()) || 'No release notes yet.';
    } else {
      $('release-line').textContent = 'No release published yet.';
      $('notes').textContent = 'Release notes will appear here with the first demo build.';
      $('pending').hidden = false;
    }
  }

  function fetchCommittedReleases() {
    return fetch(RELEASES_JSON, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('releases.json returned ' + r.status);
      return r.json();
    }).then(function (data) {
      var rel = pickRelease(releasesFromPayload(data));
      if (!rel) throw new Error('releases.json has no installer release');
      return rel;
    });
  }

  function fetchGithubReleases() {
    return fetch('https://api.github.com/repos/' + REPO + '/releases?per_page=30', { headers: { 'Accept': 'application/vnd.github+json' } })
      .then(function (r) {
        if (r.status === 404) return [];
        if (!r.ok) throw new Error('GitHub returned ' + r.status);
        return r.json();
      })
      .then(function (list) {
        return pickRelease(releasesFromPayload(list));
      });
  }

  function loadRelease() {
    return fetchCommittedReleases().catch(function () {
      return fetchGithubReleases();
    }).then(function (rel) {
      applyRelease(rel);
    }).catch(function () {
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
