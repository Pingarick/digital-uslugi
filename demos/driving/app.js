(() => {
  'use strict';

  const CFG = window.KURS_CONFIG || {};
  const DATA = window.KURS_DATA || { tariffs: [], groups: [], docs: [], faq: [] };
  const state = {
    tariffId: 'b-mkpp',
    payMode: 'split',
    theoryMode: 'class',
    checkedDocs: [],
    openFaq: 0,
  };

  const fmt = (n) => `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₽`;
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const getTariff = (id) => DATA.tariffs.find((t) => t.id === id) || DATA.tariffs[0];

  function populateSelects() {
    const opts = DATA.tariffs.map((t) => `<option value="${t.id}">${esc(t.name)} (${fmt(t.price)})</option>`).join('');
    document.getElementById('f-tariff').innerHTML = opts;
    document.getElementById('c-tariff').innerHTML = opts;
    document.getElementById('f-group').innerHTML = DATA.groups.map((g) => `<option value="${g.id}">${esc(g.label)}</option>`).join('');
  }

  function renderHeroAndTable() {
    const t = getTariff(state.tariffId);
    document.getElementById('f-tariff').value = t.id;
    document.getElementById('c-tariff').value = t.id;
    document.getElementById('hero-first-pay').textContent = fmt(Math.round(t.price * 0.35 / 100) * 100);

    document.getElementById('tariffs-tbody').innerHTML = DATA.tariffs
      .map((row) => {
        const part = Math.round(row.price / 3 / 100) * 100;
        const active = row.id === state.tariffId;
        return `<tr>
          <th scope="row">${esc(row.name)}<small>${esc(row.note)}</small></th>
          <td class="num mono">${esc(row.theory)}</td>
          <td class="num mono">${esc(row.driving)}</td>
          <td class="num mono">${esc(row.term)}</td>
          <td class="num mono"><strong>${fmt(row.price)}</strong></td>
          <td class="num mono">от ${fmt(part)}</td>
          <td class="act"><button type="button" class="row-pick-btn${active ? ' is-active' : ''}" data-pick-tariff="${row.id}">${active ? 'Выбрано' : 'Выбрать'}</button></td>
        </tr>`;
      })
      .join('');
  }

  function renderCalc() {
    const t = getTariff(state.tariffId);
    document.querySelectorAll('[data-pay]').forEach((b) => b.classList.toggle('is-active', b.dataset.pay === state.payMode));
    document.querySelectorAll('[data-theory]').forEach((b) => b.classList.toggle('is-active', b.dataset.theory === state.theoryMode));

    const total = state.payMode === 'full' ? Math.max(0, t.price - 2000) : t.price;
    let rows = [];
    if (state.payMode === 'full') {
      rows = [['Единый платёж', 'В день подписания договора', fmt(total)]];
    } else {
      const p1 = Math.round((t.price * 0.35) / 100) * 100;
      const p2 = Math.round((t.price * 0.35) / 100) * 100;
      const p3 = t.price - p1 - p2;
      rows = [
        ['1-й платёж (35%)', 'В день старта группы', fmt(p1)],
        ['2-й платёж (35%)', 'Через 30 дней', fmt(p2)],
        ['3-й платёж (30%)', 'Перед внутренним экзаменом', fmt(p3)],
      ];
    }

    document.getElementById('schedule-tbody').innerHTML = rows
      .map(([a, b, c]) => `<tr><td>${a}</td><td>${b}</td><td class="num mono"><strong>${c}</strong></td></tr>`)
      .join('');
    document.getElementById('calc-total-val').textContent = fmt(total);
    document.getElementById('calc-note').textContent =
      state.theoryMode === 'online'
        ? `${t.note}. Теория доступна в личном кабинете 24/7 с разбором билетов.`
        : `${t.note}. Очные лекции в классе на ул. Котельникова, 7.`;
  }

  function renderDocs() {
    document.getElementById('docs-counter').textContent = `Готово: ${state.checkedDocs.length} из ${DATA.docs.length}`;
    document.getElementById('docs-list').innerHTML = DATA.docs
      .map((d) => {
        const ck = state.checkedDocs.includes(d.id);
        return `<li class="doc-item${ck ? ' is-checked' : ''}">
          <label>
            <input type="checkbox" data-doc="${d.id}"${ck ? ' checked' : ''}>
            <span>${esc(d.title)}${d.required ? '' : ' <span class="doc-opt">(если нужно)</span>'}</span>
          </label>
        </li>`;
      })
      .join('');
  }

  function renderFaq() {
    document.getElementById('faq-list').innerHTML = DATA.faq
      .map((f, idx) => {
        const open = idx === state.openFaq;
        return `<div class="faq-item">
          <button type="button" class="faq-btn" aria-expanded="${open ? 'true' : 'false'}" data-faq="${idx}">
            <span>${esc(f.q)}</span>
            <span class="faq-sign">${open ? '-' : '+'}</span>
          </button>
          <p class="faq-ans"${open ? '' : ' hidden'}>${esc(f.a)}</p>
        </div>`;
      })
      .join('');
  }

  function bindEvents() {
    document.getElementById('f-tariff').addEventListener('change', (e) => {
      state.tariffId = e.target.value;
      renderHeroAndTable();
      renderCalc();
    });
    document.getElementById('c-tariff').addEventListener('change', (e) => {
      state.tariffId = e.target.value;
      renderHeroAndTable();
      renderCalc();
    });

    document.addEventListener('click', (e) => {
      const pt = e.target.closest('[data-pick-tariff]');
      if (pt) {
        state.tariffId = pt.dataset.pickTariff;
        renderHeroAndTable();
        renderCalc();
        document.getElementById('calc').scrollIntoView({ behavior: 'smooth' });
        return;
      }
      const pm = e.target.closest('[data-pay]');
      if (pm) { state.payMode = pm.dataset.pay; renderCalc(); return; }
      const tm = e.target.closest('[data-theory]');
      if (tm) { state.theoryMode = tm.dataset.theory; renderCalc(); return; }
      const fq = e.target.closest('[data-faq]');
      if (fq) {
        const i = Number(fq.dataset.faq);
        state.openFaq = state.openFaq === i ? -1 : i;
        renderFaq();
      }
    });

    document.addEventListener('change', (e) => {
      if (e.target.matches('[data-doc]')) {
        const id = e.target.dataset.doc;
        state.checkedDocs = e.target.checked
          ? [...new Set([...state.checkedDocs, id])]
          : state.checkedDocs.filter((x) => x !== id);
        renderDocs();
      }
    });

    document.getElementById('enroll-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const err = document.getElementById('f-err');
      err.hidden = true;
      const name = document.getElementById('f-name').value.trim();
      const phone = document.getElementById('f-phone').value.trim();
      if (name.length < 2 || phone.replace(/\D/g, '').length < 7) {
        err.textContent = 'Укажите имя и корректный номер телефона.';
        err.hidden = false;
        return;
      }
      const t = getTariff(state.tariffId);
      const code = `КР-${Math.floor(100 + Math.random() * 899)}`;
      try {
        const prev = JSON.parse(localStorage.getItem(CFG.storageKey) || '[]');
        prev.unshift({ code, tariff: t.name, name, phone, ts: new Date().toISOString() });
        localStorage.setItem(CFG.storageKey, JSON.stringify(prev.slice(0, 15)));
      } catch {}
      document.getElementById('enroll-form').hidden = true;
      document.getElementById('ok-num').textContent = code;
      document.getElementById('ok-text').textContent = `Место предварительно закреплено: ${t.name} (${fmt(t.price)}). Методист перезвонит в рабочее время для подтверждения даты.`;
      document.getElementById('enroll-ok').hidden = false;
    });

    document.getElementById('ok-reset').addEventListener('click', () => {
      document.getElementById('enroll-ok').hidden = true;
      document.getElementById('enroll-form').hidden = false;
    });
  }

  populateSelects();
  renderHeroAndTable();
  renderCalc();
  renderDocs();
  renderFaq();
  bindEvents();
})();
