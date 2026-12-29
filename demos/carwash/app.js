(() => {
  'use strict';

  const CONFIG = window.CARWASH_CONFIG || {};
  const SUPABASE_URL = String(CONFIG.supabaseUrl || '').replace(/\/+$/, '');
  const SUPABASE_KEY = String(CONFIG.supabaseAnonKey || '').trim();
  const IS_FILE = window.location.protocol === 'file:';
  const IS_LIVE = !IS_FILE && Boolean(SUPABASE_URL && SUPABASE_KEY);
  const TELEGRAM_URL = String(CONFIG.telegramUrl || 'https://t.me/Pingachok23');
  const LOCAL_STORAGE_KEY = 'kontur_carwash_bookings_v1';

  const BOXES = [
    { id: 'box1', code: 'БОКС 01', shortName: 'Бокс 01', name: 'Бокс 01 · Кузов и экспресс', desc: 'Быстрый сбив, пена и осмос' },
    { id: 'box2', code: 'БОКС 02', shortName: 'Бокс 02', name: 'Бокс 02 · Комплекс кузов + салон', desc: 'Кузов, салон и сушка' },
    { id: 'box3', code: 'БОКС 03', shortName: 'Бокс 03', name: 'Бокс 03 · Уход, воск и бусы до 2,6 м', desc: 'Высокие ворота и защита' },
  ];

  const BODIES = [
    {
      id: 'sedan',
      name: 'Седан / Хэтчбек',
      mult: 1.0,
      svg: '<svg viewBox="0 0 40 20" width="34" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 13l3-6h18l5 4 5 2v2H4v-2z"/><circle cx="11" cy="15" r="2.2"/><circle cx="29" cy="15" r="2.2"/></svg>',
    },
    {
      id: 'crossover',
      name: 'Кроссовер / Универсал',
      mult: 1.2,
      svg: '<svg viewBox="0 0 40 20" width="34" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 13l2.5-7h19l5.5 4.5 5 2.5v2H3v-2z"/><circle cx="10.5" cy="15" r="2.5"/><circle cx="29" cy="15" r="2.5"/></svg>',
    },
    {
      id: 'suv',
      name: 'Внедорожник / Пикап',
      mult: 1.4,
      svg: '<svg viewBox="0 0 40 20" width="34" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 12V5h21l4 4h8v5H3v-2z"/><circle cx="10.5" cy="15" r="2.8"/><circle cx="29.5" cy="15" r="2.8"/></svg>',
    },
    {
      id: 'minivan',
      name: 'Минивэн / Бус до 2,6 м',
      mult: 1.55,
      svg: '<svg viewBox="0 0 40 20" width="34" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 14V4h26l6 6v4H3z"/><circle cx="10.5" cy="15" r="2.5"/><circle cx="29.5" cy="15" r="2.5"/></svg>',
    },
  ];

  const CATEGORIES = [
    { id: 'body', label: 'Кузов' },
    { id: 'complex', label: 'Комплексы' },
    { id: 'care', label: 'Уход' },
  ];

  const SERVICES = [
    {
      id: 'express',
      cat: 'body',
      name: 'Экспресс-сбив и пена',
      basePrice: 700,
      baseMin: 25,
      hit: false,
      desc: 'Бесконтактный сбив грязи, активная пена pH 7, арки и смыв.',
      chips: ['Бесконтактная пена', 'Коврики', 'Продувка замков'],
    },
    {
      id: 'twophase',
      cat: 'body',
      name: 'Двухфазная мойка с осмосом',
      basePrice: 1000,
      baseMin: 40,
      hit: false,
      desc: 'Две фазы против соли и реагентов, ручная варежка и финальный смыв без пятен.',
      chips: ['2 фазы pH 7', 'Ручная варежка', 'Осмос и сушка'],
    },
    {
      id: 'complex',
      cat: 'complex',
      name: 'Комплекс Кузов + Салон',
      basePrice: 1500,
      baseMin: 55,
      hit: true,
      desc: 'Самый частый выбор: чистый кузов с осмосом и аккуратная уборка всего салона.',
      chips: ['2 фазы + осмос', 'Пылесос и пороги', 'Стёкла изнутри'],
    },
    {
      id: 'full',
      cat: 'complex',
      name: 'Полный комплекс + багажник и воск',
      basePrice: 2000,
      baseMin: 75,
      hit: false,
      desc: 'Полная мойка с уборкой багажного отсека, проёмов и нанесением жидкого воска.',
      chips: ['Кузов + салон', 'Багажник', 'Восковой слой'],
    },
    {
      id: 'interior',
      cat: 'care',
      name: 'Деликатная уборка салона и пластика',
      basePrice: 900,
      baseMin: 35,
      hit: false,
      desc: 'Тщательный пылесос, протирка всех панелей матовым составом и чистые стёкла.',
      chips: ['Пылесос', 'Матовый пластик', 'Стёкла без разводов'],
    },
    {
      id: 'quartz',
      cat: 'care',
      name: 'Кварцевое покрытие и антидождь',
      basePrice: 1800,
      baseMin: 60,
      hit: false,
      desc: 'Гидрофобная защита лака на 3 месяца и обработка передних стёкол от дождя.',
      chips: ['Кварц на кузов', 'Антидождь', 'Гидрофобный эффект'],
    },
  ];

  const EXTRAS = [
    { id: 'tires', name: 'Чернение шин', priceRub: 150, extraMin: 5 },
    { id: 'seals', name: 'Продувка и силикон уплотнителей', priceRub: 200, extraMin: 5 },
    { id: 'rain', name: 'Антидождь лобового стекла', priceRub: 450, extraMin: 15 },
    { id: 'wax', name: 'Твёрдый гидрофобный воск', priceRub: 600, extraMin: 15 },
  ];

  const SLOTS = [
    '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00',
    '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00',
  ];

  const DOW_RU = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const MONTHS_RU = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

  // State
  let selectedBodyId = 'sedan';
  let selectedCatId = 'complex';
  let selectedServiceId = 'complex';
  let selectedExtras = new Set();
  let selectedBoxId = 'box1';
  let selectedDate = formatIsoDate(new Date());
  let selectedSlot = null;
  let busySlots = new Set();
  let currentDisplayedCalcPrice = 1500;
  let priceAnimFrame = null;

  // DOM refs
  const bodySwitcher = document.getElementById('body-switcher');
  const catTabs = document.getElementById('cat-tabs');
  const extrasList = document.getElementById('extras-list');
  const priceRows = document.getElementById('price-rows');
  const calcSumBody = document.getElementById('calc-sum-body');
  const calcSumService = document.getElementById('calc-sum-service');
  const calcSumExtras = document.getElementById('calc-sum-extras');
  const calcSumDur = document.getElementById('calc-sum-dur');
  const calcSumPrice = document.getElementById('calc-sum-price');
  const calcToBookingBtn = document.getElementById('calc-to-booking-btn');

  const bkBoxGrid = document.getElementById('bk-box-grid');
  const bkBodyGrid = document.getElementById('bk-body-grid');
  const bkServiceGrid = document.getElementById('bk-service-grid');
  const dateStrip = document.getElementById('date-strip');
  const slotsGrid = document.getElementById('slots-grid');
  const slotsStatus = document.getElementById('slots-status');
  const modeBadge = document.getElementById('mode-badge');

  const sumBox = document.getElementById('sum-box');
  const sumBody = document.getElementById('sum-body');
  const sumService = document.getElementById('sum-service');
  const sumExtras = document.getElementById('sum-extras');
  const sumDatetime = document.getElementById('sum-datetime');
  const sumPrice = document.getElementById('sum-price');

  const bookingForm = document.getElementById('booking-form');
  const clientNameInput = document.getElementById('client-name');
  const clientPhoneInput = document.getElementById('client-phone');
  const carInfoInput = document.getElementById('car-info');
  const errName = document.getElementById('err-name');
  const errPhone = document.getElementById('err-phone');
  const formError = document.getElementById('form-error');
  const submitBtn = document.getElementById('submit-btn');

  const bookingSuccess = document.getElementById('booking-success');
  const successMeta = document.getElementById('success-meta');
  const successNote = document.getElementById('success-note');
  const successTgLink = document.getElementById('success-tg-link');
  const newBookingBtn = document.getElementById('new-booking-btn');

  const myBookingsWrap = document.getElementById('my-bookings-wrap');
  const myBookingsList = document.getElementById('my-bookings-list');
  const clearLocalBtn = document.getElementById('clear-local-btn');

  const siteHeader = document.querySelector('.site-header');
  const scrollProgress = document.getElementById('scroll-progress');
  const navToggle = document.getElementById('nav-toggle');
  const mobileMenu = document.getElementById('mobile-menu');
  const copyAddressBtn = document.getElementById('copy-address-btn');

  let scrollToElementFn = (el) => {
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  // Helpers
  function roundTo50(num) {
    return Math.round(num / 50) * 50;
  }

  function formatRub(val) {
    return `${Math.round(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₽`;
  }

  function formatIsoDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatShortDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return `${d} ${MONTHS_RU[(m || 1) - 1]}`;
  }

  function getBody(id = selectedBodyId) {
    return BODIES.find((b) => b.id === id) || BODIES[0];
  }

  function getService(id = selectedServiceId) {
    return SERVICES.find((s) => s.id === id) || SERVICES[2];
  }

  function getBox(id = selectedBoxId) {
    return BOXES.find((b) => b.id === id) || BOXES[0];
  }

  function calcServicePrice(service, body = getBody()) {
    return roundTo50(service.basePrice * body.mult);
  }

  function calcTotals() {
    const body = getBody();
    const service = getService();
    let extrasPrice = 0;
    let extrasMin = 0;
    const extraNames = [];

    EXTRAS.forEach((ex) => {
      if (selectedExtras.has(ex.id)) {
        extrasPrice += ex.priceRub;
        extrasMin += ex.extraMin;
        extraNames.push(ex.name);
      }
    });

    return {
      priceRub: calcServicePrice(service, body) + extrasPrice,
      durationMin: service.baseMin + extrasMin,
      extraNames,
      extrasText: extraNames.join(', '),
    };
  }

  function animateCalcPrice(target) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      currentDisplayedCalcPrice = target;
      calcSumPrice.textContent = formatRub(target);
      return;
    }
    if (priceAnimFrame) window.cancelAnimationFrame(priceAnimFrame);
    const startVal = currentDisplayedCalcPrice;
    const startTime = performance.now();
    const duration = 220;

    function tick(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = startVal + (target - startVal) * eased;
      calcSumPrice.textContent = formatRub(val);
      if (t < 1) {
        priceAnimFrame = window.requestAnimationFrame(tick);
      } else {
        currentDisplayedCalcPrice = target;
        priceAnimFrame = null;
      }
    }
    priceAnimFrame = window.requestAnimationFrame(tick);
  }

  function readLocalBookings() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveLocalBooking(record) {
    const list = readLocalBookings();
    list.unshift(record);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list.slice(0, 20)));
    } catch {
      // ignore storage quota
    }
  }

  // Render Calculator
  function renderBodySwitcher() {
    bodySwitcher.innerHTML = '';
    BODIES.forEach((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `body-btn${b.id === selectedBodyId ? ' is-active' : ''}`;
      btn.setAttribute('aria-pressed', String(b.id === selectedBodyId));
      btn.innerHTML = `
        <span class="body-btn-top">
          ${b.svg}
          <span class="body-mult">×${b.mult.toFixed(b.mult === 1.55 ? 2 : 1)}</span>
        </span>
        <span class="body-btn-name">${b.name}</span>
      `;
      btn.addEventListener('click', () => {
        selectedBodyId = b.id;
        renderBodySwitcher();
        renderPriceRows();
        renderBookingSelectors();
        updateAllSummaries();
      });
      bodySwitcher.appendChild(btn);
    });
  }

  function renderCatTabs() {
    catTabs.innerHTML = '';
    CATEGORIES.forEach((c, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tab-btn';
      btn.setAttribute('role', 'tab');
      const active = c.id === selectedCatId;
      btn.setAttribute('aria-selected', String(active));
      btn.tabIndex = active ? 0 : -1;
      btn.textContent = c.label;
      btn.addEventListener('click', () => {
        selectedCatId = c.id;
        const firstInCat = SERVICES.find((s) => s.cat === c.id);
        if (firstInCat && getService().cat !== c.id) {
          selectedServiceId = firstInCat.id;
        }
        renderCatTabs();
        renderPriceRows();
        renderBookingSelectors();
        updateAllSummaries();
      });
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const dir = e.key === 'ArrowRight' ? 1 : -1;
          const next = CATEGORIES[(idx + dir + CATEGORIES.length) % CATEGORIES.length];
          selectedCatId = next.id;
          renderCatTabs();
          renderPriceRows();
          const focusBtn = catTabs.querySelector('[aria-selected="true"]');
          if (focusBtn) focusBtn.focus();
        }
      });
      catTabs.appendChild(btn);
    });
  }

  function renderExtras() {
    extrasList.innerHTML = '';
    EXTRAS.forEach((ex) => {
      const checked = selectedExtras.has(ex.id);
      const lbl = document.createElement('label');
      lbl.className = `extra-label${checked ? ' is-checked' : ''}`;

      const left = document.createElement('span');
      left.className = 'extra-left';

      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = checked;
      input.addEventListener('change', () => {
        if (input.checked) {
          selectedExtras.add(ex.id);
        } else {
          selectedExtras.delete(ex.id);
        }
        lbl.classList.toggle('is-checked', input.checked);
        updateAllSummaries();
      });

      const name = document.createElement('span');
      name.textContent = ex.name;
      left.append(input, name);

      const price = document.createElement('span');
      price.className = 'extra-price';
      price.textContent = `+${formatRub(ex.priceRub)}`;

      lbl.append(left, price);
      extrasList.appendChild(lbl);
    });
  }

  function renderPriceRows() {
    priceRows.innerHTML = '';
    const body = getBody();
    const list = SERVICES.filter((s) => s.cat === selectedCatId);
    list.forEach((s) => {
      const row = document.createElement('div');
      row.className = `price-row${s.id === selectedServiceId ? ' is-selected' : ''}`;

      const main = document.createElement('div');
      main.className = 'price-row-main';

      const head = document.createElement('div');
      head.className = 'price-row-head';
      const name = document.createElement('h3');
      name.className = 'price-row-name';
      name.textContent = s.name;
      head.appendChild(name);
      if (s.hit) {
        const badge = document.createElement('span');
        badge.className = 'hit-badge';
        badge.textContent = 'Чаще выбирают';
        head.appendChild(badge);
      }

      const desc = document.createElement('p');
      desc.className = 'price-row-desc';
      desc.textContent = s.desc;

      const chips = document.createElement('div');
      chips.className = 'price-row-chips';
      s.chips.forEach((ch) => {
        const span = document.createElement('span');
        span.className = 'spec-chip';
        span.textContent = ch;
        chips.appendChild(span);
      });

      main.append(head, desc, chips);

      const side = document.createElement('div');
      side.className = 'price-row-side';

      const val = document.createElement('span');
      val.className = 'price-row-val';
      val.textContent = formatRub(calcServicePrice(s, body));

      const dur = document.createElement('span');
      dur.className = 'price-row-dur';
      dur.textContent = `${s.baseMin} мин`;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn ${s.id === selectedServiceId ? 'btn-accent' : 'btn-outline'} price-row-btn`;
      btn.textContent = s.id === selectedServiceId ? 'ВЫБРАНО' : 'ВЫБРАТЬ';
      btn.addEventListener('click', () => {
        selectedServiceId = s.id;
        renderPriceRows();
        renderBookingSelectors();
        updateAllSummaries();
      });

      side.append(val, dur, btn);
      row.append(main, side);
      priceRows.appendChild(row);
    });
  }

  // Render Booking selectors
  function renderBookingSelectors() {
    bkBoxGrid.innerHTML = '';
    BOXES.forEach((box) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pick-btn${box.id === selectedBoxId ? ' is-active' : ''}`;
      btn.setAttribute('aria-pressed', String(box.id === selectedBoxId));
      btn.innerHTML = `<span class="pick-title">${box.shortName}</span><span class="pick-meta">${box.desc}</span>`;
      btn.addEventListener('click', () => {
        if (selectedBoxId === box.id) return;
        selectedBoxId = box.id;
        selectedSlot = null;
        renderBookingSelectors();
        updateAllSummaries();
        loadSlots();
      });
      bkBoxGrid.appendChild(btn);
    });

    bkBodyGrid.innerHTML = '';
    BODIES.forEach((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pick-btn${b.id === selectedBodyId ? ' is-active' : ''}`;
      btn.setAttribute('aria-pressed', String(b.id === selectedBodyId));
      btn.innerHTML = `<span class="pick-title">${b.name.split(' / ')[0]}</span><span class="pick-meta">коэф. ×${b.mult.toFixed(b.mult === 1.55 ? 2 : 1)}</span>`;
      btn.addEventListener('click', () => {
        selectedBodyId = b.id;
        renderBodySwitcher();
        renderPriceRows();
        renderBookingSelectors();
        updateAllSummaries();
      });
      bkBodyGrid.appendChild(btn);
    });

    bkServiceGrid.innerHTML = '';
    const body = getBody();
    SERVICES.forEach((s) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pick-btn${s.id === selectedServiceId ? ' is-active' : ''}`;
      btn.setAttribute('aria-pressed', String(s.id === selectedServiceId));
      btn.innerHTML = `<span class="pick-title">${s.name}</span><span class="pick-meta">${formatRub(calcServicePrice(s, body))} · ${s.baseMin} мин</span>`;
      btn.addEventListener('click', () => {
        selectedServiceId = s.id;
        selectedCatId = s.cat;
        renderCatTabs();
        renderPriceRows();
        renderBookingSelectors();
        updateAllSummaries();
      });
      bkServiceGrid.appendChild(btn);
    });
  }

  function renderDates() {
    dateStrip.innerHTML = '';
    const today = new Date();
    for (let i = 0; i < 14; i++) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      const iso = formatIsoDate(d);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `date-btn${iso === selectedDate ? ' is-active' : ''}`;
      btn.setAttribute('aria-pressed', String(iso === selectedDate));
      const dowLabel = i === 0 ? 'сег' : i === 1 ? 'зав' : DOW_RU[d.getDay()];
      btn.innerHTML = `<span class="date-dow">${dowLabel}</span><span class="date-num">${d.getDate()} ${MONTHS_RU[d.getMonth()]}</span>`;
      btn.addEventListener('click', () => {
        selectedDate = iso;
        selectedSlot = null;
        renderDates();
        updateAllSummaries();
        loadSlots();
      });
      dateStrip.appendChild(btn);
    }
  }

  function renderSlots() {
    slotsGrid.innerHTML = '';
    const todayIso = formatIsoDate(new Date());
    const nowMsk = new Date(Date.now() + 3 * 60 * 60 * 1000);
    const currentMinutes = nowMsk.getUTCHours() * 60 + nowMsk.getUTCMinutes();

    let freeCount = 0;
    SLOTS.forEach((time) => {
      const [hh, mm] = time.split(':').map(Number);
      const isPast = selectedDate === todayIso && (hh * 60 + mm) <= currentMinutes + 20;
      const isBusy = busySlots.has(time);
      const disabled = isPast || isBusy;
      if (!disabled) freeCount++;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `slot-btn${selectedSlot === time && !disabled ? ' is-active' : ''}`;
      btn.textContent = time;
      btn.disabled = disabled;
      btn.setAttribute('aria-pressed', String(selectedSlot === time && !disabled));
      if (!disabled) {
        btn.addEventListener('click', () => {
          selectedSlot = time;
          renderSlots();
          updateAllSummaries();
        });
      }
      slotsGrid.appendChild(btn);
    });

    if (selectedSlot && busySlots.has(selectedSlot)) {
      selectedSlot = null;
      updateAllSummaries();
    }
    slotsStatus.textContent = freeCount > 0 ? `Свободно окон: ${freeCount}` : 'На эту дату всё занято';
  }

  async function loadSlots() {
    busySlots = new Set();
    if (!IS_LIVE) {
      readLocalBookings().forEach((b) => {
        if (b.box_id === selectedBoxId && b.booking_date === selectedDate && b.status !== 'cancelled') {
          busySlots.add(b.slot_time);
        }
      });
      renderSlots();
      return;
    }

    slotsStatus.textContent = 'Обновляем свободные окна...';
    try {
      const resp = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_carwash_busy_slots`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_KEY,
        },
        body: JSON.stringify({ p_box_id: selectedBoxId, p_date: selectedDate }),
      });
      if (resp.ok) {
        const rows = await resp.json();
        if (Array.isArray(rows)) {
          rows.forEach((r) => {
            if (r && r.slot_time) busySlots.add(String(r.slot_time));
          });
        }
      }
    } catch {
      slotsStatus.textContent = 'Не удалось обновить расписание';
    }
    renderSlots();
  }

  function updateAllSummaries() {
    const body = getBody();
    const service = getService();
    const box = getBox();
    const totals = calcTotals();

    calcSumBody.textContent = body.name;
    calcSumService.textContent = service.name;
    calcSumExtras.textContent = totals.extrasText || 'Без доп. опций';
    calcSumDur.textContent = `${totals.durationMin} мин`;
    animateCalcPrice(totals.priceRub);

    sumBox.textContent = box.shortName;
    sumBody.textContent = body.name;
    sumService.textContent = service.name;
    sumExtras.textContent = totals.extrasText || 'Без доп. опций';
    sumDatetime.textContent = selectedSlot ? `${formatShortDate(selectedDate)}, ${selectedSlot}` : 'Выберите время';
    sumPrice.textContent = formatRub(totals.priceRub);
  }

  function renderMyBookings() {
    const list = readLocalBookings();
    if (!list.length) {
      myBookingsWrap.hidden = true;
      myBookingsList.innerHTML = '';
      return;
    }
    myBookingsWrap.hidden = false;
    myBookingsList.innerHTML = '';
    list.slice(0, 6).forEach((b) => {
      const li = document.createElement('li');
      li.className = 'my-booking-item';
      const left = document.createElement('span');
      left.textContent = `${b.box_name || b.box_id} · ${b.service_name} (${formatShortDate(b.booking_date)}, ${b.slot_time})`;
      const right = document.createElement('strong');
      right.textContent = formatRub(b.price_rub || 0);
      li.append(left, right);
      myBookingsList.appendChild(li);
    });
  }

  // Form submit
  bookingForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    errName.hidden = true;
    errPhone.hidden = true;
    formError.hidden = true;

    const name = clientNameInput.value.trim();
    const phone = clientPhoneInput.value.trim();
    const carInfo = carInfoInput.value.trim();

    let hasErr = false;
    if (!selectedSlot) {
      formError.textContent = 'Выберите свободное время в календаре слева.';
      formError.hidden = false;
      hasErr = true;
    }
    if (name.length < 2) {
      errName.textContent = 'Введите имя (минимум 2 буквы).';
      errName.hidden = false;
      hasErr = true;
    }
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 7) {
      errPhone.textContent = 'Укажите корректный номер телефона.';
      errPhone.hidden = false;
      hasErr = true;
    }
    if (hasErr) return;

    const box = getBox();
    const body = getBody();
    const service = getService();
    const totals = calcTotals();

    submitBtn.disabled = true;
    submitBtn.textContent = 'БРОНИРУЕМ БОКС...';

    const payload = {
      box_id: selectedBoxId,
      body_id: selectedBodyId,
      service_id: selectedServiceId,
      extras: Array.from(selectedExtras),
      booking_date: selectedDate,
      slot_time: selectedSlot,
      client_name: name,
      client_phone: phone,
      car_info: carInfo,
    };

    if (!IS_LIVE) {
      const localRecord = {
        ...payload,
        box_name: box.shortName,
        body_name: body.name,
        service_name: service.name,
        extras_text: totals.extrasText,
        price_rub: totals.priceRub,
        duration_min: totals.durationMin,
        status: 'new',
      };
      saveLocalBooking(localRecord);
      renderMyBookings();
      showSuccess(localRecord, 'Заявка сохранена локально в этом браузере (режим предпросмотра).');
      loadSlots();
      submitBtn.disabled = false;
      submitBtn.textContent = 'ЗАПИСАТЬСЯ В БОКС';
      return;
    }

    try {
      const resp = await fetch(`${SUPABASE_URL}/functions/v1/create-carwash-booking`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_KEY,
        },
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.status === 409) {
        formError.textContent = data.error || 'Этот час уже занят. Выберите другой слот.';
        formError.hidden = false;
        selectedSlot = null;
        await loadSlots();
        return;
      }
      if (!resp.ok || !data.ok) {
        formError.textContent = data.error || 'Не удалось создать бронь. Попробуйте ещё раз.';
        formError.hidden = false;
        return;
      }
      const created = data.booking || {
        ...payload,
        box_name: box.shortName,
        service_name: service.name,
        price_rub: totals.priceRub,
      };
      saveLocalBooking(created);
      renderMyBookings();
      showSuccess(
        created,
        data.telegramSent
          ? 'Слот закрыт в расписании, администратор уже получил заявку в Telegram.'
          : 'Слот закрыт в расписании. Если нужно уточнить детали, напишите нам в Telegram.'
      );
      await loadSlots();
    } catch {
      formError.textContent = 'Ошибка соединения. Проверьте интернет и попробуйте снова.';
      formError.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'ЗАПИСАТЬСЯ В БОКС';
    }
  });

  function showSuccess(record, note) {
    bookingForm.hidden = true;
    bookingSuccess.hidden = false;
    successMeta.textContent = `${record.box_name || getBox(record.box_id).shortName} · ${record.service_name} · ${formatShortDate(record.booking_date)} в ${record.slot_time} · ${formatRub(record.price_rub)}`;
    successNote.textContent = note;
    successTgLink.href = TELEGRAM_URL;
  }

  newBookingBtn.addEventListener('click', () => {
    bookingSuccess.hidden = true;
    bookingForm.hidden = false;
    selectedSlot = null;
    renderSlots();
    updateAllSummaries();
  });

  clearLocalBtn.addEventListener('click', () => {
    try {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    } catch {
      // ignore
    }
    renderMyBookings();
    loadSlots();
  });

  calcToBookingBtn.addEventListener('click', () => {
    renderBookingSelectors();
    updateAllSummaries();
    scrollToElementFn(document.getElementById('booking'));
  });

  document.querySelectorAll('[data-select-box]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const boxId = btn.getAttribute('data-select-box');
      if (boxId) {
        selectedBoxId = boxId;
        selectedSlot = null;
        renderBookingSelectors();
        updateAllSummaries();
        loadSlots();
      }
      scrollToElementFn(document.getElementById('booking'));
    });
  });

  // Before / After Slider
  const compareWidget = document.getElementById('compare-widget');
  const compareRange = document.getElementById('compare-range');
  if (compareWidget && compareRange) {
    const syncCompare = () => {
      compareWidget.style.setProperty('--pos', `${compareRange.value}%`);
    };
    compareRange.addEventListener('input', syncCompare);
    compareRange.addEventListener('change', syncCompare);
    syncCompare();
  }

  // Mobile Menu
  function closeMenu() {
    mobileMenu.hidden = true;
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Открыть меню навигации');
  }

  navToggle.addEventListener('click', () => {
    const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
    if (isOpen) {
      closeMenu();
    } else {
      mobileMenu.hidden = false;
      navToggle.setAttribute('aria-expanded', 'true');
      navToggle.setAttribute('aria-label', 'Закрыть меню навигации');
    }
  });

  mobileMenu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', closeMenu);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      navToggle.focus();
    }
  });

  // Header status, contacts, copy address
  function updateScrollProgress() {
    if (siteHeader) {
      siteHeader.classList.toggle('is-scrolled', window.scrollY > 40);
    }
    if (!scrollProgress) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
    scrollProgress.style.width = `${pct.toFixed(1)}%`;
  }
  window.addEventListener('scroll', updateScrollProgress, { passive: true });
  window.addEventListener('resize', updateScrollProgress, { passive: true });

  function updateShopStatus() {
    const msk = new Date(Date.now() + 3 * 60 * 60 * 1000);
    const hour = msk.getUTCHours();
    const isOpen = hour >= 8 && hour < 22;

    const headerStatus = document.getElementById('header-status');
    const headerStatusText = document.getElementById('header-status-text');
    const heroLiveLine = document.getElementById('hero-live-line');
    const heroLiveText = document.getElementById('hero-live-text');

    if (headerStatus && headerStatusText) {
      headerStatus.classList.toggle('is-closed', !isOpen);
      headerStatusText.textContent = isOpen ? 'Открыто · до 22:00' : 'Закрыто · с 08:00';
    }
    if (heroLiveLine && heroLiveText) {
      heroLiveLine.classList.toggle('is-closed', !isOpen);
      heroLiveText.textContent = isOpen
        ? 'Сейчас открыто · работаем до 22:00'
        : 'Сейчас закрыто · откроемся в 08:00';
    }
  }
  updateShopStatus();

  if (CONFIG.phoneDisplay && CONFIG.phoneHref) {
    ['header-phone', 'contact-phone-link', 'mob-phone-link'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.href = CONFIG.phoneHref;
      if (id !== 'mob-phone-link') el.textContent = CONFIG.phoneDisplay;
    });
  }
  const contactTgLink = document.getElementById('contact-tg-link');
  if (contactTgLink) {
    contactTgLink.href = TELEGRAM_URL;
    if (CONFIG.telegramLabel) contactTgLink.textContent = CONFIG.telegramLabel;
  }
  const mapLink = document.getElementById('map-link');
  if (mapLink && CONFIG.mapUrl) {
    mapLink.href = CONFIG.mapUrl;
  }

  if (copyAddressBtn) {
    copyAddressBtn.addEventListener('click', async () => {
      const addr = String(CONFIG.address || 'Луганск, ул. Оборонная, 94Б');
      try {
        await navigator.clipboard.writeText(addr);
        copyAddressBtn.textContent = 'АДРЕС СКОПИРОВАН';
      } catch {
        copyAddressBtn.textContent = addr;
      }
      window.setTimeout(() => {
        copyAddressBtn.textContent = 'СКОПИРОВАТЬ АДРЕС';
      }, 2200);
    });
  }

  // Motion layer
  function initMotion() {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    const isDesktopParallax = window.matchMedia('(min-width: 768px)').matches;

    if (prefersReduced) {
      updateScrollProgress();
      return;
    }

    const root = document.documentElement;
    root.classList.add('motion-ready');
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        root.classList.add('motion-loaded');
        window.setTimeout(() => root.classList.add('hero-settled'), 1200);
      });
    });

    let smoothEnabled = false;
    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let rafId = null;
    let lastTime = 0;

    function getMaxScroll() {
      return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    }

    function stepSmooth(now) {
      if (!lastTime) lastTime = now;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const lerp = 1 - Math.exp(-10 * dt);
      const diff = targetY - currentY;

      if (Math.abs(diff) < 0.4) {
        currentY = targetY;
        window.scrollTo(0, currentY);
        rafId = null;
        lastTime = 0;
        scheduleParallax();
        return;
      }

      currentY += diff * lerp;
      window.scrollTo(0, currentY);
      scheduleParallax();
      rafId = window.requestAnimationFrame(stepSmooth);
    }

    function startSmooth() {
      if (!rafId) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(stepSmooth);
      }
    }

    if (isFinePointer) {
      smoothEnabled = true;
      root.classList.add('has-smooth-scroll');

      window.addEventListener('wheel', (e) => {
        if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
        const t = e.target;
        if (t && t.closest && t.closest('select, textarea, input[type="range"], [data-native-scroll]')) return;
        e.preventDefault();
        const delta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
        if (!rafId) {
          currentY = window.scrollY;
          targetY = currentY;
        }
        targetY = Math.max(0, Math.min(getMaxScroll(), targetY + delta));
        startSmooth();
      }, { passive: false });

      window.addEventListener('scroll', () => {
        if (!rafId) {
          currentY = window.scrollY;
          targetY = window.scrollY;
        }
      }, { passive: true });
    }

    scrollToElementFn = (el) => {
      if (!el) return;
      if (!smoothEnabled) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      const headerOffset = siteHeader ? siteHeader.offsetHeight : 66;
      const rect = el.getBoundingClientRect();
      currentY = window.scrollY;
      targetY = Math.max(0, Math.min(getMaxScroll(), window.scrollY + rect.top - headerOffset));
      startSmooth();
    };

    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      const href = link.getAttribute('href');
      if (!href || href === '#') return;
      link.addEventListener('click', (e) => {
        if (href === '#top') {
          if (!smoothEnabled) return;
          e.preventDefault();
          currentY = window.scrollY;
          targetY = 0;
          startSmooth();
          return;
        }
        const target = document.querySelector(href);
        if (!target) return;
        e.preventDefault();
        scrollToElementFn(target);
      });
    });

    const heroSection = document.querySelector('.hero');
    const heroPhoto = document.querySelector('.hero-photo');
    const galleryImgs = Array.from(document.querySelectorAll('#gallery .photo-frame img'));
    let parallaxRaf = null;

    function updateParallax() {
      parallaxRaf = null;
      if (!isDesktopParallax) return;
      const vh = window.innerHeight;

      if (heroSection && heroPhoto) {
        const rect = heroSection.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < vh) {
          const progress = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height)));
          heroPhoto.style.setProperty('--hero-parallax', `${(progress * 38).toFixed(1)}px`);
        }
      }

      galleryImgs.forEach((img) => {
        const frame = img.parentElement;
        if (!frame) return;
        const rect = frame.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < vh) {
          const ratio = ((rect.top + rect.height / 2) - vh / 2) / vh;
          const offset = Math.max(-14, Math.min(14, ratio * -22));
          img.style.transform = `scale(1.06) translate3d(0, ${offset.toFixed(1)}px, 0)`;
        }
      });
    }

    function scheduleParallax() {
      if (!isDesktopParallax || parallaxRaf) return;
      parallaxRaf = window.requestAnimationFrame(updateParallax);
    }

    window.addEventListener('scroll', scheduleParallax, { passive: true });
    window.addEventListener('resize', scheduleParallax, { passive: true });
    updateScrollProgress();
    scheduleParallax();

    function markReveal(selector, staggerMs = 0, capMs = 300) {
      document.querySelectorAll(selector).forEach((el, idx) => {
        if (!el.hasAttribute('data-reveal')) el.setAttribute('data-reveal', '');
        if (staggerMs > 0) {
          el.style.setProperty('--reveal-delay', `${Math.min(capMs, idx * staggerMs)}ms`);
        }
      });
    }

    markReveal('.section-head');
    markReveal('.body-switcher');
    markReveal('.calc-panel');
    markReveal('.price-table-wrap', 60, 120);
    markReveal('.result-compare-col');
    markReveal('.result-info-col', 80, 160);
    markReveal('.booking-layout');
    markReveal('.bento-main');
    markReveal('.bento-item', 80, 200);
    markReveal('.faq-item', 60, 240);
    markReveal('.contacts-grid > *', 80, 160);

    const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });

      revealEls.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.96) {
          el.classList.add('is-visible');
        } else {
          obs.observe(el);
        }
      });
    } else {
      revealEls.forEach((el) => el.classList.add('is-visible'));
    }

    // Smooth FAQ accordion
    document.querySelectorAll('details.faq-item').forEach((details) => {
      const summary = details.querySelector('summary');
      const content = details.querySelector('p');
      if (!summary || !content || typeof details.animate !== 'function') return;

      let anim = null;
      let isClosing = false;
      let isExpanding = false;

      summary.addEventListener('click', (e) => {
        e.preventDefault();
        details.style.overflow = 'hidden';

        if (isClosing || !details.open) {
          isClosing = false;
          isExpanding = true;
          const startH = `${details.offsetHeight}px`;
          details.open = true;
          const endH = `${summary.offsetHeight + content.offsetHeight}px`;
          if (anim) anim.cancel();
          anim = details.animate(
            { height: [startH, endH] },
            { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
          anim.onfinish = () => {
            details.style.height = '';
            details.style.overflow = '';
            isExpanding = false;
            anim = null;
          };
          anim.oncancel = () => { isExpanding = false; };
        } else if (isExpanding || details.open) {
          isExpanding = false;
          isClosing = true;
          const startH = `${details.offsetHeight}px`;
          const endH = `${summary.offsetHeight}px`;
          if (anim) anim.cancel();
          anim = details.animate(
            { height: [startH, endH] },
            { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
          anim.onfinish = () => {
            details.open = false;
            details.style.height = '';
            details.style.overflow = '';
            isClosing = false;
            anim = null;
          };
          anim.oncancel = () => { isClosing = false; };
        }
      });
    });
  }

  // Init
  if (IS_LIVE) {
    modeBadge.textContent = 'Свободные окна актуальны';
    modeBadge.classList.add('is-live');
  } else {
    modeBadge.textContent = 'Локальный режим предпросмотра';
  }

  renderBodySwitcher();
  renderCatTabs();
  renderExtras();
  renderPriceRows();
  renderBookingSelectors();
  renderDates();
  updateAllSummaries();
  renderMyBookings();
  loadSlots();
  initMotion();
})();
