/* Lightweight lazy video player — reads videos.json, supports self-hosted + YouTube. */
(function () {
  'use strict';

  function ytId(url) {
    if (!url) return null;
    var m = String(url).match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
    );
    return m ? m[1] : null;
  }

  function playIcon() {
    return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
  }

  function posterEl(item, large) {
    var empty = !(item.src || item.youtube);
    var el = document.createElement('div');
    el.className = 'video-poster' + (empty ? ' coming' : '');
    el.style.backgroundImage = item.poster
      ? 'linear-gradient(180deg,rgba(20,16,14,.25),rgba(20,16,14,.55)),url(' + JSON.stringify(item.poster) + ')'
      : '';
    if (item.poster) {
      el.style.backgroundSize = 'cover';
      el.style.backgroundPosition = 'center';
    }
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'play';
    btn.innerHTML = playIcon();
    btn.setAttribute('aria-label', empty ? (item.title + ' — coming soon') : ('Play ' + item.title));
    if (empty) btn.disabled = true;
    el.appendChild(btn);
    return { root: el, btn: btn, empty: empty };
  }

  function mountPlayer(host, item) {
    host.innerHTML = '';
    var yid = ytId(item.youtube || item.src);
    if (yid) {
      var iframe = document.createElement('iframe');
      iframe.className = 'video-frame';
      iframe.src = 'https://www.youtube-nocookie.com/embed/' + yid + '?autoplay=1&rel=0';
      iframe.title = item.title || 'Scholia video';
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      iframe.allowFullscreen = true;
      iframe.loading = 'lazy';
      host.appendChild(iframe);
      return;
    }
    var video = document.createElement('video');
    video.className = 'video-el';
    video.controls = true;
    video.autoplay = true;
    video.playsInline = true;
    if (item.poster) video.poster = item.poster;
    if (item.srcWebm) {
      var s1 = document.createElement('source');
      s1.src = item.srcWebm;
      s1.type = 'video/webm';
      video.appendChild(s1);
    }
    if (item.src) {
      var s2 = document.createElement('source');
      s2.src = item.src;
      s2.type = 'video/mp4';
      video.appendChild(s2);
    }
    host.appendChild(video);
  }

  function card(item) {
    var art = document.createElement('article');
    art.className = 'video-card';
    var stage = document.createElement('div');
    stage.style.position = 'relative';
    var p = posterEl(item, false);
    stage.appendChild(p.root);
    if (!p.empty) {
      p.btn.addEventListener('click', function () {
        mountPlayer(stage, item);
      });
    }
    art.appendChild(stage);
    var meta = document.createElement('div');
    meta.className = 'video-meta';
    meta.innerHTML =
      '<h3>' +
      escapeHtml(item.title || 'Untitled') +
      '</h3><p>' +
      escapeHtml(item.description || '') +
      '</p>';
    art.appendChild(meta);
    return art;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderHero(host, item) {
    if (!item) {
      host.hidden = true;
      return;
    }
    host.hidden = false;
    host.innerHTML = '';
    var p = posterEl(item, true);
    var title = document.createElement('div');
    title.style.cssText =
      'position:absolute;left:20px;bottom:20px;right:20px;color:#f4ecdc;font-family:var(--serif);font-size:clamp(1.2rem,2.5vw,1.7rem);pointer-events:none;text-shadow:0 1px 8px rgba(0,0,0,.45)';
    title.textContent = item.title || 'Product overview';
    p.root.appendChild(title);
    host.appendChild(p.root);
    if (!p.empty) {
      p.btn.addEventListener('click', function () {
        mountPlayer(host, item);
      });
    }
  }

  function init(manifest) {
    var heroHost = document.querySelector('[data-video-hero]');
    var gallery = document.querySelector('[data-video-gallery]');
    if (heroHost) renderHero(heroHost, manifest.hero || null);
    if (gallery) {
      gallery.innerHTML = '';
      (manifest.gallery || []).forEach(function (item) {
        gallery.appendChild(card(item));
      });
    }
  }

  var root = document.querySelector('[data-videos]');
  if (!root) return;
  var src = root.getAttribute('data-videos') || 'videos.json';
  fetch(src, { credentials: 'same-origin' })
    .then(function (r) {
      if (!r.ok) throw new Error('manifest');
      return r.json();
    })
    .then(init)
    .catch(function () {
      init({
        hero: {
          id: 'overview',
          title: 'Scholia in two minutes',
          description: 'A short overview of the study desk.',
          src: '',
          poster: ''
        },
        gallery: []
      });
    });
})();
