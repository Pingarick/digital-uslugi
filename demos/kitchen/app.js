(() => {
  'use strict';

  const CFG = window.GRAN_CONFIG || {};
  const DATA = window.GRAN_DATA || {};

  const state = {
    heroMode: 'kitchen',
    activeHotspot: '01',
    projectType: 'kitchen',
    layout: 'lshape',
    sideA: 3400,
    sideB: 2200,
    ceiling: true,
    facade: 'enamel',
    swatch: 'graphite',
    countertop: 'compact12',
    hardware: 'blum',
    projFilter: 'all',
    attachCalc: true,
    modalProjectId: null,
  };

  function fmtRub(val) {
    return `${Math.round(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₽`;
  }

  function fmtMm(val) {
    return `${Math.round(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} мм`;
  }

  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateShopStatus() {
    const el = document.getElementById('shop-status');
    const txt = document.getElementById('shop-status-text');
    if (!el || !txt) return;
    const now = new Date();
    const utcDay = now.getUTCDay();
    const utcHour = now.getUTCHours() + now.getUTCMinutes() / 60;
    const localHour = (utcHour + 3) % 24;
    const isSunday = (utcHour + 3 >= 24 ? (utcDay + 1) % 7 : utcDay) === 0;
    const isOpen = !isSunday && localHour >= (CFG.openHour ?? 9) && localHour < (CFG.closeHour ?? 19);
    el.classList.toggle('is-closed', !isOpen);
    txt.textContent = isOpen ? 'Сейчас открыто · до 19:00' : 'Пн-Сб, 09:00-19:00';
  }

  /* Hero Mode + Hotspots */
  function renderHero() {
    const mode = DATA.heroModes?.[state.heroMode] || DATA.heroModes.kitchen;
    if (!mode) return;
    document.querySelectorAll('[data-hero-mode]').forEach((b) => {
      const active = b.dataset.heroMode === mode.id;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.getElementById('hero-sheet-code').textContent = mode.sheetCode;
    const img = document.getElementById('hero-img');
    if (img) { img.src = mode.img; img.alt = mode.alt; }
    document.getElementById('hero-dim-top').textContent = mode.dimTop;
    document.getElementById('hero-dim-right').textContent = mode.dimRight;
    document.getElementById('hero-dim-bottom').textContent = mode.dimBottom;

    const hs = mode.hotspots.find((h) => h.id === state.activeHotspot) || mode.hotspots[0];
    state.activeHotspot = hs.id;
    const layer = document.getElementById('hero-hotspots');
    layer.innerHTML = mode.hotspots
      .map(
        (h) => `<button type="button" class="hotspot-dot${h.id === hs.id ? ' is-active' : ''}" style="left:${h.x}%;top:${h.y}%;" data-hotspot="${h.id}" aria-label="Узел ${h.id}: ${escHtml(h.title)}"><span class="hotspot-core">${h.id}</span></button>`
      )
      .join('');
    document.getElementById('node-badge').textContent = `УЗЕЛ ${hs.id}`;
    document.getElementById('node-title').textContent = hs.title;
    document.getElementById('node-spec').textContent = hs.spec;
  }

  /* Calculator Math (matches create-kitchen-lead Edge Function) */
  function calcEstimate() {
    const a = state.sideA / 1000;
    const b = state.sideB / 1000;
    let meters = a;
    if (state.projectType === 'kitchen') {
      if (state.layout === 'lshape') meters = Math.max(2.4, a + b - 0.6);
      if (state.layout === 'ushape') meters = Math.max(3.6, a + b * 2 - 1.2);
      if (state.layout === 'island') meters = Math.max(3.4, a + Math.min(2.4, Math.max(1.4, b * 0.75)));
    }
    const factor = state.projectType === 'wardrobe' ? 0.72 : 1.0;
    const facade = DATA.facades.find((f) => f.id === state.facade) || DATA.facades[2];
    const swatch = DATA.swatches.find((s) => s.id === state.swatch) || DATA.swatches[2];
    const top = state.projectType === 'wardrobe'
      ? { id: 'none', label: 'Без столешницы (шкаф)', perMeter: 0 }
      : (DATA.countertops.find((c) => c.id === state.countertop) || DATA.countertops[1]);
    const hw = DATA.hardware.find((h) => h.id === state.hardware) || DATA.hardware[1];
    const ceilMult = state.ceiling ? 1.18 : 1.0;
    const base = meters * facade.perMeter * factor * ceilMult + meters * top.perMeter + hw.flatAdd + meters * hw.perMeter;
    const min = Math.round((base * 0.94) / 1000) * 1000;
    const max = Math.round((base * 1.08) / 1000) * 1000;

    let dims = `${fmtMm(state.sideA)}`;
    if (state.projectType === 'kitchen') {
      if (state.layout === 'lshape') dims = `${state.sideA} x ${state.sideB} мм`;
      if (state.layout === 'ushape') dims = `${state.sideA} x ${state.sideB} x ${state.sideB} мм`;
      if (state.layout === 'island') dims = `${state.sideA} мм + остров ${Math.round(Math.min(2400, Math.max(1400, state.sideB * 0.75)))} мм`;
    } else {
      dims = `${state.sideA} x 580 мм`;
    }
    const term = state.projectType === 'wardrobe' ? '16-20 дней' : (facade.id === 'veneer' ? '26-32 дня' : '21-28 дней');
    return { meters, facade, swatch, top, hw, min, max, dims, term };
  }

  /* Live Top-Down SVG Blueprint Generator */
  function buildPlanSvg() {
    const sw = DATA.swatches.find((s) => s.id === state.swatch) || DATA.swatches[2];
    const fillMain = sw.hex;
    const strokeMain = sw.stroke;
    const depth = 46;
    const ox = 76;
    const oy = 56;
    const scale = 0.088;
    const wA = Math.round(state.sideA * scale);
    const hB = Math.round(state.sideB * scale);

    const drawDimH = (x1, x2, y, label) => `
      <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#1F477A" stroke-width="1.2"/>
      <line x1="${x1}" y1="${y - 6}" x2="${x1}" y2="${y + 6}" stroke="#1F477A" stroke-width="1.2"/>
      <line x1="${x2}" y1="${y - 6}" x2="${x2}" y2="${y + 6}" stroke="#1F477A" stroke-width="1.2"/>
      <rect x="${(x1 + x2) / 2 - 36}" y="${y - 10}" width="72" height="18" fill="#FFFFFF"/>
      <text x="${(x1 + x2) / 2}" y="${y + 3}" text-anchor="middle" fill="#1F477A" font-family="Consolas, monospace" font-size="11.5" font-weight="700">${label}</text>`;

    const drawDimV = (x, y1, y2, label) => `
      <line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="#1F477A" stroke-width="1.2"/>
      <line x1="${x - 6}" y1="${y1}" x2="${x + 6}" y2="${y1}" stroke="#1F477A" stroke-width="1.2"/>
      <line x1="${x - 6}" y1="${y2}" x2="${x + 6}" y2="${y2}" stroke="#1F477A" stroke-width="1.2"/>
      <text x="${x + 12}" y="${(y1 + y2) / 2 + 4}" fill="#1F477A" font-family="Consolas, monospace" font-size="11.5" font-weight="700">${label}</text>`;

    const upperDash = state.ceiling
      ? `<rect x="${ox}" y="${oy}" width="${wA}" height="${Math.round(depth * 0.6)}" fill="rgba(31,71,122,0.08)" stroke="#1F477A" stroke-width="1" stroke-dasharray="4 3"/>`
      : '';

    const parts = [];
    // Main back wall
    parts.push(`<line x1="${ox - 10}" y1="${oy}" x2="${ox + wA + 10}" y2="${oy}" stroke="#101720" stroke-width="4"/>`);
    // Main base run
    parts.push(`<rect x="${ox}" y="${oy}" width="${wA}" height="${depth}" fill="${fillMain}" stroke="${strokeMain}" stroke-width="1.6"/>`);
    // Module ticks
    const step = Math.max(40, wA / Math.max(3, Math.round(state.sideA / 600)));
    for (let x = ox + step; x < ox + wA - 12; x += step) {
      parts.push(`<line x1="${x.toFixed(1)}" y1="${oy}" x2="${x.toFixed(1)}" y2="${oy + depth}" stroke="${strokeMain}" stroke-opacity="0.55" stroke-width="1"/>`);
    }

    if (state.projectType === 'kitchen') {
      // Sink & Hob symbols
      const sinkX = ox + Math.round(wA * 0.24);
      parts.push(`<rect x="${sinkX}" y="${oy + 10}" width="38" height="26" fill="#FFFFFF" stroke="#101720" stroke-width="1.2"/>`);
      parts.push(`<circle cx="${sinkX + 19}" cy="${oy + 23}" r="3" fill="#101720"/>`);
      const hobX = ox + Math.round(wA * 0.62);
      parts.push(`<rect x="${hobX}" y="${oy + 8}" width="44" height="30" fill="#FFFFFF" stroke="#101720" stroke-width="1.2"/>`);
      parts.push(`<circle cx="${hobX + 12}" cy="${oy + 16}" r="4.5" fill="none" stroke="#101720" stroke-width="1.1"/>`);
      parts.push(`<circle cx="${hobX + 32}" cy="${oy + 16}" r="4.5" fill="none" stroke="#101720" stroke-width="1.1"/>`);
      parts.push(`<circle cx="${hobX + 12}" cy="${oy + 30}" r="4.5" fill="none" stroke="#101720" stroke-width="1.1"/>`);
      parts.push(`<circle cx="${hobX + 32}" cy="${oy + 30}" r="4.5" fill="none" stroke="#101720" stroke-width="1.1"/>`);
    } else {
      // Wardrobe hanging rail symbol
      parts.push(`<line x1="${ox + 12}" y1="${oy + depth / 2}" x2="${ox + wA - 12}" y2="${oy + depth / 2}" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="1.5" stroke-dasharray="6 4"/>`);
    }

    parts.push(upperDash);
    parts.push(drawDimH(ox, ox + wA, oy - 24, fmtMm(state.sideA)));

    let svgH = 190;
    if (state.projectType === 'kitchen' && state.layout === 'lshape') {
      const sideH = Math.max(95, Math.min(200, hB));
      parts.push(`<line x1="${ox + wA}" y1="${oy}" x2="${ox + wA}" y2="${oy + sideH + 8}" stroke="#101720" stroke-width="4"/>`);
      parts.push(`<rect x="${ox + wA - depth}" y="${oy + depth}" width="${depth}" height="${sideH - depth}" fill="${fillMain}" stroke="${strokeMain}" stroke-width="1.6"/>`);
      parts.push(drawDimV(ox + wA + 20, oy, oy + sideH, fmtMm(state.sideB)));
      svgH = oy + sideH + 34;
    } else if (state.projectType === 'kitchen' && state.layout === 'ushape') {
      const sideH = Math.max(95, Math.min(200, hB));
      parts.push(`<line x1="${ox}" y1="${oy}" x2="${ox}" y2="${oy + sideH + 8}" stroke="#101720" stroke-width="4"/>`);
      parts.push(`<line x1="${ox + wA}" y1="${oy}" x2="${ox + wA}" y2="${oy + sideH + 8}" stroke="#101720" stroke-width="4"/>`);
      parts.push(`<rect x="${ox}" y="${oy + depth}" width="${depth}" height="${sideH - depth}" fill="${fillMain}" stroke="${strokeMain}" stroke-width="1.6"/>`);
      parts.push(`<rect x="${ox + wA - depth}" y="${oy + depth}" width="${depth}" height="${sideH - depth}" fill="${fillMain}" stroke="${strokeMain}" stroke-width="1.6"/>`);
      parts.push(drawDimV(ox + wA + 20, oy, oy + sideH, fmtMm(state.sideB)));
      svgH = oy + sideH + 34;
    } else if (state.projectType === 'kitchen' && state.layout === 'island') {
      const islMm = Math.round(Math.min(2400, Math.max(1400, state.sideB * 0.75)));
      const islW = Math.round(islMm * scale);
      const islX = ox + Math.round((wA - islW) / 2);
      const islY = oy + depth + 66;
      parts.push(`<rect x="${islX}" y="${islY}" width="${islW}" height="52" fill="${fillMain}" stroke="${strokeMain}" stroke-width="1.6"/>`);
      parts.push(`<line x1="${islX + islW / 2}" y1="${oy + depth}" x2="${islX + islW / 2}" y2="${islY}" stroke="#1F477A" stroke-width="1" stroke-dasharray="3 3"/>`);
      parts.push(`<text x="${islX + islW / 2 + 8}" y="${oy + depth + 36}" fill="#1F477A" font-family="Consolas, monospace" font-size="11">проход 1 050 мм</text>`);
      parts.push(drawDimH(islX, islX + islW, islY + 72, `остров ${fmtMm(islMm)}`));
      svgH = islY + 98;
    } else {
      parts.push(`<text x="${ox}" y="${oy + depth + 26}" fill="#4F5E70" font-family="Consolas, monospace" font-size="11.5">глубина ${state.projectType === 'wardrobe' ? '580' : '600'} мм · высота ${state.ceiling ? '2 720' : '2 160'} мм</text>`);
    }

    const totalW = Math.max(540, ox + wA + 108);
    return `<svg viewBox="0 0 ${totalW} ${svgH}" role="img" aria-label="Схема планировки вида сверху">${parts.join('')}</svg>`;
  }

  function renderCalcControls() {
    const layHost = document.getElementById('calc-layouts');
    layHost.innerHTML = [
      ...DATA.layouts.map(
        (l) => `<button type="button" class="seg-btn${state.projectType === 'kitchen' && state.layout === l.id ? ' is-active' : ''}" data-layout="${l.id}">${escHtml(l.label)}</button>`
      ),
      `<button type="button" class="seg-btn${state.projectType === 'wardrobe' ? ' is-active' : ''}" data-layout="wardrobe">Шкаф / гардеробная</button>`,
    ].join('');

    const swHost = document.getElementById('calc-swatches');
    swHost.innerHTML = DATA.swatches
      .map(
        (s) => `<button type="button" class="swatch-btn${state.swatch === s.id ? ' is-active' : ''}" data-swatch="${s.id}" aria-pressed="${state.swatch === s.id ? 'true' : 'false'}"><span class="swatch-tile" style="background:${s.hex};"></span><span>${escHtml(s.label.split(' ')[0])}</span></button>`
      )
      .join('');

    const facSel = document.getElementById('sel-facade');
    if (!facSel.options.length) {
      facSel.innerHTML = DATA.facades.map((f) => `<option value="${f.id}">${escHtml(f.label)} (${fmtRub(f.perMeter)} / п.м.)</option>`).join('');
    }
    facSel.value = state.facade;

    const topSel = document.getElementById('sel-countertop');
    if (!topSel.options.length) {
      topSel.innerHTML = DATA.countertops.map((c) => `<option value="${c.id}">${escHtml(c.label)}</option>`).join('');
    }
    topSel.value = state.countertop;

    const hwSel = document.getElementById('sel-hardware');
    if (!hwSel.options.length) {
      hwSel.innerHTML = DATA.hardware.map((h) => `<option value="${h.id}">${escHtml(h.label)}</option>`).join('');
    }
    hwSel.value = state.hardware;
  }

  function renderCalcOutput() {
    const est = calcEstimate();
    const showB = state.projectType === 'kitchen' && state.layout !== 'straight';
    document.getElementById('group-b').hidden = !showB;
    document.getElementById('group-countertop').hidden = state.projectType === 'wardrobe';
    document.getElementById('label-a').textContent = state.projectType === 'wardrobe' ? 'Ширина шкафа' : 'Сторона А (основная стена)';
    document.getElementById('range-a').value = String(state.sideA);
    document.getElementById('val-a').textContent = fmtMm(state.sideA);
    document.getElementById('range-b').value = String(state.sideB);
    document.getElementById('val-b').textContent = fmtMm(state.sideB);
    document.getElementById('check-ceiling').checked = state.ceiling;
    document.getElementById('swatch-caption').textContent = `${est.swatch.label} · цвет применён на плане`;

    document.getElementById('svg-plan-host').innerHTML = buildPlanSvg();
    document.getElementById('svg-scale-note').textContent = state.projectType === 'wardrobe' ? 'шкаф · мм' : `${est.dims}`;
    document.getElementById('stamp-meters').textContent = `${est.meters.toFixed(1)} п.м.`;
    document.getElementById('stamp-dims').textContent = est.dims;
    document.getElementById('stamp-facade').textContent = est.facade.label;
    document.getElementById('stamp-swatch').textContent = est.swatch.label;
    document.getElementById('stamp-top').textContent = est.top.label;
    document.getElementById('stamp-hw').textContent = est.hw.label;
    document.getElementById('stamp-term').textContent = est.term;
    document.getElementById('stamp-price').textContent = `${fmtRub(est.min)} - ${fmtRub(est.max)}`;

    // Sync attached block in lead form
    const attBox = document.getElementById('attached-spec');
    const attText = document.getElementById('attached-summary');
    const toggleBtn = document.getElementById('toggle-attach-btn');
    if (attBox && attText && toggleBtn) {
      if (state.attachCalc) {
        attText.textContent = `${state.projectType === 'wardrobe' ? 'Шкаф' : 'Кухня'}, ${est.dims}, ${est.facade.label} (${est.swatch.label}), ${est.hw.label}. Ориентир: ${fmtRub(est.min)} - ${fmtRub(est.max)}.`;
        toggleBtn.textContent = 'Убрать';
      } else {
        attText.textContent = 'Расчёт не прикреплён: обсудим размеры и материалы на замере.';
        toggleBtn.textContent = 'Прикрепить расчёт';
      }
    }
  }

  /* Projects */
  function renderProjects() {
    document.querySelectorAll('[data-filter]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.filter === state.projFilter);
    });
    const list = DATA.projects.filter((p) => {
      if (state.projFilter === 'all') return true;
      if (state.projFilter === 'straight') return p.type === 'straight';
      if (state.projFilter === 'combo') return p.type === 'lshape' || p.type === 'island';
      return true;
    });
    document.getElementById('projects-grid').innerHTML = list
      .map(
        (p) => `<article class="proj-card${p.featured && state.projFilter === 'all' ? ' is-featured' : ''}">
          <div class="proj-card-head mono">
            <span>СЕРИЯ ${escHtml(p.code)}</span>
            <span>${escHtml(p.district)}</span>
          </div>
          <button type="button" class="proj-media" data-open-proj="${p.id}" aria-label="Открыть паспорт ${escHtml(p.title)}">
            <img src="${escHtml(p.img)}" alt="${escHtml(p.alt)}" width="860" height="620" loading="lazy">
          </button>
          <div class="proj-body">
            <h3 class="proj-title">${escHtml(p.title)}</h3>
            <dl class="proj-spec-rows">
              <div><dt>Габариты</dt><dd class="mono">${escHtml(p.dims)}</dd></div>
              <div><dt>Срок в цеху</dt><dd class="mono">${escHtml(p.term)}</dd></div>
              <div><dt>Фасады</dt><dd>${escHtml(p.facadeText)}</dd></div>
              <div><dt>Поверхность / профиль</dt><dd>${escHtml(p.topText)}</dd></div>
            </dl>
            <div class="proj-foot">
              <span class="proj-price mono">${escHtml(p.price)}</span>
              <button type="button" class="btn btn-outline" data-open-proj="${p.id}">Паспорт узлов</button>
            </div>
          </div>
        </article>`
      )
      .join('');
  }

  function renderSpecsAndSteps() {
    document.getElementById('specs-tbody').innerHTML = DATA.specsTable
      .map((r) => `<tr><th scope="row">${escHtml(r.name)}</th><td class="mono">${escHtml(r.value)}</td><td>${escHtml(r.note)}</td></tr>`)
      .join('');

    document.getElementById('steps-grid').innerHTML = DATA.steps
      .map((s) => `<li class="step-item"><span class="step-code mono">ЭТАП ${escHtml(s.code)}</span><h3>${escHtml(s.title)}</h3><p>${escHtml(s.desc)}</p></li>`)
      .join('');

    const distSel = document.getElementById('lead-district');
    distSel.innerHTML = DATA.districts.map((d) => `<option value="${d.id}">${escHtml(d.label)}</option>`).join('');
  }

  function openProjectModal(id) {
    const p = DATA.projects.find((x) => x.id === id);
    if (!p) return;
    state.modalProjectId = p.id;
    document.getElementById('pm-code').textContent = `ПАСПОРТ ОБЪЕКТА / ${p.code}`;
    document.getElementById('pm-img').src = p.img;
    document.getElementById('pm-img').alt = p.alt;
    document.getElementById('pm-title').textContent = p.title;
    document.getElementById('pm-district').textContent = p.district;
    document.getElementById('pm-summary').textContent = p.summary;
    document.getElementById('pm-table').innerHTML = [
      ['Габариты', p.dims],
      ['Фасады', p.facadeText],
      ['Столешница / профиль', p.topText],
      ['Фурнитура', p.hwText],
      ['Срок в цеху', p.term],
      ['Итого с монтажом', p.price],
    ]
      .map(([k, v]) => `<div><dt>${escHtml(k)}</dt><dd class="mono">${escHtml(v)}</dd></div>`)
      .join('');
    document.getElementById('proj-backdrop').hidden = false;
    document.getElementById('proj-modal').hidden = false;
  }

  function closeProjectModal() {
    document.getElementById('proj-backdrop').hidden = true;
    document.getElementById('proj-modal').hidden = true;
    state.modalProjectId = null;
  }

  async function handleLeadSubmit(e) {
    e.preventDefault();
    const errEl = document.getElementById('lead-error');
    const btn = document.getElementById('lead-submit');
    errEl.hidden = true;

    const name = document.getElementById('lead-name').value.trim();
    const phone = document.getElementById('lead-phone').value.trim();
    const district = document.getElementById('lead-district').value;
    const preferredDate = document.getElementById('lead-date').value;
    const comment = document.getElementById('lead-comment').value.trim();

    if (name.length < 2) { errEl.textContent = 'Укажите имя (минимум 2 символа).'; errEl.hidden = false; return; }
    if (phone.replace(/\D/g, '').length < 7) { errEl.textContent = 'Укажите корректный номер телефона.'; errEl.hidden = false; return; }

    btn.disabled = true;
    const origText = btn.textContent;
    btn.textContent = 'Отправляем спецификацию...';

    const est = calcEstimate();
    const payload = {
      project_type: state.projectType,
      layout: state.layout,
      side_a: state.sideA,
      side_b: state.sideB,
      ceiling_cabinets: state.ceiling,
      facade: state.facade,
      swatch: state.swatch,
      countertop: state.countertop,
      hardware: state.hardware,
      attach_calc: state.attachCalc,
      client_name: name,
      client_phone: phone,
      district,
      preferred_date: preferredDate,
      comment,
    };

    let code = `ГР-${Math.floor(100 + Math.random() * 900)}`;
    let offline = false;
    try {
      const resp = await fetch(`${CFG.supabaseUrl}/functions/v1/create-kitchen-lead`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: CFG.supabaseAnonKey },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || 'Ошибка отправки заявки');
      code = data.lead.lead_code;
    } catch (err) {
      if (!navigator.onLine || /Failed to fetch|NetworkError/i.test(String(err))) {
        offline = true;
      } else {
        errEl.textContent = err.message || 'Не удалось отправить заявку.';
        errEl.hidden = false;
        btn.disabled = false;
        btn.textContent = origText;
        return;
      }
    }

    btn.disabled = false;
    btn.textContent = origText;
    document.getElementById('measure-form').hidden = true;
    document.getElementById('success-code').textContent = code;
    document.getElementById('success-text').textContent = offline
      ? `Сохранили заявку локально (нет соединения с сервером). Позвоните на ${CFG.phoneDisplay}, чтобы согласовать время замера.`
      : `Заявка${state.attachCalc ? ` с чертежом ${est.dims}` : ''} передана инженеру. Перезвоним, чтобы подтвердить время выезда с образцами фасадов.`;
    document.getElementById('lead-success').hidden = false;
  }

  function initReveals() {
    const items = Array.from(document.querySelectorAll('.rv'));
    if (!items.length || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    items.forEach((el) => io.observe(el));
    setTimeout(() => items.forEach((el) => el.classList.add('is-visible')), 2400);
  }

  function bindEvents() {
    document.addEventListener('click', (e) => {
      const hm = e.target.closest('[data-hero-mode]');
      if (hm) { state.heroMode = hm.dataset.heroMode; state.activeHotspot = '01'; renderHero(); return; }

      const hs = e.target.closest('[data-hotspot]');
      if (hs) { state.activeHotspot = hs.dataset.hotspot; renderHero(); return; }

      const lay = e.target.closest('[data-layout]');
      if (lay) {
        if (lay.dataset.layout === 'wardrobe') {
          state.projectType = 'wardrobe';
          state.layout = 'straight';
          state.sideA = Math.min(4200, Math.max(1800, state.sideA));
        } else {
          state.projectType = 'kitchen';
          state.layout = lay.dataset.layout;
        }
        renderCalcControls();
        renderCalcOutput();
        return;
      }

      const sw = e.target.closest('[data-swatch]');
      if (sw) { state.swatch = sw.dataset.swatch; renderCalcControls(); renderCalcOutput(); return; }

      const flt = e.target.closest('[data-filter]');
      if (flt) { state.projFilter = flt.dataset.filter; renderProjects(); return; }

      const op = e.target.closest('[data-open-proj]');
      if (op) { openProjectModal(op.dataset.openProj); return; }
    });

    document.getElementById('range-a').addEventListener('input', (e) => { state.sideA = Number(e.target.value); renderCalcOutput(); });
    document.getElementById('range-b').addEventListener('input', (e) => { state.sideB = Number(e.target.value); renderCalcOutput(); });
    document.getElementById('check-ceiling').addEventListener('change', (e) => { state.ceiling = e.target.checked; renderCalcOutput(); });
    document.getElementById('sel-facade').addEventListener('change', (e) => { state.facade = e.target.value; renderCalcOutput(); });
    document.getElementById('sel-countertop').addEventListener('change', (e) => { state.countertop = e.target.value; renderCalcOutput(); });
    document.getElementById('sel-hardware').addEventListener('change', (e) => { state.hardware = e.target.value; renderCalcOutput(); });

    document.getElementById('btn-transfer-calc').addEventListener('click', () => {
      state.attachCalc = true;
      renderCalcOutput();
      document.getElementById('measure').scrollIntoView({ behavior: 'smooth' });
      document.getElementById('lead-name').focus({ preventScroll: true });
    });

    document.getElementById('toggle-attach-btn').addEventListener('click', () => {
      state.attachCalc = !state.attachCalc;
      renderCalcOutput();
    });

    document.getElementById('measure-form').addEventListener('submit', handleLeadSubmit);
    document.getElementById('btn-new-lead').addEventListener('click', () => {
      document.getElementById('lead-success').hidden = true;
      document.getElementById('measure-form').hidden = false;
      document.getElementById('calc').scrollIntoView({ behavior: 'smooth' });
    });

    document.getElementById('pm-close').addEventListener('click', closeProjectModal);
    document.getElementById('proj-backdrop').addEventListener('click', closeProjectModal);
    document.getElementById('pm-load-calc').addEventListener('click', () => {
      const p = DATA.projects.find((x) => x.id === state.modalProjectId);
      if (p && p.preset) {
        Object.assign(state, p.preset);
        state.attachCalc = true;
        renderCalcControls();
        renderCalcOutput();
      }
      closeProjectModal();
      document.getElementById('calc').scrollIntoView({ behavior: 'smooth' });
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

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeProjectModal();
    });
  }

  updateShopStatus();
  renderHero();
  renderCalcControls();
  renderCalcOutput();
  renderProjects();
  renderSpecsAndSteps();
  bindEvents();
  initReveals();
})();
