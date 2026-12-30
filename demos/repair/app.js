(() => {
  'use strict';

  const CFG = window.PORT_CONFIG || {};
  const DATA = window.PORT_DATA || { categories: [], models: [], defaultTickets: [], standards: [] };
  const STORAGE_KEY = CFG.storageKey || 'port_tickets_v1';

  const state = {
    category: 'iphone',
    modelId: 'iphone-15-pro',
    activeNode: 'screen',
    catalogFilter: '',
    visitMode: 'shop',
    picked: [], // array of { modelId, modelName, jobId, jobName, price }
    tickets: [],
  };

  function loadTickets() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      state.tickets = Array.isArray(saved) ? [...saved, ...DATA.defaultTickets] : [...DATA.defaultTickets];
    } catch {
      state.tickets = [...DATA.defaultTickets];
    }
  }

  function saveUserTicket(ticket) {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      const next = [ticket, ...(Array.isArray(saved) ? saved : [])].slice(0, 20);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    state.tickets.unshift(ticket);
  }

  function fmtRub(n) {
    return `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₽`;
  }

  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getModel(id) {
    return DATA.models.find((m) => m.id === id) || DATA.models[0];
  }

  function getCat(id) {
    return DATA.categories.find((c) => c.id === id) || DATA.categories[0];
  }

  function updateLabStatus() {
    const el = document.getElementById('lab-status');
    const txt = document.getElementById('lab-status-text');
    if (!el || !txt) return;
    const now = new Date();
    const localHour = (now.getUTCHours() + now.getUTCMinutes() / 60 + 3) % 24;
    const isOpen = localHour >= (CFG.openHour ?? 10) && localHour < (CFG.closeHour ?? 20);
    el.classList.toggle('is-closed', !isOpen);
    txt.textContent = isOpen ? 'Сейчас открыто · до 20:00' : 'Пн-Вс, 10:00-20:00';
  }

  /* Dynamic SVG Schematic (phone / laptop / console) */
  function buildSchematicSvg(shape, activeNode) {
    const on = (n) => activeNode === n;
    const col = (n) => (on(n) ? '#2F81F7' : '#2A3748');
    const fill = (n) => (on(n) ? 'rgba(47,129,247,0.22)' : 'rgba(22,30,41,0.75)');
    const lbl = (n) => (on(n) ? '#E6EDF3' : '#8B949E');

    if (shape === 'laptop') {
      return `<svg viewBox="0 0 320 148" role="img" aria-label="Схема узлов ноутбука">
        <rect x="64" y="10" width="192" height="82" rx="3" fill="${fill('screen')}" stroke="${col('screen')}" stroke-width="1.8"/>
        <text x="160" y="54" text-anchor="middle" fill="${lbl('screen')}" font-family="Consolas, monospace" font-size="11">DISPLAY</text>
        <path d="M40 96 H280 L294 134 H26 Z" fill="${fill('board')}" stroke="${col('board')}" stroke-width="1.8"/>
        <rect x="74" y="104" width="66" height="22" fill="${fill('cooling')}" stroke="${col('cooling')}" stroke-width="1.4"/>
        <text x="107" y="119" text-anchor="middle" fill="${lbl('cooling')}" font-family="Consolas, monospace" font-size="10">COOL</text>
        <rect x="160" y="104" width="84" height="22" fill="${fill('battery')}" stroke="${col('battery')}" stroke-width="1.4"/>
        <text x="202" y="119" text-anchor="middle" fill="${lbl('battery')}" font-family="Consolas, monospace" font-size="10">BATTERY</text>
        <rect x="272" y="108" width="14" height="10" fill="${col('port')}"/>
        <text x="28" y="84" fill="${lbl('port')}" font-family="Consolas, monospace" font-size="10">USB-C</text>
      </svg>`;
    }
    if (shape === 'console') {
      return `<svg viewBox="0 0 320 148" role="img" aria-label="Схема узлов консоли">
        <rect x="52" y="18" width="216" height="112" rx="6" fill="${fill('board')}" stroke="${col('board')}" stroke-width="1.8"/>
        <circle cx="114" cy="74" r="32" fill="${fill('cooling')}" stroke="${col('cooling')}" stroke-width="1.8"/>
        <circle cx="114" cy="74" r="10" fill="none" stroke="${col('cooling')}" stroke-width="1.4"/>
        <text x="114" y="119" text-anchor="middle" fill="${lbl('cooling')}" font-family="Consolas, monospace" font-size="10">COOL / LM</text>
        <rect x="168" y="38" width="76" height="44" fill="${fill('board')}" stroke="${col('board')}" stroke-width="1.4"/>
        <text x="206" y="64" text-anchor="middle" fill="${lbl('board')}" font-family="Consolas, monospace" font-size="10">APU / PCB</text>
        <rect x="180" y="96" width="52" height="16" fill="${fill('port')}" stroke="${col('port')}" stroke-width="1.6"/>
        <text x="206" y="108" text-anchor="middle" fill="#E6EDF3" font-family="Consolas, monospace" font-size="10">HDMI 2.1</text>
      </svg>`;
    }
    return `<svg viewBox="0 0 320 148" role="img" aria-label="Схема узлов смартфона">
      <rect x="114" y="10" width="92" height="128" rx="10" fill="#111820" stroke="#2A3748" stroke-width="1.8"/>
      <rect x="122" y="20" width="76" height="48" rx="2" fill="${fill('screen')}" stroke="${col('screen')}" stroke-width="1.6"/>
      <text x="160" y="48" text-anchor="middle" fill="${lbl('screen')}" font-family="Consolas, monospace" font-size="10.5">OLED</text>
      <rect x="122" y="74" width="44" height="48" rx="2" fill="${fill('battery')}" stroke="${col('battery')}" stroke-width="1.6"/>
      <text x="144" y="102" text-anchor="middle" fill="${lbl('battery')}" font-family="Consolas, monospace" font-size="9.5">BAT</text>
      <rect x="172" y="74" width="26" height="48" rx="2" fill="${fill('board')}" stroke="${col('board')}" stroke-width="1.6"/>
      <text x="185" y="102" text-anchor="middle" fill="${lbl('board')}" font-family="Consolas, monospace" font-size="9">PCB</text>
      <rect x="148" y="132" width="24" height="7" fill="${col('port')}"/>
      <line x1="206" y1="42" x2="232" y2="42" stroke="#2A3748" stroke-width="1"/>
      <text x="236" y="45" fill="${lbl('screen')}" font-family="Consolas, monospace" font-size="10.5">экран</text>
      <line x1="172" y1="136" x2="232" y2="128" stroke="#2A3748" stroke-width="1"/>
      <text x="236" y="131" fill="${lbl('port')}" font-family="Consolas, monospace" font-size="10.5">разъём</text>
      <line x1="122" y1="98" x2="88" y2="98" stroke="#2A3748" stroke-width="1"/>
      <text x="84" y="101" text-anchor="end" fill="${lbl('battery')}" font-family="Consolas, monospace" font-size="10.5">АКБ</text>
    </svg>`;
  }

  function renderConsole() {
    const m = getModel(state.modelId);
    const cat = getCat(m.cat);
    const anyOrder = m.jobs.some((j) => j.stock === 'order');
    const pill = document.getElementById('console-stock-pill');
    pill.textContent = anyOrder ? 'склад: часть 1-2 дня' : 'склад: в наличии';
    pill.className = `stock-pill ${anyOrder ? 'is-warn' : 'is-ok'}`;
    document.getElementById('console-cmd-text').textContent = `port check --model "${m.name}"`;

    if (!m.jobs.some((j) => j.node === state.activeNode)) {
      state.activeNode = m.jobs[0].node;
    }
    document.getElementById('console-schematic').innerHTML = buildSchematicSvg(cat.shape, state.activeNode);

    document.getElementById('console-rows').innerHTML = m.jobs.slice(0, 3)
      .map(
        (j) => `<button type="button" class="c-row${j.node === state.activeNode ? ' is-active' : ''}" data-cnode="${j.node}">
          <span class="c-row-name">${escHtml(j.name)}</span>
          <span class="c-row-price">${fmtRub(j.price)}</span>
        </button>`
      )
      .join('');

    document.querySelectorAll('.quick-chips .chip').forEach((c) => {
      c.classList.toggle('is-active', c.dataset.pickModel === state.modelId);
    });
  }

  function renderCatalog() {
    const catHost = document.getElementById('cat-tabs');
    catHost.innerHTML = DATA.categories
      .map((c) => `<button type="button" class="cat-tab" role="tab" aria-selected="${c.id === state.category ? 'true' : 'false'}" data-cat="${c.id}">${escHtml(c.label)}</button>`)
      .join('');

    const modelsInCat = DATA.models.filter((m) => m.cat === state.category);
    if (!modelsInCat.some((m) => m.id === state.modelId)) {
      state.modelId = modelsInCat[0].id;
    }
    document.getElementById('model-chips').innerHTML = modelsInCat
      .map((m) => `<button type="button" class="chip mono${m.id === state.modelId ? ' is-active' : ''}" data-model="${m.id}">${escHtml(m.name)}</button>`)
      .join('');

    const m = getModel(state.modelId);
    document.getElementById('active-model-label').textContent = m.name;

    const q = state.catalogFilter.trim().toLowerCase();
    const rows = q
      ? DATA.models.flatMap((mod) =>
          mod.jobs
            .filter((j) => mod.name.toLowerCase().includes(q) || j.name.toLowerCase().includes(q))
            .map((j) => ({ mod, j }))
        ).slice(0, 12)
      : m.jobs.map((j) => ({ mod: m, j }));

    const tbody = document.getElementById('price-tbody');
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="color:var(--muted);padding:20px;">По вашему запросу ничего не найдено.</td></tr>';
      return;
    }
    tbody.innerHTML = rows
      .map(({ mod, j }) => {
        const isPicked = state.picked.some((p) => p.modelId === mod.id && p.jobId === j.id);
        const stCls = j.stock === 'in_stock' ? 'is-ok' : 'is-warn';
        const stTxt = j.stock === 'in_stock' ? 'В наличии' : '1-2 дня';
        return `<tr>
          <th scope="row">${q ? `<span class="mono" style="color:var(--accent);font-size:12px;">${escHtml(mod.name)} · </span>` : ''}${escHtml(j.name)}</th>
          <td><span class="st-badge ${stCls}"><i class="st-dot"></i>${stTxt}</span></td>
          <td class="mono">${escHtml(j.time)}</td>
          <td class="mono">${escHtml(j.warranty)}</td>
          <td class="num-col mono"><strong>${fmtRub(j.price)}</strong></td>
          <td class="act-col"><button type="button" class="pick-btn${isPicked ? ' is-picked' : ''}" data-pick-job="${mod.id}|${j.id}">${isPicked ? 'Выбрано' : '+ В смету'}</button></td>
        </tr>`;
      })
      .join('');
  }

  function renderEstimate() {
    const strip = document.getElementById('estimate-strip');
    const subtotal = state.picked.reduce((s, p) => s + p.price, 0);
    const hasDiscount = state.picked.length >= 2;
    const discount = hasDiscount ? Math.round(subtotal * 0.1) : 0;
    const total = subtotal - discount;

    strip.hidden = state.picked.length === 0;
    document.getElementById('est-count').textContent = `Выбрано: ${state.picked.length}`;
    document.getElementById('est-total').textContent = fmtRub(total);
    document.getElementById('est-discount-note').textContent = hasDiscount ? `скидка -10% (-${fmtRub(discount)}) за комплекс` : '';

    const attList = document.getElementById('attached-list');
    if (state.picked.length === 0) {
      attList.innerHTML = '<span style="color:var(--muted);">Позиции не выбраны: укажите модель и проблему справа.</span>';
    } else {
      attList.innerHTML = [
        ...state.picked.map((p) => `<div>• ${escHtml(p.modelName)}: ${escHtml(p.jobName)} <span class="mono" style="color:var(--accent);">${fmtRub(p.price)}</span></div>`),
        `<div class="mono" style="padding-top:4px;border-top:1px solid var(--grid);font-weight:700;">Итого: ${fmtRub(total)}${hasDiscount ? ' (со скидкой -10%)' : ''}</div>`,
      ].join('');
    }
  }

  function renderTracker(codeQuery) {
    const samplesHost = document.getElementById('tracker-samples');
    samplesHost.innerHTML = state.tickets.slice(0, 4)
      .map((t) => `<button type="button" class="chip mono" data-ticket="${escHtml(t.code)}">${escHtml(t.code)}</button>`)
      .join('');

    const q = String(codeQuery || '').trim().toUpperCase();
    const ticket = state.tickets.find((t) => t.code.toUpperCase() === q) || null;
    const host = document.getElementById('tracker-result');
    if (!ticket) {
      host.innerHTML = `<p style="margin:0;color:var(--muted);">Квитанция <span class="mono">${escHtml(q)}</span> не найдена. Попробуйте примеры выше.</p>`;
      return;
    }

    const steps = ['Принят', 'Диагностика', 'Ремонт', 'Тест ОТК', 'Готов'];
    host.innerHTML = `
      <div class="tr-head">
        <div>
          <h3 class="tr-title"><span class="mono" style="color:var(--accent);">${escHtml(ticket.code)}</span> · ${escHtml(ticket.model)}</h3>
          <div class="tr-meta">Мастер: ${escHtml(ticket.master)} · Обновлено: ${escHtml(ticket.updated)}</div>
        </div>
        <div class="tr-price mono">${fmtRub(ticket.total)}</div>
      </div>
      <ol class="tr-steps">
        ${steps
          .map((label, idx) => {
            const n = idx + 1;
            const cls = n < ticket.step ? 'is-done' : n === ticket.step ? 'is-now' : '';
            return `<li class="tr-step ${cls}"><span>0${n}</span>${label}</li>`;
          })
          .join('')}
      </ol>
      <div class="tr-log">
        ${ticket.log.map((line) => `<div>&gt; ${escHtml(line)}</div>`).join('')}
      </div>
    `;
  }

  function renderStandards() {
    document.getElementById('standards-grid').innerHTML = DATA.standards
      .map((s) => `<article class="grid-box std-card"><span class="plus-mark pm-tl" aria-hidden="true">+</span><span class="std-code mono">${escHtml(s.code)}</span><h3>${escHtml(s.title)}</h3><p>${escHtml(s.desc)}</p></article>`)
      .join('');
  }

  function selectModel(modelId) {
    const m = getModel(modelId);
    state.modelId = m.id;
    state.category = m.cat;
    state.activeNode = m.jobs[0].node;
    document.getElementById('f-model').value = m.name;
    renderConsole();
    renderCatalog();
  }

  function initReveals() {
    const items = Array.from(document.querySelectorAll('.rv'));
    if (!items.length || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
        });
      },
      { threshold: 0.1 }
    );
    items.forEach((el) => io.observe(el));
    setTimeout(() => items.forEach((el) => el.classList.add('is-visible')), 2400);
  }

  function bindEvents() {
    const searchInput = document.getElementById('hero-search-input');
    const suggestBox = document.getElementById('hero-search-results');

    function updateSuggest() {
      const q = searchInput.value.trim().toLowerCase();
      if (!q) { suggestBox.hidden = true; return; }
      const matches = DATA.models.filter((m) => m.name.toLowerCase().includes(q) || m.cat.includes(q)).slice(0, 6);
      if (!matches.length) {
        suggestBox.innerHTML = '<div style="padding:10px 12px;color:var(--muted);font-size:13px;">Модель не найдена, выберите ближайшую в прайсе</div>';
        suggestBox.hidden = false;
        return;
      }
      suggestBox.innerHTML = matches
        .map((m) => `<button type="button" class="suggest-item" data-suggest-model="${m.id}"><span>${escHtml(m.name)}</span><span class="mono" style="color:var(--accent);">от ${fmtRub(Math.min(...m.jobs.map((j) => j.price)))}</span></button>`)
        .join('');
      suggestBox.hidden = false;
    }

    searchInput.addEventListener('input', updateSuggest);
    document.getElementById('hero-search-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = searchInput.value.trim().toLowerCase();
      const first = DATA.models.find((m) => m.name.toLowerCase().includes(q));
      if (first) { selectModel(first.id); suggestBox.hidden = true; }
      else { updateSuggest(); }
    });

    document.addEventListener('click', (e) => {
      const pm = e.target.closest('[data-pick-model]');
      if (pm) { selectModel(pm.dataset.pickModel); searchInput.value = getModel(pm.dataset.pickModel).name; suggestBox.hidden = true; return; }

      const sm = e.target.closest('[data-suggest-model]');
      if (sm) { selectModel(sm.dataset.suggestModel); searchInput.value = getModel(sm.dataset.suggestModel).name; suggestBox.hidden = true; return; }

      const cn = e.target.closest('[data-cnode]');
      if (cn) { state.activeNode = cn.dataset.cnode; renderConsole(); return; }

      const ct = e.target.closest('[data-cat]');
      if (ct) { state.category = ct.dataset.cat; state.catalogFilter = ''; document.getElementById('catalog-filter').value = ''; renderCatalog(); renderConsole(); return; }

      const mod = e.target.closest('[data-model]');
      if (mod) { selectModel(mod.dataset.model); return; }

      const pj = e.target.closest('[data-pick-job]');
      if (pj) {
        const [mid, jid] = pj.dataset.pickJob.split('|');
        const idx = state.picked.findIndex((p) => p.modelId === mid && p.jobId === jid);
        if (idx >= 0) {
          state.picked.splice(idx, 1);
        } else {
          const m = getModel(mid);
          const j = m.jobs.find((x) => x.id === jid);
          if (j) state.picked.push({ modelId: m.id, modelName: m.name, jobId: j.id, jobName: j.name, price: j.price });
        }
        renderCatalog();
        renderEstimate();
        return;
      }

      const tk = e.target.closest('[data-ticket]');
      if (tk) {
        document.getElementById('tracker-input').value = tk.dataset.ticket;
        renderTracker(tk.dataset.ticket);
        return;
      }

      const vb = e.target.closest('[data-visit]');
      if (vb) {
        state.visitMode = vb.dataset.visit;
        document.querySelectorAll('.visit-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.visit === state.visitMode));
        return;
      }
    });

    document.getElementById('console-jump-btn').addEventListener('click', () => {
      document.getElementById('catalog').scrollIntoView({ behavior: 'smooth' });
    });

    document.getElementById('catalog-filter').addEventListener('input', (e) => {
      state.catalogFilter = e.target.value;
      renderCatalog();
    });

    document.getElementById('est-clear-btn').addEventListener('click', () => {
      state.picked = [];
      renderCatalog();
      renderEstimate();
    });
    document.getElementById('book-clear-sel').addEventListener('click', () => {
      state.picked = [];
      renderCatalog();
      renderEstimate();
    });
    document.getElementById('est-book-btn').addEventListener('click', () => {
      document.getElementById('book').scrollIntoView({ behavior: 'smooth' });
      document.getElementById('f-name').focus({ preventScroll: true });
    });

    document.getElementById('tracker-form').addEventListener('submit', (e) => {
      e.preventDefault();
      renderTracker(document.getElementById('tracker-input').value);
    });

    document.getElementById('book-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const err = document.getElementById('f-error');
      err.hidden = true;
      const name = document.getElementById('f-name').value.trim();
      const phone = document.getElementById('f-phone').value.trim();
      const model = document.getElementById('f-model').value.trim();
      const comment = document.getElementById('f-comment').value.trim();
      if (name.length < 2 || phone.replace(/\D/g, '').length < 7 || model.length < 2) {
        err.textContent = 'Укажите имя, телефон и модель устройства.';
        err.hidden = false;
        return;
      }

      const code = `ПР-${Math.floor(500 + Math.random() * 490)}`;
      const sub = state.picked.reduce((s, p) => s + p.price, 0);
      const total = state.picked.length >= 2 ? Math.round(sub * 0.9) : sub;
      const ticket = {
        code,
        model,
        jobs: state.picked.length ? state.picked.map((p) => p.jobName) : ['Первичная диагностика'],
        total,
        master: 'Назначается',
        step: 1,
        updated: 'Только что',
        log: [
          `Заявка создана (${state.visitMode === 'courier' ? 'выезд курьера' : 'сдача в сервисе'}).`,
          ...(comment ? [`Комментарий клиента: ${comment}`] : ['Ожидаем устройство на ул. Демёхина, 22.']),
        ],
      };
      saveUserTicket(ticket);
      renderTracker(code);

      document.getElementById('book-form').hidden = true;
      document.getElementById('ok-code').textContent = code;
      document.getElementById('ok-desc').textContent = `Устройство: ${model}. ${total > 0 ? `Смета: ${fmtRub(total)}. ` : ''}Квитанция уже доступна в трекере статуса выше.`;
      document.getElementById('book-success').hidden = false;
      document.getElementById('ok-open-tracker').onclick = () => {
        document.getElementById('tracker-input').value = code;
        renderTracker(code);
        document.getElementById('tracker').scrollIntoView({ behavior: 'smooth' });
      };
    });

    document.getElementById('ok-new-btn').addEventListener('click', () => {
      document.getElementById('book-success').hidden = true;
      document.getElementById('book-form').hidden = false;
    });

    const navToggle = document.getElementById('nav-toggle');
    const mobileMenu = document.getElementById('mobile-menu');
    navToggle.addEventListener('click', () => {
      const open = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', open ? 'false' : 'true');
      mobileMenu.hidden = open;
    });
    mobileMenu.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        navToggle.setAttribute('aria-expanded', 'false');
        mobileMenu.hidden = true;
      });
    });
  }

  loadTickets();
  updateLabStatus();
  renderConsole();
  renderCatalog();
  renderEstimate();
  renderTracker('ПР-402');
  renderStandards();
  bindEvents();
  initReveals();
})();
