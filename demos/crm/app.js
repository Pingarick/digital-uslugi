(() => {
  'use strict';

  const STORAGE_KEY = 'owner_crm_v1';
  const STATUS_META = {
    new: { label: 'Новая', next: 'work', nextLabel: 'В работу' },
    work: { label: 'В работе', next: 'done', nextLabel: 'Выполнено' },
    done: { label: 'Выполнено', next: null, nextLabel: '' },
    cancel: { label: 'Отменена', next: 'new', nextLabel: 'Вернуть' },
  };

  const state = {
    projects: [],
    projId: 'barber',
    view: 'table',
    statusFilter: 'all',
    query: '',
  };

  function cloneSeed() {
    return JSON.parse(JSON.stringify(window.CRM_SEED.projects));
  }

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      state.projects = Array.isArray(raw) && raw.length ? raw : cloneSeed();
    } catch {
      state.projects = cloneSeed();
    }
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.projects)); } catch {}
  }

  const fmt = (n) => `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₽`;
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const getProj = () => state.projects.find((p) => p.id === state.projId) || state.projects[0];

  function renderNav() {
    document.getElementById('proj-nav').innerHTML = state.projects
      .map((p) => {
        const openCount = p.items.filter((i) => i.status === 'new' || i.status === 'work').length;
        return `<button type="button" class="proj-btn${p.id === state.projId ? ' is-active' : ''}" data-proj="${p.id}">
          <span>${esc(p.short)}</span>
          <span class="proj-badge">${openCount}</span>
        </button>`;
      })
      .join('');
  }

  function renderKpis(proj) {
    const doneItems = proj.items.filter((i) => i.status === 'done');
    const revDone = doneItems.reduce((s, i) => s + Number(i.amount || 0), 0);
    const openCnt = proj.items.filter((i) => i.status === 'new' || i.status === 'work').length;
    const validItems = proj.items.filter((i) => i.status !== 'cancel');
    const avg = validItems.length ? validItems.reduce((s, i) => s + Number(i.amount || 0), 0) / validItems.length : 0;
    const tgCnt = proj.items.filter((i) => /telegram|mini app/i.test(i.source)).length;
    const tgPct = proj.items.length ? Math.round((tgCnt / proj.items.length) * 100) : 0;

    document.getElementById('proj-title').textContent = proj.name;
    document.getElementById('proj-sub').textContent = `${proj.niche} · локальный демо-режим`;
    document.getElementById('kpi-rev').textContent = fmt(revDone);
    document.getElementById('kpi-rev-note').textContent = `${doneItems.length} выполненных`;
    document.getElementById('kpi-open').textContent = String(openCnt);
    document.getElementById('kpi-avg').textContent = fmt(avg);
    document.getElementById('kpi-tg').textContent = `${tgPct}%`;
  }

  function renderChart(proj) {
    const todayDone = proj.items.filter((i) => i.status === 'done').reduce((s, i) => s + Number(i.amount || 0), 0);
    const vals = [...proj.baseRevenue.slice(0, 6), todayDone];
    const maxVal = Math.max(1000, ...vals);
    const weekTotal = vals.reduce((s, v) => s + v, 0);
    document.getElementById('chart-week-total').textContent = `Итого за 7 дн.: ${fmt(weekTotal)}`;

    const w = 680;
    const h = 166;
    const padL = 22;
    const padB = 30;
    const plotH = h - padB - 28;
    const slotW = (w - padL * 2) / vals.length;
    const barW = Math.min(54, slotW - 18);

    const bars = vals.map((v, i) => {
      const bh = v > 0 ? Math.max(4, Math.round((v / maxVal) * plotH)) : 2;
      const x = padL + i * slotW + (slotW - barW) / 2;
      const y = h - padB - bh;
      const isToday = i === vals.length - 1;
      const fill = isToday ? '#0F766E' : '#94A3B8';
      const lblVal = v >= 1000 ? `${Math.round(v / 1000)}к` : String(v);
      return `
        <rect x="${x.toFixed(1)}" y="${y}" width="${barW}" height="${bh}" rx="3" fill="${fill}"/>
        <text x="${(x + barW / 2).toFixed(1)}" y="${y - 6}" text-anchor="middle" fill="${isToday ? '#0F766E' : '#5A6577'}" font-family="Consolas, monospace" font-size="11.5" font-weight="700">${lblVal}</text>
        <text x="${(x + barW / 2).toFixed(1)}" y="${h - 10}" text-anchor="middle" fill="${isToday ? '#14181F' : '#64748B'}" font-family="Consolas, monospace" font-size="11">${esc(proj.days[i])}</text>
      `;
    }).join('');

    document.getElementById('chart-host').innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Столбчатый график выручки за 7 дней">
      <line x1="${padL}" y1="${h - padB}" x2="${w - padL}" y2="${h - padB}" stroke="#DCE1E8" stroke-width="1"/>
      ${bars}
    </svg>`;
  }

  function filteredItems(proj) {
    const q = state.query.trim().toLowerCase();
    return proj.items.filter((i) => {
      if (state.statusFilter !== 'all' && i.status !== state.statusFilter) return false;
      if (!q) return true;
      return `${i.id} ${i.client} ${i.phone} ${i.service}`.toLowerCase().includes(q);
    });
  }

  function renderOrders(proj) {
    const items = filteredItems(proj);
    document.querySelectorAll('.view-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.view === state.view));
    document.querySelectorAll('.f-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.st === state.statusFilter));
    document.getElementById('table-view').hidden = state.view !== 'table';
    document.getElementById('kanban-view').hidden = state.view !== 'kanban';

    const tbody = document.getElementById('crm-tbody');
    if (!items.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="padding:20px;color:var(--muted);">Заявок по выбранному фильтру нет.</td></tr>';
    } else {
      tbody.innerHTML = items.map((i) => {
        const isTg = /telegram|mini app/i.test(i.source);
        return `<tr>
          <td class="mono"><strong>${esc(i.id)}</strong></td>
          <td><strong>${esc(i.client)}</strong><br><span class="mono" style="font-size:12px;color:var(--muted);">${esc(i.phone)}</span></td>
          <td>${esc(i.service)}</td>
          <td class="mono" style="white-space:nowrap;">${esc(i.slot)}</td>
          <td><span class="src-tag${isTg ? ' is-tg' : ''}">${esc(i.source)}</span></td>
          <td class="num mono"><strong>${fmt(i.amount)}</strong></td>
          <td>
            <select class="status-sel st-${i.status}" data-change-status="${esc(i.id)}" aria-label="Статус ${esc(i.id)}">
              <option value="new"${i.status === 'new' ? ' selected' : ''}>Новая</option>
              <option value="work"${i.status === 'work' ? ' selected' : ''}>В работе</option>
              <option value="done"${i.status === 'done' ? ' selected' : ''}>Выполнено</option>
              <option value="cancel"${i.status === 'cancel' ? ' selected' : ''}>Отменена</option>
            </select>
          </td>
        </tr>`;
      }).join('');
    }

    const cols = ['new', 'work', 'done'];
    document.getElementById('kanban-view').innerHTML = cols.map((col) => {
      const colItems = items.filter((i) => i.status === col);
      const cards = colItems.length
        ? colItems.map((i) => {
            const meta = STATUS_META[i.status];
            return `<div class="k-card">
              <div class="k-top mono"><span>${esc(i.id)}</span><span>${esc(i.source)}</span></div>
              <div class="k-name">${esc(i.client)}</div>
              <div class="k-srv">${esc(i.service)}</div>
              <div class="k-foot">
                <strong class="mono">${fmt(i.amount)}</strong>
                ${meta.next ? `<button type="button" class="k-next" data-step-status="${esc(i.id)}" data-next="${meta.next}">${meta.nextLabel} -&gt;</button>` : '<span class="mono" style="font-size:12px;color:var(--accent);">Готово</span>'}
              </div>
            </div>`;
          }).join('')
        : '<p style="margin:6px 0;font-size:13px;color:var(--muted);">Пусто</p>';
      return `<div class="k-col"><div class="k-head"><span>${STATUS_META[col].label}</span><span class="mono" style="color:var(--muted);">${colItems.length}</span></div>${cards}</div>`;
    }).join('');
  }

  function renderAll() {
    const proj = getProj();
    renderNav();
    renderKpis(proj);
    renderChart(proj);
    renderOrders(proj);
  }

  function exportCsv() {
    const proj = getProj();
    const header = ['Код', 'Клиент', 'Телефон', 'Услуга', 'Время', 'Источник', 'Сумма (руб)', 'Статус'];
    const rows = proj.items.map((i) => [
      i.id, i.client, i.phone, i.service, i.slot, i.source, String(i.amount), STATUS_META[i.status]?.label || i.status,
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `crm-${proj.id}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function toggleModal(prefix, open) {
    document.getElementById(`${prefix}-bg`).hidden = !open;
    document.getElementById(`${prefix}-modal`).hidden = !open;
  }

  function bindEvents() {
    document.addEventListener('click', (e) => {
      const pb = e.target.closest('[data-proj]');
      if (pb) { state.projId = pb.dataset.proj; state.query = ''; document.getElementById('search-input').value = ''; renderAll(); return; }
      const vb = e.target.closest('[data-view]');
      if (vb) { state.view = vb.dataset.view; renderOrders(getProj()); return; }
      const fb = e.target.closest('[data-st]');
      if (fb) { state.statusFilter = fb.dataset.st; renderOrders(getProj()); return; }
      const sb = e.target.closest('[data-step-status]');
      if (sb) {
        const item = getProj().items.find((x) => x.id === sb.dataset.stepStatus);
        if (item) { item.status = sb.dataset.next; save(); renderAll(); }
      }
    });

    document.addEventListener('change', (e) => {
      if (e.target.matches('[data-change-status]')) {
        const item = getProj().items.find((x) => x.id === e.target.dataset.changeStatus);
        if (item) { item.status = e.target.value; save(); renderAll(); }
      }
    });

    document.getElementById('search-input').addEventListener('input', (e) => {
      state.query = e.target.value;
      renderOrders(getProj());
    });

    document.getElementById('export-csv-btn').addEventListener('click', exportCsv);

    document.getElementById('new-lead-btn').addEventListener('click', () => toggleModal('lead', true));
    document.getElementById('lm-close').addEventListener('click', () => toggleModal('lead', false));
    document.getElementById('lead-bg').addEventListener('click', () => toggleModal('lead', false));
    document.getElementById('lead-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const client = document.getElementById('m-client').value.trim();
      const phone = document.getElementById('m-phone').value.trim();
      const service = document.getElementById('m-service').value.trim();
      const amount = Math.max(0, Math.round(Number(document.getElementById('m-amount').value || 0)));
      const source = document.getElementById('m-source').value;
      if (!client || !service) return;
      const proj = getProj();
      proj.items.unshift({
        id: `${proj.short.slice(0, 2)}-${Math.floor(300 + Math.random() * 690)}`,
        client,
        phone: phone || '+7 (959) 000-00-00',
        service,
        slot: 'Сегодня, вручную',
        amount,
        source,
        status: 'new',
      });
      save();
      e.target.reset();
      toggleModal('lead', false);
      renderAll();
    });

    document.getElementById('open-api-btn').addEventListener('click', () => {
      document.getElementById('api-endpoint').value = getProj().apiHint;
      toggleModal('api', true);
    });
    document.getElementById('am-close').addEventListener('click', () => toggleModal('api', false));
    document.getElementById('am-ok').addEventListener('click', () => toggleModal('api', false));
    document.getElementById('api-bg').addEventListener('click', () => toggleModal('api', false));

    document.getElementById('reset-demo-btn').addEventListener('click', () => {
      state.projects = cloneSeed();
      save();
      renderAll();
    });
  }

  load();
  renderAll();
  bindEvents();
})();
