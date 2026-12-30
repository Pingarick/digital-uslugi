/* review.js — виджет клиентских правок по сайту.
 *
 * Заказчик открывает сайт по ссылке вида  site.ru/?review=TOKEN
 * и может: выделить область (рамка или элемент), получить скриншот с обводкой,
 * написать комментарий и отправить. Исполнитель видит метки на странице
 * и список правок в панели (или в admin.html).
 *
 * Подключение на сайт:
 *   <script src="review.js"
 *           data-review-token="k7f2"
 *           data-api="https://<project>.supabase.co/functions/v1/review-comment"
 *           data-anon-key="<publishable key>"></script>
 * Без data-api правки хранятся в localStorage браузера (демо-режим).
 * data-always="1" — кнопка видна всегда, без ?review=.
 * data-no-shot="1" — не делать скриншот (только координаты и комментарий).
 */
(function () {
  'use strict';

  if (window.ReviewWidget && window.ReviewWidget.__mounted) return;

  var script = document.currentScript || document.querySelector('script[src*="review.js"]');
  if (!script) return;

  var CFG = {
    token: script.getAttribute('data-review-token') || '',
    api: script.getAttribute('data-api') || '',
    anonKey: script.getAttribute('data-anon-key') || '',
    page: script.getAttribute('data-page') || '',
    always: script.getAttribute('data-always') === '1',
    noShot: script.getAttribute('data-no-shot') === '1'
  };
  var scriptUrl = new URL(script.src, location.href);
  var VENDOR_URL = new URL(script.getAttribute('data-vendor') || 'vendor/html2canvas.min.js', scriptUrl).href;

  var LS_KEY = 'rw_comments_v1';
  var SESSION_KEY = 'rw_on_' + (CFG.token || 'open');
  var PRIO_LABEL = { minor: 'Мелочь', normal: 'Обычная', urgent: 'Срочно' };
  var V_MAX = 10;
  var PAD = 48;

  var S = {
    mounted: false,
    active: false,
    picking: false,
    tool: 'rect',
    draft: null,
    drag: null,
    hoverEl: null,
    comments: [],
    filter: 'open',
    panelOpen: false,
    busy: false,
    thumbPromise: null,
    vendorPromise: null,
    focusId: null
  };

  var host = null, root = null, el = {};
  var toastTimer = 0;

  /* ---------- утилиты ---------- */

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function cssEscape(s) {
    if (window.CSS && CSS.escape) return CSS.escape(s);
    return String(s).replace(/[^a-zA-Z0-9_-]/g, '\\$&');
  }

  function uid() {
    return 'rw_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function pageKey() {
    return CFG.page || location.pathname || '/';
  }

  function cleanUrl() {
    try {
      var u = new URL(location.href);
      u.searchParams.delete('review');
      if (u.hash.indexOf('review=') >= 0) u.hash = '';
      return u.toString();
    } catch (e) { return location.href; }
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function fmtTime(iso) {
    try {
      var d = new Date(iso);
      var now = new Date();
      var same = d.toDateString() === now.toDateString();
      var hh = String(d.getHours()).padStart(2, '0');
      var mm = String(d.getMinutes()).padStart(2, '0');
      return same ? hh + ':' + mm : d.getDate() + '.' + String(d.getMonth() + 1).padStart(2, '0') + ' ' + hh + ':' + mm;
    } catch (e) { return ''; }
  }

  function toast(text) {
    if (!el.toast) return;
    el.toast.textContent = text;
    el.toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('is-show'); }, 2600);
  }

  /* ---------- активация ---------- */

  function checkActive() {
    var t = null;
    try {
      var p = new URLSearchParams(location.search);
      t = p.get('review');
    } catch (e) { /* старые браузеры */ }
    if (t === null && location.hash.indexOf('#review=') === 0) t = location.hash.slice(8);
    if (t !== null && (!CFG.token || t === CFG.token)) {
      try { sessionStorage.setItem(SESSION_KEY, '1'); } catch (e) {}
      try { history.replaceState(null, '', cleanUrl()); } catch (e) {}
      return true;
    }
    if (CFG.always) return true;
    try { return sessionStorage.getItem(SESSION_KEY) === '1'; } catch (e) { return false; }
  }

  /* ---------- хранилище ---------- */

  function loadLocal() {
    try {
      var arr = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function saveLocal(list) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(list));
    } catch (e) {
      // переполнение квоты: срезаем миниатюры у решённых правок и пробуем снова
      try {
        var slim = list.map(function (c) {
          if (c.thumb && (c.status === 'done' || c.pending === false)) {
            var copy = Object.assign({}, c); copy.thumb = ''; return copy;
          }
          return c;
        });
        localStorage.setItem(LS_KEY, JSON.stringify(slim));
      } catch (e2) { /* молча */ }
    }
  }

  function apiHeaders(extra) {
    var h = Object.assign({ 'Content-Type': 'application/json' }, extra || {});
    if (CFG.anonKey) {
      h['apikey'] = CFG.anonKey;
      h['Authorization'] = 'Bearer ' + CFG.anonKey;
    }
    return h;
  }

  function apiPost(body) {
    if (!CFG.api) return Promise.reject(new Error('no_api'));
    return fetch(CFG.api, {
      method: 'POST',
      headers: apiHeaders(),
      body: JSON.stringify(Object.assign({ token: CFG.token }, body))
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false, error: 'bad_json' }; });
    }).then(function (data) {
      if (!data || !data.ok) throw new Error((data && data.error) || 'api_error');
      return data;
    });
  }

  function apiList() {
    if (!CFG.api) return Promise.resolve(null);
    var u = CFG.api + (CFG.api.indexOf('?') >= 0 ? '&' : '?') +
      'token=' + encodeURIComponent(CFG.token) +
      '&page=' + encodeURIComponent(pageKey());
    return fetch(u, { headers: apiHeaders() })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !data.ok) throw new Error('api_list');
        return Array.isArray(data.comments) ? data.comments : [];
      });
  }

  function mergeComments(local, remote) {
    var map = {};
    var order = [];
    function put(c) {
      if (!c || !c.id) return;
      if (!map[c.id]) { map[c.id] = c; order.push(c.id); return; }
      var prev = map[c.id];
      // сервер главнее по статусу, локальная миниатюра сохраняется, если на сервере пусто
      map[c.id] = Object.assign({}, prev, c, {
        thumb: c.thumb || prev.thumb || '',
        pending: c.pending === undefined ? false : c.pending
      });
    }
    local.forEach(put);
    (remote || []).forEach(function (r) {
      var copy = Object.assign({}, r, { pending: false });
      put(copy);
    });
    return order.map(function (id) { return map[id]; })
      .sort(function (a, b) { return String(a.createdAt).localeCompare(String(b.createdAt)); });
  }

  function pageComments() {
    var pk = pageKey();
    return S.comments.filter(function (c) { return !c.page || c.page === pk; });
  }

  function visibleComments() {
    return pageComments().filter(function (c) {
      return S.filter === 'all' ? true : c.status !== 'done';
    });
  }

  // номер открытой правки (совпадает на метке и в карточке панели)
  function numbering() {
    var map = {};
    var n = 0;
    pageComments().forEach(function (c) {
      if (c.status !== 'done') map[c.id] = ++n;
    });
    return map;
  }

  function refreshAll() {
    var local = loadLocal();
    S.comments = mergeComments(local, S._remote || []);
    saveLocal(S.comments);
    renderPins();
    renderPanel();
    updateBadge();
  }

  function loadRemote() {
    if (!CFG.api) { refreshAll(); return Promise.resolve(); }
    return apiList().then(function (list) {
      S._remote = list;
      refreshAll();
      // досылаем то, что не ушло в прошлый раз
      var pending = S.comments.filter(function (c) { return c.pending && c.page === pageKey(); });
      pending.forEach(function (c) {
        apiPost({ action: 'create', item: c }).then(function () {
          c.pending = false;
          saveLocal(S.comments);
          updateBadge();
        }).catch(function () {});
      });
    }).catch(function () { refreshAll(); });
  }

  /* ---------- определение элемента ---------- */

  function elementAt(x, y) {
    var list = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)];
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e || e === host || e === document.documentElement) continue;
      if (host && (e === host || (host.contains && host.contains(e)))) continue;
      return e;
    }
    return null;
  }

  function cssPath(node) {
    if (!node || node.nodeType !== 1) return '';
    if (node === document.body) return 'body';
    var parts = [];
    var cur = node;
    var depth = 0;
    while (cur && cur.nodeType === 1 && cur !== document.documentElement && depth < 5) {
      if (cur.id && cur.id.length < 40 && document.querySelectorAll('#' + cssEscape(cur.id)).length === 1) {
        parts.unshift('#' + cssEscape(cur.id));
        break;
      }
      var part = cur.tagName.toLowerCase();
      var cls = (typeof cur.className === 'string' ? cur.className : '').trim().split(/\s+/)
        .filter(function (c) { return c && !/^(is-|has-)/.test(c); }).slice(0, 2);
      if (cls.length) part += '.' + cls.map(cssEscape).join('.');
      var parent = cur.parentElement;
      if (parent) {
        var same = Array.prototype.filter.call(parent.children, function (c) { return c.tagName === cur.tagName; });
        if (same.length > 1) part += ':nth-of-type(' + (same.indexOf(cur) + 1) + ')';
      }
      parts.unshift(part);
      cur = cur.parentElement;
      depth++;
    }
    return parts.join(' > ');
  }

  function elText(node) {
    if (!node) return '';
    var t = (node.innerText || node.textContent || '').replace(/\s+/g, ' ').trim();
    return t.slice(0, 90);
  }

  function docRect(r) {
    return {
      x: Math.round((r.left + window.scrollX) * 10) / 10,
      y: Math.round((r.top + window.scrollY) * 10) / 10,
      w: Math.round(r.width * 10) / 10,
      h: Math.round(r.height * 10) / 10
    };
  }

  /* ---------- разметка виджета ---------- */

  var CSS = [
    '.rw{all:initial;display:block;position:static;font-family:"Segoe UI",-apple-system,BlinkMacSystemFont,Roboto,"Helvetica Neue",Arial,sans-serif;font-size:14px;line-height:1.45;color:#F2F4F7;text-align:left}',
    '.rw *,.rw *::before,.rw *::after{box-sizing:border-box}',
    '.rw button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;margin:0;padding:0}',
    '.rw textarea{font:inherit;color:inherit}',
    '.rw img{display:block;max-width:100%}',

    /* слой выделения */
    '.rw-layer{position:fixed;left:0;top:0;right:0;bottom:0;z-index:10;cursor:crosshair;touch-action:none;display:none}',
    '.rw-layer.is-on{display:block}',
    '.rw-marquee{position:fixed;display:none;border:2px dashed #FF6B3A;background:rgba(255,107,58,.12);border-radius:4px;pointer-events:none;box-shadow:0 0 0 9999px rgba(10,12,16,.38);z-index:11}',
    '.rw-marquee.is-on{display:block}',
    '.rw-hover{position:fixed;display:none;border:2px solid #FF6B3A;background:rgba(255,107,58,.10);border-radius:4px;pointer-events:none;z-index:12}',
    '.rw-hover.is-on{display:block}',

    /* метки на странице */
    '.rw-pins{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;z-index:5}',
    '.rw-pin-box{position:absolute;border:2px solid #FF6B3A;background:rgba(255,107,58,.08);border-radius:4px;pointer-events:none}',
    '.rw-pin-box.is-done{border-color:#7C8698;border-style:dashed;background:rgba(124,134,152,.08)}',
    '.rw-pin-box.is-flash{animation:rwFlash 1s ease-out 3}',
    '@keyframes rwFlash{0%{box-shadow:0 0 0 0 rgba(255,107,58,.65)}100%{box-shadow:0 0 0 16px rgba(255,107,58,0)}}',
    '.rw-pin{position:absolute;width:28px;height:28px;border-radius:999px;background:#FF6B3A;color:#14161B;font:700 13px/1 "Segoe UI",Arial,sans-serif;display:flex;align-items:center;justify-content:center;transform:translate(-50%,-50%);pointer-events:auto;box-shadow:0 4px 14px rgba(0,0,0,.4),0 0 0 2px #14161B;z-index:13}',
    '.rw-pin.is-done{background:#3B4354;color:#E7EAF0}',

    /* нижняя панель инструментов */
    '.rw-bar{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);display:flex;align-items:center;gap:4px;padding:6px;background:#14161B;border:1px solid rgba(255,255,255,.12);border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.45),0 2px 6px rgba(0,0,0,.35);z-index:40;pointer-events:auto;white-space:nowrap}',
    '.rw-bar button{height:42px;min-width:42px;padding:0 14px;border-radius:11px;display:inline-flex;align-items:center;gap:7px;color:#D8DEE9;font-weight:600;font-size:13.5px;transition:background .15s,color .15s}',
    '.rw-bar button:hover{background:rgba(255,255,255,.08);color:#fff}',
    '.rw-bar button.is-on{background:#FF6B3A;color:#14161B}',
    '.rw-bar button.is-on:hover{background:#FF7A4D;color:#14161B}',
    '.rw-bar .rw-sep{width:1px;height:24px;background:rgba(255,255,255,.12);margin:0 2px}',
    '.rw-bar svg{width:16px;height:16px;flex:none}',
    '.rw-badge{display:inline-flex;min-width:20px;height:20px;padding:0 6px;align-items:center;justify-content:center;border-radius:999px;background:rgba(255,107,58,.18);color:#FF9A73;font:700 11.5px/1 "Segoe UI",Arial,sans-serif}',

    /* форма правки */
    '.rw-form{position:fixed;width:340px;max-width:calc(100vw - 16px);background:#14161B;border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:12px;box-shadow:0 24px 70px rgba(0,0,0,.55);z-index:45;pointer-events:auto;display:none;color:#F2F4F7}',
    '.rw-form.is-on{display:block}',
    '.rw-form-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}',
    '.rw-form-title{font-weight:700;font-size:14px}',
    '.rw-x{width:34px;height:34px;border-radius:9px;display:inline-flex;align-items:center;justify-content:center;color:#9AA3B2}',
    '.rw-x:hover{background:rgba(255,255,255,.08);color:#fff}',
    '.rw-shot{position:relative;border-radius:10px;overflow:hidden;background:#1D212B;border:1px solid rgba(255,255,255,.08);margin-bottom:9px;min-height:64px;display:flex;align-items:center;justify-content:center}',
    '.rw-shot img{width:100%;height:auto;max-height:170px;object-fit:cover;object-position:left top;display:none}',
    '.rw-shot.has-img img{display:block}',
    '.rw-shot.has-img .rw-shot-wait{display:none}',
    '.rw-shot-wait{padding:12px;color:#9AA3B2;font-size:12.5px}',
    '.rw-input{width:100%;min-height:74px;resize:vertical;background:#0E1015;border:1px solid rgba(255,255,255,.12);border-radius:11px;padding:10px 12px;color:#F2F4F7;outline:none;font-size:14px;line-height:1.45}',
    '.rw-input:focus{border-color:#FF6B3A;box-shadow:0 0 0 3px rgba(255,107,58,.16)}',
    '.rw-input::placeholder{color:#6E7889}',
    '.rw-prio{display:flex;gap:6px;margin:9px 0}',
    '.rw-prio button{flex:1;height:38px;border-radius:10px;background:#1D212B;color:#B7C0CE;font-weight:600;font-size:12.5px;border:1px solid transparent}',
    '.rw-prio button:hover{background:#262B37}',
    '.rw-prio button.is-on{border-color:#FF6B3A;color:#FF9A73;background:rgba(255,107,58,.12)}',
    '.rw-form-foot{display:flex;align-items:center;gap:8px}',
    '.rw-hint{margin-right:auto;color:#6E7889;font-size:11.5px}',
    '.rw-btn{height:40px;padding:0 16px;border-radius:11px;font-weight:700;font-size:13.5px}',
    '.rw-btn-ghost{background:rgba(255,255,255,.07);color:#D8DEE9}',
    '.rw-btn-ghost:hover{background:rgba(255,255,255,.12)}',
    '.rw-btn-primary{background:#FF6B3A;color:#14161B}',
    '.rw-btn-primary:hover{background:#FF7A4D}',
    '.rw-btn-primary[disabled]{opacity:.55;cursor:default}',

    /* панель со списком правок */
    '.rw-panel{position:fixed;right:0;top:0;bottom:0;width:390px;max-width:100vw;background:#101217;border-left:1px solid rgba(255,255,255,.1);box-shadow:-20px 0 60px rgba(0,0,0,.45);z-index:50;transform:translateX(102%);transition:transform .22s ease;display:flex;flex-direction:column;pointer-events:auto}',
    '.rw-panel.is-on{transform:translateX(0)}',
    '.rw-panel-head{display:flex;align-items:center;gap:10px;padding:16px 16px 10px}',
    '.rw-panel-title{font-size:16px;font-weight:700;margin-right:auto}',
    '.rw-filters{display:flex;gap:6px;padding:0 16px 10px}',
    '.rw-filters button{height:36px;padding:0 14px;border-radius:999px;background:#1A1E26;color:#A9B3C2;font-weight:600;font-size:12.5px}',
    '.rw-filters button.is-on{background:#F2F4F7;color:#14161B}',
    '.rw-list{flex:1;overflow-y:auto;padding:4px 12px 16px;display:flex;flex-direction:column;gap:10px}',
    '.rw-empty{padding:26px 14px;text-align:center;color:#7C8698;font-size:13px}',
    '.rw-card{background:#171A22;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:8px;transition:border-color .2s,box-shadow .2s}',
    '.rw-card.is-flash{border-color:#FF6B3A;box-shadow:0 0 0 3px rgba(255,107,58,.2)}',
    '.rw-card.is-done{opacity:.72}',
    '.rw-card-top{display:flex;align-items:center;gap:8px}',
    '.rw-num{width:24px;height:24px;border-radius:999px;background:#FF6B3A;color:#14161B;font:700 12px/1 "Segoe UI",Arial,sans-serif;display:inline-flex;align-items:center;justify-content:center}',
    '.rw-card.is-done .rw-num{background:#3B4354;color:#E7EAF0}',
    '.rw-pill{height:22px;padding:0 8px;border-radius:999px;font-weight:700;font-size:11px;display:inline-flex;align-items:center;background:#222836;color:#A9B3C2}',
    '.rw-pill.p-urgent{background:rgba(255,84,84,.16);color:#FF8F8F}',
    '.rw-pill.p-minor{background:rgba(120,200,160,.14);color:#8FD9B6}',
    '.rw-pill.p-done{background:rgba(120,200,160,.16);color:#8FD9B6}',
    '.rw-pill.p-wait{background:rgba(255,196,84,.15);color:#FFD27A}',
    '.rw-card time{margin-left:auto;color:#6E7889;font-size:12px}',
    '.rw-card-text{margin:0;color:#E7EAF0;font-size:13.5px;white-space:pre-wrap;word-break:break-word}',
    '.rw-shot-btn{position:relative;border-radius:10px;overflow:hidden;border:1px solid rgba(255,255,255,.08);background:#1D212B;display:block;padding:0;cursor:zoom-in;height:112px}',
    '.rw-shot-btn img{width:100%;height:100%;object-fit:cover;object-position:left top}',
    '.rw-shot-btn span{position:absolute;left:8px;bottom:8px;background:rgba(12,14,19,.82);color:#D8DEE9;font-size:11px;padding:3px 7px;border-radius:6px}',
    '.rw-meta{color:#6E7889;font-size:11.5px;font-family:ui-monospace,Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.rw-card-actions{display:flex;gap:6px}',
    '.rw-card-actions button{flex:1;height:38px;border-radius:10px;background:rgba(255,255,255,.07);color:#D8DEE9;font-weight:600;font-size:12.5px}',
    '.rw-card-actions button:hover{background:rgba(255,255,255,.12)}',
    '.rw-card-actions button.rw-ok{background:rgba(120,200,160,.14);color:#8FD9B6}',
    '.rw-panel-foot{padding:12px 16px;border-top:1px solid rgba(255,255,255,.08);display:flex;gap:8px}',
    '.rw-panel-foot button{flex:1;height:42px;border-radius:11px;background:rgba(255,255,255,.07);color:#D8DEE9;font-weight:600;font-size:12.5px}',
    '.rw-panel-foot button:hover{background:rgba(255,255,255,.12)}',

    /* просмотр скриншота */
    '.rw-modal{position:fixed;inset:0;left:0;top:0;right:0;bottom:0;background:rgba(8,10,14,.78);z-index:60;display:none;align-items:center;justify-content:center;padding:20px;pointer-events:auto}',
    '.rw-modal.is-on{display:flex}',
    '.rw-modal-card{max-width:min(920px,94vw);max-height:92vh;background:#14161B;border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:10px;overflow:auto}',
    '.rw-modal-card img{max-width:100%;max-height:64vh;object-fit:contain;border-radius:10px;background:#0E1015}',
    '.rw-modal-text{color:#E7EAF0;font-size:14px;white-space:pre-wrap}',
    '.rw-modal-foot{display:flex;justify-content:flex-end;gap:8px}',

    /* всплывашка */
    '.rw-toast{position:fixed;left:50%;bottom:86px;transform:translateX(-50%) translateY(8px);background:#F2F4F7;color:#14161B;padding:10px 18px;border-radius:999px;font-weight:700;font-size:13px;box-shadow:0 12px 34px rgba(0,0,0,.4);z-index:70;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;max-width:calc(100vw - 24px);text-align:center}',
    '.rw-toast.is-show{opacity:1;transform:translateX(-50%) translateY(0)}',

    '@media (max-width:560px){',
    '  .rw-bar{left:8px;right:8px;bottom:10px;transform:none;justify-content:center;overflow-x:auto}',
    '  .rw-bar button{padding:0 10px;font-size:12.5px}',
    '  .rw-bar .rw-hide-sm{display:none}',
    '  .rw-panel{width:100vw;border-left:0}',
    '  .rw-form{left:8px !important;right:8px;width:auto;bottom:76px;top:auto !important}',
    '  .rw-toast{bottom:78px}',
    '  .rw-hint{display:none}',
    '}'
  ].join('\n');

  function buildDom() {
    host = document.createElement('div');
    host.id = 'rw-host';
    host.style.cssText = 'position:absolute;top:0;left:0;width:0;height:0;overflow:visible;pointer-events:none;z-index:2147483000;';
    root = host.attachShadow({ mode: 'open' });

    root.innerHTML =
      '<style>' + CSS + '</style>' +
      '<div class="rw">' +
        '<div class="rw-pins" data-ref="pins"></div>' +
        '<div class="rw-layer" data-ref="layer">' +
          '<div class="rw-hover" data-ref="hover"></div>' +
          '<div class="rw-marquee" data-ref="marquee"></div>' +
        '</div>' +
        '<div class="rw-form" data-ref="form">' +
          '<div class="rw-form-head">' +
            '<span class="rw-form-title">Новая правка</span>' +
            '<button class="rw-x" data-act="cancel" aria-label="Закрыть">' +
              '<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M1 1l12 12M13 1L1 13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="rw-shot" data-ref="shot">' +
            '<img data-ref="shotImg" alt="Скриншот места правки">' +
            '<span class="rw-shot-wait" data-ref="shotWait">Готовим скриншот…</span>' +
          '</div>' +
          '<textarea class="rw-input" data-ref="input" rows="3" placeholder="Что поправить на этом месте?"></textarea>' +
          '<div class="rw-prio" data-ref="prio">' +
            '<button data-prio="minor">Мелочь</button>' +
            '<button data-prio="normal" class="is-on">Обычная</button>' +
            '<button data-prio="urgent">Срочно</button>' +
          '</div>' +
          '<div class="rw-form-foot">' +
            '<span class="rw-hint">Ctrl+Enter отправить</span>' +
            '<button class="rw-btn rw-btn-ghost" data-act="cancel">Отмена</button>' +
            '<button class="rw-btn rw-btn-primary" data-act="send">Отправить</button>' +
          '</div>' +
        '</div>' +
        '<div class="rw-bar" data-ref="bar">' +
          '<button data-act="tool-rect" class="is-on" title="Выделить рамкой">' +
            '<svg viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="12" height="12" rx="1.5" stroke="currentColor" stroke-width="1.7" stroke-dasharray="3 2.2"/></svg>' +
            '<span>Рамка</span></button>' +
          '<button data-act="tool-element" title="Выбрать элемент">' +
            '<svg viewBox="0 0 16 16" fill="none"><path d="M8 1.5v3M8 11.5v3M1.5 8h3M11.5 8h3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="8" cy="8" r="2.6" stroke="currentColor" stroke-width="1.7"/></svg>' +
            '<span>Элемент</span></button>' +
          '<span class="rw-sep rw-hide-sm"></span>' +
          '<button data-act="panel" title="Список правок">' +
            '<svg viewBox="0 0 16 16" fill="none"><path d="M2.5 3.5h11M2.5 8h11M2.5 12.5h7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>' +
            '<span class="rw-hide-sm">Правки</span>' +
            '<span class="rw-badge" data-ref="badge">0</span></button>' +
          '<span class="rw-sep rw-hide-sm"></span>' +
          '<button data-act="exit" title="Выйти из режима правок">' +
            '<svg viewBox="0 0 16 16" fill="none"><path d="M6 2.5H3.5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1H6M10.5 11l3-3-3-3M13.5 8H6.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '<span class="rw-hide-sm">Выйти</span></button>' +
        '</div>' +
        '<aside class="rw-panel" data-ref="panel">' +
          '<div class="rw-panel-head">' +
            '<span class="rw-panel-title">Правки на странице</span>' +
            '<button class="rw-x" data-act="panel-close" aria-label="Закрыть панель">' +
              '<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M1 1l12 12M13 1L1 13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="rw-filters" data-ref="filters">' +
            '<button data-filter="open" class="is-on">Открытые</button>' +
            '<button data-filter="all">Все</button>' +
          '</div>' +
          '<div class="rw-list" data-ref="list"></div>' +
          '<div class="rw-panel-foot">' +
            '<button data-act="copy-link">Скопировать ссылку для клиента</button>' +
          '</div>' +
        '</aside>' +
        '<div class="rw-modal" data-ref="modal">' +
          '<div class="rw-modal-card">' +
            '<img data-ref="modalImg" alt="Скриншот правки">' +
            '<div class="rw-modal-text" data-ref="modalText"></div>' +
            '<div class="rw-modal-foot"><button class="rw-btn rw-btn-ghost" data-act="modal-close">Закрыть</button></div>' +
          '</div>' +
        '</div>' +
        '<div class="rw-toast" data-ref="toast"></div>' +
      '</div>';

    var refs = root.querySelectorAll('[data-ref]');
    for (var i = 0; i < refs.length; i++) el[refs[i].getAttribute('data-ref')] = refs[i];

    (document.documentElement || document.body).appendChild(host);

    root.addEventListener('click', onClick);
    root.addEventListener('keydown', onKey);
    el.layer.addEventListener('pointerdown', onPointerDown);
    el.layer.addEventListener('pointermove', onPointerMove);
    el.layer.addEventListener('pointerleave', onLayerLeave);
    el.input.addEventListener('input', function () {
      el.input.style.borderColor = '';
    });
    window.addEventListener('keydown', onGlobalKey);
    window.addEventListener('resize', function () {
      if (S.draft) positionForm();
      renderPins();
    });

    S.__mounted = true;
  }

  /* ---------- монтирование / режим ---------- */

  function mount() {
    if (S.mounted) return;
    buildDom();
    S.mounted = true;
    S.active = true;
    refreshAll();
    setTool('rect', false);
    // если ссылка ведёт к конкретной правке: site.ru/?review=TOKEN#rw=<id>
    var m = /[#&]rw=([\w-]+)/.exec(location.hash);
    if (m) {
      S.focusId = m[1];
      setTimeout(function () { focusComment(S.focusId, true); }, 250);
    }
    loadRemote();
  }

  function exitReview() {
    if (!S.mounted) return;
    stopPick();
    closeForm();
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    S.mounted = false;
    S.active = false;
    if (host && host.parentNode) host.parentNode.removeChild(host);
    host = null; root = null; el = {};
    window.removeEventListener('keydown', onGlobalKey);
  }

  function setActive(v) {
    if (v && !S.mounted) mount();
    updateBadge();
  }

  /* ---------- инструменты и выделение ---------- */

  function setTool(tool, pick) {
    S.tool = tool;
    var rb = root.querySelector('[data-act="tool-rect"]');
    var eb = root.querySelector('[data-act="tool-element"]');
    if (rb) rb.classList.toggle('is-on', tool === 'rect');
    if (eb) eb.classList.toggle('is-on', tool === 'element');
    if (pick !== false) beginPick();
  }

  function beginPick() {
    if (!S.mounted) return;
    closeForm();
    S.picking = true;
    el.layer.classList.add('is-on');
    el.hover.classList.toggle('is-on', S.tool === 'element');
    el.marquee.classList.remove('is-on');
  }

  function stopPick() {
    S.picking = false;
    S.drag = null;
    if (el.layer) el.layer.classList.remove('is-on');
    if (el.marquee) el.marquee.classList.remove('is-on');
    if (el.hover) el.hover.classList.remove('is-on');
  }

  function onLayerLeave() {
    if (el.hover) el.hover.classList.remove('is-on');
  }

  function onPointerDown(e) {
    if (!S.picking || S.draft) return;
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    try { el.layer.setPointerCapture(e.pointerId); } catch (err) {}
    S.drag = {
      sx: e.clientX, sy: e.clientY,
      dx0: e.clientX + window.scrollX, dy0: e.clientY + window.scrollY,
      moved: false
    };
  }

  function onPointerMove(e) {
    if (!S.mounted) return;
    if (S.drag) {
      var dx = e.clientX - S.drag.sx;
      var dy = e.clientY - S.drag.sy;
      if (!S.drag.moved && Math.abs(dx) + Math.abs(dy) > 5) S.drag.moved = true;
      if (S.drag.moved) {
        var x = Math.min(e.clientX, S.drag.sx);
        var y = Math.min(e.clientY, S.drag.sy);
        var w = Math.abs(dx), h = Math.abs(dy);
        el.hover.classList.remove('is-on');
        el.marquee.classList.add('is-on');
        el.marquee.style.left = x + 'px';
        el.marquee.style.top = y + 'px';
        el.marquee.style.width = w + 'px';
        el.marquee.style.height = h + 'px';
      }
      return;
    }
    if (S.picking && S.tool === 'element' && !S.draft) {
      var node = elementAt(e.clientX, e.clientY);
      S.hoverEl = node;
      if (node) {
        var r = node.getBoundingClientRect();
        el.hover.classList.add('is-on');
        el.hover.style.left = r.left + 'px';
        el.hover.style.top = r.top + 'px';
        el.hover.style.width = r.width + 'px';
        el.hover.style.height = r.height + 'px';
      } else {
        el.hover.classList.remove('is-on');
      }
    }
  }

  function onPointerUp(e) {
    if (!S.drag) return;
    var d = S.drag;
    S.drag = null;
    el.marquee.classList.remove('is-on');
    if (S.tool === 'element' || !d.moved) {
      var node = elementAt(e.clientX, e.clientY);
      if (!node || node === document.body || node === document.documentElement) {
        toast('Выберите элемент на странице');
        return;
      }
      var nr = node.getBoundingClientRect();
      startDraft(docRect(nr), node);
      return;
    }
    var x = Math.min(e.clientX, d.sx) + window.scrollX;
    var y = Math.min(e.clientY, d.sy) + window.scrollY;
    var w = Math.abs(e.clientX - d.sx);
    var h = Math.abs(e.clientY - d.sy);
    if (w < 14 || h < 14) { toast('Область слишком маленькая'); return; }
    startDraft({
      x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10,
      w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10
    }, null);
  }

  /* ---------- черновик и форма ---------- */

  function startDraft(rect, node) {
    var selector = node ? cssPath(node) : '';
    var text = node ? elText(node) : textInRect(rect);
    S.draft = { rect: rect, selector: selector, text: text, priority: 'normal', thumb: '' };
    stopPick();
    showForm();
  }

  function textInRect(rect) {
    try {
      var node = elementAt(
        clamp(rect.x + rect.w / 2 - window.scrollX, 0, window.innerWidth - 1),
        clamp(rect.y + rect.h / 2 - window.scrollY, 0, window.innerHeight - 1)
      );
      return node ? elText(node) : '';
    } catch (e) { return ''; }
  }

  function showForm() {
    el.form.classList.add('is-on');
    el.shot.classList.remove('has-img');
    el.shotImg.removeAttribute('src');
    el.shotWait.textContent = 'Готовим скриншот…';
    el.input.value = '';
    var prios = el.prio.querySelectorAll('button');
    for (var i = 0; i < prios.length; i++) prios[i].classList.toggle('is-on', prios[i].getAttribute('data-prio') === 'normal');
    S.draft.priority = 'normal';
    positionForm();
    setTimeout(function () { try { el.input.focus(); } catch (e) {} }, 30);
    captureForDraft();
  }

  function positionForm() {
    if (!S.draft || !el.form) return;
    var r = S.draft.rect;
    var vw = window.innerWidth, vh = window.innerHeight;
    if (vw <= 560) { el.form.style.left = ''; el.form.style.top = ''; return; }
    var vx = r.x - window.scrollX;
    var vy = r.y - window.scrollY;
    var fw = el.form.offsetWidth || 340;
    var fh = el.form.offsetHeight || 320;
    var left = clamp(vx, 8, Math.max(8, vw - fw - 8));
    var top;
    if (vy + r.h + 12 + fh <= vh - 8) top = vy + r.h + 12;
    else if (vy - fh - 12 >= 8) top = vy - fh - 12;
    else top = clamp(vh - fh - 8, 8, Math.max(8, vh - fh - 8));
    el.form.style.left = Math.round(left) + 'px';
    el.form.style.top = Math.round(top) + 'px';
  }

  function closeForm() {
    if (!el.form) return;
    S.draft = null;
    S.thumbPromise = null;
    S.__rectEl = null;
    el.form.classList.remove('is-on');
  }

  function cancelDraft() {
    closeForm();
    beginPick();
  }

  /* ---------- скриншот ---------- */

  function loadVendor() {
    if (window.html2canvas) return Promise.resolve(window.html2canvas);
    if (S.vendorPromise) return S.vendorPromise;
    S.vendorPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = VENDOR_URL;
      s.async = true;
      s.onload = function () { window.html2canvas ? resolve(window.html2canvas) : reject(new Error('vendor')); };
      s.onerror = function () { reject(new Error('vendor_load')); };
      document.head.appendChild(s);
    });
    return S.vendorPromise;
  }

  function makeThumb(rect) {
    if (CFG.noShot) return Promise.resolve('');
    return loadVendor().then(function (h2c) {
      var sw = document.documentElement.scrollWidth;
      var sh = document.documentElement.scrollHeight;
      var prevVis = host.style.visibility;
      host.style.visibility = 'hidden';
      return h2c(document.documentElement, {
        scale: 1, useCORS: true, logging: false, backgroundColor: '#ffffff',
        windowWidth: sw, windowHeight: sh, scrollX: 0, scrollY: 0,
        ignoreElements: function (n) { return n === host; }
      }).then(function (full) {
        host.style.visibility = prevVis;
        return buildThumb(full, rect, sw, sh);
      }).catch(function (err) {
        host.style.visibility = prevVis;
        throw err;
      });
    }).catch(function () { return ''; });
  }

  function buildThumb(full, rect, sw, sh) {
    var k = full.width / sw;
    var x = clamp(rect.x - PAD, 0, sw);
    var y = clamp(rect.y - PAD, 0, sh);
    var w = Math.min(sw - x, rect.w + PAD * 2);
    var h = Math.min(sh - y, rect.h + PAD * 2);
    var cw = Math.max(1, Math.round(w * k));
    var ch = Math.max(1, Math.round(h * k));
    var crop = document.createElement('canvas');
    crop.width = cw; crop.height = ch;
    var cx = crop.getContext('2d');
    cx.drawImage(full, Math.round(x * k), Math.round(y * k), cw, ch, 0, 0, cw, ch);
    // обводка выделенной области
    var rx = (rect.x - x) * k, ry = (rect.y - y) * k, rw = rect.w * k, rh = rect.h * k;
    cx.fillStyle = 'rgba(255,107,58,.12)';
    cx.fillRect(rx, ry, rw, rh);
    cx.strokeStyle = '#FF6B3A';
    cx.lineWidth = Math.max(2, Math.round(3 * k));
    cx.strokeRect(rx, ry, rw, rh);
    // уменьшаем до 520 px по ширине
    var maxW = 520;
    var rs = Math.min(1, maxW / cw);
    var out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(cw * rs));
    out.height = Math.max(1, Math.round(ch * rs));
    out.getContext('2d').drawImage(crop, 0, 0, out.width, out.height);
    return out.toDataURL('image/jpeg', 0.72);
  }

  function captureForDraft() {
    var draft = S.draft;
    if (!draft) return;
    S.thumbPromise = makeThumb(draft.rect).then(function (data) {
      if (!S.draft || S.draft !== draft) return data;
      draft.thumb = data || '';
      if (data) {
        el.shotImg.src = data;
        el.shot.classList.add('has-img');
      } else {
        el.shotWait.textContent = 'Без скриншота: правка сохранится по координатам';
      }
      positionForm();
      return data;
    });
  }

  /* ---------- отправка ---------- */

  function doSend() {
    if (S.busy || !S.draft) return;
    var text = (el.input.value || '').trim();
    if (!text) {
      el.input.style.borderColor = '#FF5454';
      el.input.focus();
      toast('Напишите, что поправить');
      return;
    }
    S.busy = true;
    var btn = el.form.querySelector('[data-act="send"]');
    btn.disabled = true;
    var draft = S.draft;
    var wait = S.thumbPromise || Promise.resolve(draft.thumb || '');
    wait.then(function () {
      var record = {
        id: uid(),
        page: pageKey(),
        url: cleanUrl(),
        title: (document.title || '').slice(0, 120),
        comment: text.slice(0, 2000),
        priority: draft.priority || 'normal',
        selector: draft.selector || '',
        rect: draft.rect,
        viewport: { w: window.innerWidth, h: window.innerHeight },
        text: draft.text || '',
        thumb: draft.thumb || '',
        status: 'new',
        createdAt: new Date().toISOString(),
        pending: !!CFG.api
      };
      S.comments.push(record);
      saveLocal(S.comments);
      // отправка на сервер (если настроен)
      if (CFG.api) {
        apiPost({ action: 'create', item: record }).then(function () {
          record.pending = false;
          saveLocal(S.comments);
        }).catch(function () {
          record.pending = true;
          saveLocal(S.comments);
        });
      }
      finishSend();
    });
  }

  function finishSend() {
    S.busy = false;
    var btn = el.form.querySelector('[data-act="send"]');
    if (btn) btn.disabled = false;
    closeForm();
    updateBadge();
    renderPins();
    renderPanel();
    if (!el.panel.classList.contains('is-on')) {
      toast(CFG.api ? 'Правка отправлена' : 'Правка сохранена в браузере');
    } else {
      toast('Правка добавлена');
    }
    setTool(S.tool, false);
  }

  function onKey(e) {
    if (e.target === el.input) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        doSend();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancelDraft();
      }
    }
  }

  function onGlobalKey(e) {
    if (e.key !== 'Escape') return;
    if (S.draft) { cancelDraft(); return; }
    if (S.picking) { stopPick(); return; }
    if (el.modal && el.modal.classList.contains('is-on')) { closeModal(); return; }
    if (el.panel && el.panel.classList.contains('is-on')) { togglePanel(false); }
  }

  /* ---------- отрисовка меток ---------- */

  function hostOffset() {
    var r = host.getBoundingClientRect();
    return { x: r.left + window.scrollX, y: r.top + window.scrollY };
  }

  function renderPins() {
    if (!el.pins) return;
    el.pins.innerHTML = '';
    var list = visibleComments();
    var o = hostOffset();
    var numbers = numbering();

    list.forEach(function (c) {
      if (!c.rect) return;
      var box = document.createElement('div');
      box.className = 'rw-pin-box' + (c.status === 'done' ? ' is-done' : '');
      box.style.left = (c.rect.x - o.x) + 'px';
      box.style.top = (c.rect.y - o.y) + 'px';
      box.style.width = c.rect.w + 'px';
      box.style.height = c.rect.h + 'px';
      box.setAttribute('data-id', c.id);

      var pin = document.createElement('button');
      pin.className = 'rw-pin' + (c.status === 'done' ? ' is-done' : '');
      pin.type = 'button';
      pin.textContent = numbers[c.id] ? String(numbers[c.id]) : '✓';
      pin.style.left = (c.rect.x - o.x) + 'px';
      pin.style.top = (c.rect.y - o.y) + 'px';
      pin.setAttribute('data-id', c.id);
      pin.setAttribute('aria-label', 'Правка ' + (numbers[c.id] || ''));

      el.pins.appendChild(box);
      el.pins.appendChild(pin);
    });
  }

  /* ---------- панель ---------- */

  function updateBadge() {
    if (!el.badge) return;
    var n = pageComments().filter(function (c) { return c.status !== 'done'; }).length;
    el.badge.textContent = String(n);
    el.badge.style.display = n ? '' : 'none';
    var f = el.filters && el.filters.querySelector('[data-filter="open"]');
    if (f) f.textContent = 'Открытые (' + n + ')';
    var a = el.filters && el.filters.querySelector('[data-filter="all"]');
    if (a) a.textContent = 'Все (' + pageComments().length + ')';
  }

  function renderPanel() {
    if (!el.list) return;
    updateBadge();
    el.list.innerHTML = '';
    var list = visibleComments();
    var openNums = numbering();

    if (!list.length) {
      var empty = document.createElement('div');
      empty.className = 'rw-empty';
      empty.textContent = S.filter === 'open'
        ? 'Открытых правок нет. Нажмите «Рамка», выделите место на странице и напишите комментарий.'
        : 'Правок пока нет.';
      el.list.appendChild(empty);
      return;
    }

    list.forEach(function (c) {
      var card = document.createElement('article');
      card.className = 'rw-card' + (c.status === 'done' ? ' is-done' : '');
      card.setAttribute('data-id', c.id);

      var top = document.createElement('div');
      top.className = 'rw-card-top';

      var num = document.createElement('span');
      num.className = 'rw-num';
      num.textContent = String(openNums[c.id] || '✓');
      top.appendChild(num);

      var pill = document.createElement('span');
      pill.className = 'rw-pill p-' + (c.priority || 'normal');
      pill.textContent = PRIO_LABEL[c.priority] || 'Обычная';
      top.appendChild(pill);

      if (c.pending) {
        var wait = document.createElement('span');
        wait.className = 'rw-pill p-wait';
        wait.textContent = 'Не отправлено';
        top.appendChild(wait);
      }

      var time = document.createElement('time');
      time.textContent = fmtTime(c.createdAt);
      top.appendChild(time);

      card.appendChild(top);

      var text = document.createElement('p');
      text.className = 'rw-card-text';
      text.textContent = c.comment || '';
      card.appendChild(text);

      if (c.thumb) {
        var shotBtn = document.createElement('button');
        shotBtn.type = 'button';
        shotBtn.className = 'rw-shot-btn';
        shotBtn.setAttribute('data-act', 'zoom');
        var img = document.createElement('img');
        img.src = c.thumb;
        img.alt = 'Скриншот правки';
        shotBtn.appendChild(img);
        var cap = document.createElement('span');
        cap.textContent = 'Открыть скриншот';
        shotBtn.appendChild(cap);
        card.appendChild(shotBtn);
      }

      if (c.selector || c.text) {
        var meta = document.createElement('div');
        meta.className = 'rw-meta';
        meta.textContent = c.selector || c.text;
        card.appendChild(meta);
      }

      var actions = document.createElement('div');
      actions.className = 'rw-card-actions';

      var showBtn = document.createElement('button');
      showBtn.type = 'button';
      showBtn.setAttribute('data-act', 'show');
      showBtn.textContent = 'Показать';
      actions.appendChild(showBtn);

      var okBtn = document.createElement('button');
      okBtn.type = 'button';
      okBtn.setAttribute('data-act', 'toggle');
      okBtn.textContent = c.status === 'done' ? 'Вернуть в работу' : 'Решено';
      if (c.status !== 'done') okBtn.className = 'rw-ok';
      actions.appendChild(okBtn);

      card.appendChild(actions);
      el.list.appendChild(card);
    });
  }

  function togglePanel(open) {
    S.panelOpen = open === undefined ? !S.panelOpen : !!open;
    el.panel.classList.toggle('is-on', S.panelOpen);
    if (S.panelOpen) { renderPanel(); stopPick(); } else if (S.mounted && !S.draft) {
      updateBadge();
    }
  }

  function findCard(id) {
    if (!el.list) return null;
    var cards = el.list.querySelectorAll('.rw-card');
    for (var i = 0; i < cards.length; i++) if (cards[i].getAttribute('data-id') === id) return cards[i];
    return null;
  }

  function focusComment(id, openPanel) {
    var c = null;
    for (var i = 0; i < S.comments.length; i++) if (S.comments[i].id === id) c = S.comments[i];
    if (!c) return;
    if (c.status === 'done' && S.filter === 'open') { S.filter = 'all'; syncFilters(); }
    if (openPanel) togglePanel(true);
    var card = findCard(id);
    if (card) {
      // прокручиваем только список панели, чтобы не дёргать страницу
      var cr = card.getBoundingClientRect();
      var lr = el.list.getBoundingClientRect();
      el.list.scrollTop += (cr.top - lr.top) - Math.max(0, (lr.height - cr.height) / 2);
      card.classList.add('is-flash');
      setTimeout(function () { card.classList.remove('is-flash'); }, 1600);
    }
    if (c.rect) {
      window.scrollTo({ top: Math.max(0, c.rect.y - 140), behavior: 'smooth' });
      var boxes = el.pins.querySelectorAll('.rw-pin-box[data-id="' + id + '"]');
      for (var j = 0; j < boxes.length; j++) {
        boxes[j].classList.add('is-flash');
        (function (b) { setTimeout(function () { b.classList.remove('is-flash'); }, 3200); })(boxes[j]);
      }
    }
  }

  function setStatus(id, status) {
    for (var i = 0; i < S.comments.length; i++) {
      if (S.comments[i].id === id) S.comments[i].status = status;
    }
    saveLocal(S.comments);
    renderPins();
    renderPanel();
    if (CFG.api) {
      apiPost({ action: 'status', id: id, status: status }).catch(function () {
        toast('Статус сохранён локально');
      });
    }
  }

  function syncFilters() {
    var btns = el.filters.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('is-on', btns[i].getAttribute('data-filter') === S.filter);
    }
    renderPanel();
  }

  function openModal(commentId) {
    var c = null;
    for (var i = 0; i < S.comments.length; i++) if (S.comments[i].id === commentId) c = S.comments[i];
    if (!c || !c.thumb) return;
    el.modalImg.src = c.thumb;
    el.modalText.textContent = c.comment || '';
    el.modal.classList.add('is-on');
  }

  function closeModal() {
    if (el.modal) el.modal.classList.remove('is-on');
  }

  function copyClientLink() {
    var u = cleanUrl() + '?review=' + encodeURIComponent(CFG.token || '1');
    var done = function () { toast('Ссылка скопирована'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(u).then(done).catch(function () { fallbackCopy(u, done); });
    } else fallbackCopy(u, done);
  }

  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      done();
    } catch (e) { toast('Скопируйте адрес вручную: ' + text); }
  }

  /* ---------- события виджета ---------- */

  function onClick(e) {
    var target = e.target;
    var id = null;
    var node = target.closest ? target.closest('[data-id]') : null;
    if (node) id = node.getAttribute('data-id');

    if (target.closest && target.closest('.rw-pin')) {
      focusComment(id, true);
      return;
    }
    if (target === el.modal) { closeModal(); return; }

    var actNode = target.closest ? target.closest('[data-act]') : null;
    if (!actNode) {
      var prioNode = target.closest ? target.closest('[data-prio]') : null;
      if (prioNode && S.draft) {
        S.draft.priority = prioNode.getAttribute('data-prio');
        var btns = el.prio.querySelectorAll('button');
        for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('is-on', btns[i] === prioNode);
      }
      var fNode = target.closest ? target.closest('[data-filter]') : null;
      if (fNode) {
        S.filter = fNode.getAttribute('data-filter');
        syncFilters();
      }
      return;
    }

    var act = actNode.getAttribute('data-act');
    if (act === 'tool-rect') { setTool('rect'); }
    else if (act === 'tool-element') { setTool('element'); }
    else if (act === 'panel') { togglePanel(); }
    else if (act === 'panel-close') { togglePanel(false); }
    else if (act === 'exit') { exitReview(); }
    else if (act === 'cancel') { cancelDraft(); }
    else if (act === 'send') { doSend(); }
    else if (act === 'modal-close') { closeModal(); }
    else if (act === 'copy-link') { copyClientLink(); }
    else if (act === 'show') { if (id) { focusComment(id, false); if (window.innerWidth <= 560) togglePanel(false); } }
    else if (act === 'toggle') {
      if (!id) return;
      var cur = null;
      for (var k = 0; k < S.comments.length; k++) if (S.comments[k].id === id) cur = S.comments[k];
      if (cur) setStatus(id, cur.status === 'done' ? 'new' : 'done');
    }
    else if (act === 'zoom') { if (id) openModal(id); }
  }

  /* ---------- запуск ---------- */

  function init() {
    var open = checkActive();
    // добавляем обработчик отпускания указателя на window (один раз)
    window.addEventListener('pointerup', onPointerUp);
    if (open) mount();
    window.ReviewWidget = {
      __mounted: true,
      open: function (tool) { S.active = true; if (!S.mounted) mount(); if (tool) setTool(tool); },
      close: exitReview,
      comments: function () { return S.comments.slice(); },
      refresh: loadRemote
    };
  }

  if (document.readyState === 'loading' && !document.documentElement) {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
