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
    { id: 'box1', label: 'Бокс 01', name: 'Бокс 01 · Кузов и экспресс' },
    { id: 'box2', label: 'Бокс 02', name: 'Бокс 02 · Комплекс кузов + салон' },
    { id: 'box3', label: 'Бокс 03', name: 'Бокс 03 · Уход, воск и бусы до 2,6 м' },
  ];

  const BODIES = [
    {
      id: 'sedan',
      shortName: 'Седан',
      name: 'Седан / Хэтчбек',
      mult: 1.0,
      svg: '<svg viewBox="0 0 40 20" width="34" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 13l3-6h18l5 4 5 2v2H4v-2z"/><circle cx="11" cy="15" r="2.2"/><circle cx="29" cy="15" r="2.2"/></svg>',
    },
    {
      id: 'crossover',
      shortName: 'Кроссовер',
      name: 'Кроссовер / Универсал',
      mult: 1.2,
      svg: '<svg viewBox="0 0 40 20" width="34" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 13l2.5-7h19l5.5 4.5 5 2.5v2H3v-2z"/><circle cx="10.5" cy="15" r="2.5"/><circle cx="29.5" cy="15" r="2.5"/></svg>',
    },
    {
      id: 'suv',
      shortName: 'Внедорожник',
      name: 'Внедорожник / Пикап',
      mult: 1.4,
      svg: '<svg viewBox="0 0 40 20" width="34" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 12V5h21l4 4h8v5H3v-2z"/><circle cx="10.5" cy="15" r="2.8"/><circle cx="29.5" cy="15" r="2.8"/></svg>',
    },
    {
      id: 'minivan',
      shortName: 'Минивэн',
      name: 'Минивэн / Бус до 2,6 м',
      mult: 1.55,
      svg: '<svg viewBox="0 0 40 20" width="34" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 14V4h26l6 6v4H3z"/><circle cx="10.5" cy="15" r="2.5"/><circle cx="29.5" cy="15" r="2.5"/></svg>',
    },
  ];

  const FILTERS = [
    { id: 'all', label: 'Все 6' },
    { id: 'body', label: 'Кузов' },
    { id: 'complex', label: 'Комплексы' },
    { id: 'care', label: 'Уход и защита' },
  ];

  const SERVICES = [
    {
      id: 'express',
      cat: 'body',
      name: 'Экспресс-сбив и пена',
      basePrice: 700,
      baseMin: 25,
      desc: 'Бесконтактный сбив грязи, активная пена pH 7, арки и смыв.',
      tags: ['25 мин', 'Коврики', 'Продувка замков'],
    },
    {
      id: 'twophase',
      cat: 'body',
      name: 'Двухфазная мойка с осмосом',
      basePrice: 1000,
      baseMin: 40,
      desc: 'Две фазы против соли и реагентов, ручная варежка и смыв без разводов.',
      tags: ['40 мин', 'Ручная варежка', 'Осмос'],
    },
    {
      id: 'complex',
      cat: 'complex',
      name: 'Комплекс Кузов + Салон',
      basePrice: 1500,
      baseMin: 55,
      desc: 'Чистый кузов с осмосом плюс аккуратная уборка всего салона и порогов.',
      tags: ['55 мин', 'Пылесос', 'Стёкла изнутри'],
    },
    {
      id: 'full',
      cat: 'complex',
      name: 'Полный комплекс + багажник и воск',
      basePrice: 2000,
      baseMin: 75,
      desc: 'Полная мойка с багажником, проёмами и защитным жидким воском.',
      tags: ['75 мин', 'Багажник', 'Воск'],
    },
    {
      id: 'interior',
      cat: 'care',
      name: 'Деликатная уборка салона и пластика',
      basePrice: 900,
      baseMin: 35,
      desc: 'Пылесос, протирка панелей матовым составом и чистые стёкла изнутри.',
      tags: ['35 мин', 'Матовый пластик', 'Без блеска'],
    },
    {
      id: 'quartz',
      cat: 'care',
      name: 'Кварцевое покрытие и антидождь',
      basePrice: 1800,
      baseMin: 60,
      desc: 'Гидрофобная защита лака на 3 месяца и обработка передних стёкол.',
      tags: ['60 мин', 'Кварц', 'Антидождь'],
    },
  ];

  const EXTRAS = [
    { id: 'tires', label: 'Чернение шин', priceRub: 150, extraMin: 5 },
    { id: 'seals', label: 'Силикон уплотнителей', priceRub: 200, extraMin: 5 },
    { id: 'rain', label: 'Антидождь', priceRub: 450, extraMin: 15 },
    { id: 'wax', label: 'Твёрдый воск', priceRub: 600, extraMin: 15 },
  ];

  const SLOTS = [
    '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00',
    '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00',
  ];

  const DOW_RU = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const MONTHS_RU = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

  // State
  let selectedBodyId = 'sedan';
  let selectedFilter = window.innerWidth < 780 ? 'complex' : 'all';
  let selectedServiceId = 'complex';
  let selectedExtras = new Set();
  let selectedBoxId = 'box1';
  let selectedDate = formatIsoDate(new Date());
  let selectedSlot = null;
  let busySlots = new Set();
  let heroBusySlots = new Set();
  let heroTargetDate = formatIsoDate(new Date());
  let displayedPrice = 1500;
  let priceAnim = null;
  let lastTriggerEl = null;

  // DOM refs
  const siteHeader = document.getElementById('site-header');
  const scrollProgress = document.getElementById('scroll-progress');
  const navToggle = document.getElementById('nav-toggle');
  const mobileMenu = document.getElementById('mobile-menu');

  const heroSlotsDate = document.getElementById('hero-slots-date');
  const heroSlotsGrid = document.getElementById('hero-slots-grid');

  const bodyGrid = document.getElementById('body-grid');
  const filterBar = document.getElementById('filter-bar');
  const packagesGrid = document.getElementById('packages-grid');
  const extrasChips = document.getElementById('extras-chips');
  const checkoutSummary = document.getElementById('checkout-summary');
  const checkoutPrice = document.getElementById('checkout-price');
  const checkoutDur = document.getElementById('checkout-dur');
  const checkoutCta = document.getElementById('checkout-cta');

  const drawer = document.getElementById('booking-drawer');
  const drawerBackdrop = document.getElementById('drawer-backdrop');
  const drawerClose = document.getElementById('drawer-close');
  const drwEditCalc = document.getElementById('drw-edit-calc');
  const drwOrderTitle = document.getElementById('drw-order-title');
  const drwOrderMeta = document.getElementById('drw-order-meta');
  const drwOrderExtras = document.getElementById('drw-order-extras');
  const drwOrderPrice = document.getElementById('drw-order-price');
  const drwModeBadge = document.getElementById('drw-mode-badge');
  const drwBoxSeg = document.getElementById('drw-box-seg');
  const drwDateStrip = document.getElementById('drw-date-strip');
  const drwSlotsGrid = document.getElementById('drw-slots-grid');
  const drwSlotsStatus = document.getElementById('drw-slots-status');
  const drawerFormWrap = document.getElementById('drawer-form-wrap');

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

  let scrollToElementFn = (el) => {
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  function roundTo50(n) {
    return Math.round(n / 50) * 50;
  }

  function formatRub(val) {
    return `${Math.round(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₽`;
  }

  function formatIsoDate(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function formatShortDate(iso) {
    const [, m, d] = iso.split('-').map(Number);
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
    const names = [];
    EXTRAS.forEach((ex) => {
      if (selectedExtras.has(ex.id)) {
        extrasPrice += ex.priceRub;
        extrasMin += ex.extraMin;
        names.push(ex.label);
      }
    });
    return {
      priceRub: calcServicePrice(service, body) + extrasPrice,
      durationMin: service.baseMin + extrasMin,
      extrasText: names.join(', '),
    };
  }

  function animateCheckoutPrice(target) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      displayedPrice = target;
      checkoutPrice.textContent = formatRub(target);
      return;
    }
    if (priceAnim) window.cancelAnimationFrame(priceAnim);
    const from = displayedPrice;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / 220);
      const eased = 1 - Math.pow(1 - p, 3);
      checkoutPrice.textContent = formatRub(from + (target - from) * eased);
      if (p < 1) {
        priceAnim = window.requestAnimationFrame(tick);
      } else {
        displayedPrice = target;
        priceAnim = null;
      }
    };
    priceAnim = window.requestAnimationFrame(tick);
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
      // ignore
    }
  }

  // Hero upcoming free slots
  function getNowMskMinutes() {
    const msk = new Date(Date.now() + 3 * 60 * 60 * 1000);
    return msk.getUTCHours() * 60 + msk.getUTCMinutes();
  }

  async function fetchBusySlots(boxId, isoDate) {
    const set = new Set();
    if (!IS_LIVE) {
      readLocalBookings().forEach((b) => {
        if (b.box_id === boxId && b.booking_date === isoDate && b.status !== 'cancelled') {
          set.add(b.slot_time);
        }
      });
      return set;
    }
    try {
      const resp = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_carwash_busy_slots`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
        body: JSON.stringify({ p_box_id: boxId, p_date: isoDate }),
      });
      if (resp.ok) {
        const rows = await resp.json();
        if (Array.isArray(rows)) {
          rows.forEach((r) => {
            if (r && r.slot_time) set.add(String(r.slot_time));
          });
        }
      }
    } catch {
      // fallback empty
    }
    return set;
  }

  async function loadHeroSlots() {
    const nowMin = getNowMskMinutes();
    const today = new Date();
    const todayIso = formatIsoDate(today);
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const tomorrowIso = formatIsoDate(tomorrow);

    heroTargetDate = todayIso;
    heroBusySlots = await fetchBusySlots('box1', todayIso);

    let free = SLOTS.filter((time) => {
      const [hh, mm] = time.split(':').map(Number);
      return (hh * 60 + mm) > nowMin + 20 && !heroBusySlots.has(time);
    });

    if (free.length === 0) {
      heroTargetDate = tomorrowIso;
      heroBusySlots = await fetchBusySlots('box1', tomorrowIso);
      free = SLOTS.filter((time) => !heroBusySlots.has(time));
      heroSlotsDate.textContent = 'Завтра';
    } else {
      heroSlotsDate.textContent = 'Сегодня';
    }

    heroSlotsGrid.innerHTML = '';
    free.slice(0, 4).forEach((time) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hs-slot-btn';
      btn.textContent = time;
      btn.addEventListener('click', () => {
        selectedBoxId = 'box1';
        selectedDate = heroTargetDate;
        selectedSlot = time;
        openDrawer(btn);
      });
      heroSlotsGrid.appendChild(btn);
    });
  }

  // Builder renders
  function renderBodyGrid() {
    bodyGrid.innerHTML = '';
    BODIES.forEach((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `body-tile${b.id === selectedBodyId ? ' is-active' : ''}`;
      btn.setAttribute('aria-pressed', String(b.id === selectedBodyId));
      btn.innerHTML = `
        <span class="body-tile-top">
          ${b.svg}
          <span class="body-from">от ${formatRub(roundTo50(700 * b.mult))}</span>
        </span>
        <span class="body-tile-name">${b.name}</span>
      `;
      btn.addEventListener('click', () => {
        selectedBodyId = b.id;
        renderBodyGrid();
        renderPackages();
        updateTotalsUI();
      });
      bodyGrid.appendChild(btn);
    });
  }

  function renderFilterBar() {
    filterBar.innerHTML = '';
    FILTERS.forEach((f, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-btn';
      btn.setAttribute('role', 'tab');
      const active = f.id === selectedFilter;
      btn.setAttribute('aria-selected', String(active));
      btn.tabIndex = active ? 0 : -1;
      btn.textContent = f.label;
      btn.addEventListener('click', () => {
        selectedFilter = f.id;
        renderFilterBar();
        renderPackages();
      });
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const dir = e.key === 'ArrowRight' ? 1 : -1;
          selectedFilter = FILTERS[(idx + dir + FILTERS.length) % FILTERS.length].id;
          renderFilterBar();
          renderPackages();
          const activeBtn = filterBar.querySelector('[aria-selected="true"]');
          if (activeBtn) activeBtn.focus();
        }
      });
      filterBar.appendChild(btn);
    });
  }

  function renderPackages() {
    packagesGrid.innerHTML = '';
    const body = getBody();
    const list = selectedFilter === 'all' ? SERVICES : SERVICES.filter((s) => s.cat === selectedFilter);
    list.forEach((s) => {
      const isSelected = s.id === selectedServiceId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pkg-item${isSelected ? ' is-selected' : ''}`;
      btn.setAttribute('aria-pressed', String(isSelected));
      const tagsHtml = s.tags.map((t) => `<span class="pkg-tag">${t}</span>`).join('');
      btn.innerHTML = `
        <div>
          <div class="pkg-top">
            <h3 class="pkg-name">${s.name}</h3>
            <span class="pkg-price">${formatRub(calcServicePrice(s, body))}</span>
          </div>
          <p class="pkg-desc">${s.desc}</p>
        </div>
        <div class="pkg-foot">
          <div class="pkg-tags">${tagsHtml}</div>
          <span class="pkg-state">${isSelected ? 'Выбрано' : 'Выбрать'}</span>
        </div>
      `;
      btn.addEventListener('click', () => {
        selectedServiceId = s.id;
        renderPackages();
        updateTotalsUI();
      });
      packagesGrid.appendChild(btn);
    });
  }

  function renderExtrasChips() {
    extrasChips.innerHTML = '';
    EXTRAS.forEach((ex) => {
      const active = selectedExtras.has(ex.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `extra-chip${active ? ' is-active' : ''}`;
      btn.setAttribute('aria-pressed', String(active));
      btn.textContent = `+ ${ex.label} ${ex.priceRub} ₽`;
      btn.addEventListener('click', () => {
        if (selectedExtras.has(ex.id)) {
          selectedExtras.delete(ex.id);
        } else {
          selectedExtras.add(ex.id);
        }
        renderExtrasChips();
        updateTotalsUI();
      });
      extrasChips.appendChild(btn);
    });
  }

  function updateTotalsUI() {
    const body = getBody();
    const service = getService();
    const totals = calcTotals();

    checkoutSummary.textContent = `${body.shortName} · ${service.name}`;
    checkoutDur.textContent = `${totals.durationMin} мин`;
    animateCheckoutPrice(totals.priceRub);
    checkoutCta.textContent = `Записаться · ${formatRub(totals.priceRub)}`;

    drwOrderTitle.textContent = service.name;
    drwOrderMeta.textContent = `${body.name} · ${totals.durationMin} мин`;
    drwOrderPrice.textContent = formatRub(totals.priceRub);
    if (totals.extrasText) {
      drwOrderExtras.textContent = `Опции: ${totals.extrasText}`;
      drwOrderExtras.hidden = false;
    } else {
      drwOrderExtras.hidden = true;
    }
    submitBtn.textContent = `Подтвердить запись · ${formatRub(totals.priceRub)}`;
  }

  // Drawer open / close & booking selectors
  function openDrawer(triggerEl) {
    lastTriggerEl = triggerEl || document.activeElement;
    bookingSuccess.hidden = true;
    drawerFormWrap.hidden = false;
    formError.hidden = true;
    errName.hidden = true;
    errPhone.hidden = true;

    updateTotalsUI();
    renderDrawerBoxes();
    renderDrawerDates();
    loadDrawerSlots();

    drawer.hidden = false;
    drawerBackdrop.hidden = false;
    document.body.classList.add('drawer-open');
    window.requestAnimationFrame(() => {
      drawer.classList.add('is-open');
      drawerBackdrop.classList.add('is-open');
      drawerClose.focus();
    });
  }

  function closeDrawer() {
    drawer.classList.remove('is-open');
    drawerBackdrop.classList.remove('is-open');
    document.body.classList.remove('drawer-open');
    window.setTimeout(() => {
      drawer.hidden = true;
      drawerBackdrop.hidden = true;
      if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
        lastTriggerEl.focus();
      }
    }, 280);
  }

  document.querySelectorAll('[data-open-drawer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const box = btn.getAttribute('data-box');
      if (box) {
        selectedBoxId = box;
        selectedSlot = null;
      }
      openDrawer(btn);
    });
  });

  checkoutCta.addEventListener('click', () => openDrawer(checkoutCta));
  drawerClose.addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);
  drwEditCalc.addEventListener('click', () => {
    closeDrawer();
    window.setTimeout(() => scrollToElementFn(document.getElementById('builder')), 300);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!drawer.hidden) {
        closeDrawer();
      } else if (navToggle.getAttribute('aria-expanded') === 'true') {
        closeMenu();
        navToggle.focus();
      }
    }
  });

  function renderDrawerBoxes() {
    drwBoxSeg.innerHTML = '';
    BOXES.forEach((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `seg-btn${b.id === selectedBoxId ? ' is-active' : ''}`;
      btn.setAttribute('aria-pressed', String(b.id === selectedBoxId));
      btn.textContent = b.label;
      btn.addEventListener('click', () => {
        if (selectedBoxId === b.id) return;
        selectedBoxId = b.id;
        selectedSlot = null;
        renderDrawerBoxes();
        loadDrawerSlots();
      });
      drwBoxSeg.appendChild(btn);
    });
  }

  function renderDrawerDates() {
    drwDateStrip.innerHTML = '';
    const today = new Date();
    for (let i = 0; i < 14; i++) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      const iso = formatIsoDate(d);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `date-btn${iso === selectedDate ? ' is-active' : ''}`;
      btn.setAttribute('aria-pressed', String(iso === selectedDate));
      const dow = i === 0 ? 'сег' : i === 1 ? 'зав' : DOW_RU[d.getDay()];
      btn.innerHTML = `<span class="date-dow">${dow}</span><span class="date-num">${d.getDate()} ${MONTHS_RU[d.getMonth()]}</span>`;
      btn.addEventListener('click', () => {
        selectedDate = iso;
        selectedSlot = null;
        renderDrawerDates();
        loadDrawerSlots();
      });
      drwDateStrip.appendChild(btn);
    }
  }

  function renderDrawerSlots() {
    drwSlotsGrid.innerHTML = '';
    const todayIso = formatIsoDate(new Date());
    const nowMin = getNowMskMinutes();
    let freeCount = 0;

    SLOTS.forEach((time) => {
      const [hh, mm] = time.split(':').map(Number);
      const isPast = selectedDate === todayIso && (hh * 60 + mm) <= nowMin + 20;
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
          renderDrawerSlots();
        });
      }
      drwSlotsGrid.appendChild(btn);
    });

    if (selectedSlot && busySlots.has(selectedSlot)) selectedSlot = null;
    drwSlotsStatus.textContent = freeCount > 0 ? `Свободно: ${freeCount}` : 'Нет окон';
  }

  async function loadDrawerSlots() {
    drwSlotsStatus.textContent = IS_LIVE ? 'Обновляем...' : '';
    busySlots = await fetchBusySlots(selectedBoxId, selectedDate);
    renderDrawerSlots();
  }

  // Submit booking
  bookingForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    errName.hidden = true;
    errPhone.hidden = true;
    formError.hidden = true;

    const name = clientNameInput.value.trim();
    const phone = clientPhoneInput.value.trim();
    const carInfo = carInfoInput.value.trim();

    let bad = false;
    if (!selectedSlot) {
      formError.textContent = 'Выберите свободное время выше.';
      formError.hidden = false;
      bad = true;
    }
    if (name.length < 2) {
      errName.textContent = 'Введите имя (минимум 2 буквы).';
      errName.hidden = false;
      bad = true;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      errPhone.textContent = 'Укажите корректный номер телефона.';
      errPhone.hidden = false;
      bad = true;
    }
    if (bad) return;

    const box = getBox();
    const body = getBody();
    const service = getService();
    const totals = calcTotals();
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

    submitBtn.disabled = true;
    submitBtn.textContent = 'Бронируем бокс...';

    if (!IS_LIVE) {
      const localRecord = {
        ...payload,
        box_name: box.label,
        body_name: body.name,
        service_name: service.name,
        price_rub: totals.priceRub,
        duration_min: totals.durationMin,
        status: 'new',
      };
      saveLocalBooking(localRecord);
      renderMyBookings();
      showSuccess(localRecord, 'Сохранено локально в браузере (режим предпросмотра).');
      loadDrawerSlots();
      loadHeroSlots();
      submitBtn.disabled = false;
      updateTotalsUI();
      return;
    }

    try {
      const resp = await fetch(`${SUPABASE_URL}/functions/v1/create-carwash-booking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.status === 409) {
        formError.textContent = data.error || 'Этот час уже занят. Выберите другое время.';
        formError.hidden = false;
        selectedSlot = null;
        await loadDrawerSlots();
        await loadHeroSlots();
        return;
      }
      if (!resp.ok || !data.ok) {
        formError.textContent = data.error || 'Не удалось создать бронь. Попробуйте снова.';
        formError.hidden = false;
        return;
      }
      const created = data.booking || {
        ...payload,
        box_name: box.label,
        service_name: service.name,
        price_rub: totals.priceRub,
      };
      saveLocalBooking(created);
      renderMyBookings();
      showSuccess(
        created,
        data.telegramSent
          ? 'Слот закрыт в расписании, администратор уже получил заявку в Telegram.'
          : 'Слот закрыт в расписании. По вопросам пишите в Telegram.'
      );
      await loadDrawerSlots();
      await loadHeroSlots();
    } catch {
      formError.textContent = 'Ошибка соединения. Проверьте интернет и попробуйте снова.';
      formError.hidden = false;
    } finally {
      submitBtn.disabled = false;
      updateTotalsUI();
    }
  });

  function showSuccess(record, note) {
    drawerFormWrap.hidden = true;
    bookingSuccess.hidden = false;
    successMeta.textContent = `${record.box_name || getBox(record.box_id).label} · ${record.service_name} · ${formatShortDate(record.booking_date)} в ${record.slot_time} · ${formatRub(record.price_rub)}`;
    successNote.textContent = note;
    const botUsername = String(CONFIG.botUsername || '').trim();
    if (record.id && botUsername) {
      successTgLink.href = `https://t.me/${botUsername}?start=cw_${record.id}`;
      successTgLink.textContent = 'Получить напоминание в боте';
    } else {
      successTgLink.href = TELEGRAM_URL;
      successTgLink.textContent = 'Открыть Telegram';
    }
  }

  newBookingBtn.addEventListener('click', () => {
    bookingSuccess.hidden = true;
    drawerFormWrap.hidden = false;
    selectedSlot = null;
    loadDrawerSlots();
  });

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
      const left = document.createElement('span');
      left.textContent = `${b.box_name || b.box_id} · ${b.service_name} (${formatShortDate(b.booking_date)}, ${b.slot_time})`;
      const right = document.createElement('strong');
      right.textContent = formatRub(b.price_rub || 0);
      li.append(left, right);
      myBookingsList.appendChild(li);
    });
  }

  clearLocalBtn.addEventListener('click', () => {
    try {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    } catch {
      // ignore
    }
    renderMyBookings();
    loadHeroSlots();
  });

  // Before / After Slider + Mode Switch (Exterior / Interior Detailing)
  const COMPARE_MODES = {
    exterior: {
      afterSrc: 'assets/photos/after-clean.jpg',
      afterAlt: 'Чистый кузов кроссовера после двухфазной мойки и осмоса',
      beforeSrc: 'assets/photos/before-dirty.jpg',
      beforeAlt: 'Тот же кроссовер в дорожной грязи и солевом налёте до мойки',
      tagLeft: 'До мойки',
      tagRight: 'После осмоса',
      hint: 'Двигайте ползунок влево и вправо, чтобы увидеть разницу на арке, пороге и лаке.',
      heading: 'Как работает двухфазная мойка',
      lead: 'Убираем зимний реагент и дорожную плёнку без щёток и круговых царапин на лаке.',
      steps: [
        ['01', 'Бесконтактная пена', 'Размягчает песок, глину и соль на арках, порогах и кузове до первого прикосновения.'],
        ['02', 'Ручная варежка pH 7', 'Деликатный нейтральный шампунь снимает статическую плёнку и бережёт воск и резинки.'],
        ['03', 'Осмос и продувка', 'Деионизированная вода высыхает без белых пятен, замки и зеркала продуваем воздухом.'],
      ],
    },
    interior: {
      afterSrc: 'assets/photos/interior-after.jpg',
      afterAlt: 'Чистый салон автомобиля после химчистки и матовой пропитки пластика',
      beforeSrc: 'assets/photos/interior-before.jpg',
      beforeAlt: 'Тот же салон до химчистки с песком на ковриках, пылью и пятнами',
      tagLeft: 'До химчистки',
      tagRight: 'После химчистки',
      hint: 'Двигайте ползунок, чтобы сравнить коврики, сиденья и консоль до и после глубокой чистки.',
      heading: 'Как проходит химчистка салона',
      lead: 'Возвращаем чистоту без липкого блеска и резкого запаха химии: безопасно для кожи, ткани и детей.',
      steps: [
        ['01', 'Сухая уборка и продувка', 'Убираем мусор, пылесосим пол и стыки, выдуваем песок из салазок и воздуховодов.'],
        ['02', 'Экстрактор и деликатная химия', 'Глубоко вымываем пятна и разводы из ткани и ковриков составами с нейтральным pH.'],
        ['03', 'Сушка и матовый пластик', 'Просушиваем салон тёплым потоком и защищаем панели матовой пропиткой без жирного глянца.'],
      ],
    },
  };

  const compareWidget = document.getElementById('compare-widget');
  const compareRange = document.getElementById('compare-range');
  const compareImgAfter = document.getElementById('compare-img-after');
  const compareImgBefore = document.getElementById('compare-img-before');
  const compareTagLeft = document.getElementById('compare-tag-left');
  const compareTagRight = document.getElementById('compare-tag-right');
  const compareHint = document.getElementById('compare-hint');
  const resultHeading = document.getElementById('result-heading');
  const resultLead = document.getElementById('result-lead');
  const cycleSteps = document.getElementById('cycle-steps');
  const compareTabs = Array.from(document.querySelectorAll('.compare-tab'));

  if (compareWidget && compareRange) {
    const syncCompare = () => compareWidget.style.setProperty('--pos', `${compareRange.value}%`);
    compareRange.addEventListener('input', syncCompare);
    compareRange.addEventListener('change', syncCompare);
    syncCompare();

    const setCompareMode = (modeKey) => {
      const mode = COMPARE_MODES[modeKey];
      if (!mode) return;
      compareWidget.classList.toggle('is-interior', modeKey === 'interior');
      compareTabs.forEach((tab) => {
        const active = tab.getAttribute('data-compare-mode') === modeKey;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
      });
      if (compareImgAfter) {
        compareImgAfter.src = mode.afterSrc;
        compareImgAfter.alt = mode.afterAlt;
      }
      if (compareImgBefore) {
        compareImgBefore.src = mode.beforeSrc;
        compareImgBefore.alt = mode.beforeAlt;
      }
      if (compareTagLeft) compareTagLeft.textContent = mode.tagLeft;
      if (compareTagRight) compareTagRight.textContent = mode.tagRight;
      if (compareHint) compareHint.textContent = mode.hint;
      if (resultHeading) resultHeading.textContent = mode.heading;
      if (resultLead) resultLead.textContent = mode.lead;
      if (cycleSteps) {
        cycleSteps.innerHTML = mode.steps
          .map(([num, title, text]) => `<li><span class="cycle-num">${num}</span><h3>${title}</h3><p>${text}</p></li>`)
          .join('');
      }
      compareRange.value = '50';
      syncCompare();
    };

    compareTabs.forEach((tab, idx) => {
      tab.tabIndex = idx === 0 ? 0 : -1;
      tab.addEventListener('click', () => {
        setCompareMode(tab.getAttribute('data-compare-mode'));
      });
      tab.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const dir = e.key === 'ArrowRight' ? 1 : -1;
          const next = compareTabs[(idx + dir + compareTabs.length) % compareTabs.length];
          setCompareMode(next.getAttribute('data-compare-mode'));
          next.focus();
        }
      });
    });
  }

  // Mobile Menu
  function closeMenu() {
    mobileMenu.hidden = true;
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Открыть меню навигации');
  }

  navToggle.addEventListener('click', () => {
    const open = navToggle.getAttribute('aria-expanded') === 'true';
    if (open) {
      closeMenu();
    } else {
      mobileMenu.hidden = false;
      navToggle.setAttribute('aria-expanded', 'true');
      navToggle.setAttribute('aria-label', 'Закрыть меню навигации');
    }
  });
  mobileMenu.querySelectorAll('a, [data-open-drawer]').forEach((el) => el.addEventListener('click', closeMenu));

  // Header status, contacts, copy address
  function updateScrollProgress() {
    if (siteHeader) siteHeader.classList.toggle('is-scrolled', window.scrollY > 40);
    if (!scrollProgress) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
    scrollProgress.style.width = `${pct.toFixed(1)}%`;
  }
  window.addEventListener('scroll', updateScrollProgress, { passive: true });
  window.addEventListener('resize', updateScrollProgress, { passive: true });

  function updateShopStatus() {
    const hour = new Date(Date.now() + 3 * 60 * 60 * 1000).getUTCHours();
    const isOpen = hour >= 8 && hour < 22;
    const line = document.getElementById('hero-meta-line');
    const txt = document.getElementById('hero-meta-status');
    if (line && txt) {
      line.classList.toggle('is-closed', !isOpen);
      txt.textContent = isOpen ? 'Сейчас открыто до 22:00' : 'Сейчас закрыто · откроемся в 08:00';
    }
  }
  updateShopStatus();

  if (CONFIG.phoneDisplay && CONFIG.phoneHref) {
    ['header-phone', 'visit-phone', 'mob-phone'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.href = CONFIG.phoneHref;
      if (id !== 'mob-phone') el.textContent = CONFIG.phoneDisplay;
    });
  }
  const visitTg = document.getElementById('visit-tg');
  if (visitTg) visitTg.href = TELEGRAM_URL;
  const mapLink = document.getElementById('map-link');
  if (mapLink && CONFIG.mapUrl) mapLink.href = CONFIG.mapUrl;

  const copyAddressBtn = document.getElementById('copy-address-btn');
  if (copyAddressBtn) {
    copyAddressBtn.addEventListener('click', async () => {
      const addr = String(CONFIG.address || 'Луганск, ул. Оборонная, 94Б');
      try {
        await navigator.clipboard.writeText(addr);
        copyAddressBtn.textContent = 'Адрес скопирован';
      } catch {
        copyAddressBtn.textContent = addr;
      }
      window.setTimeout(() => {
        copyAddressBtn.textContent = 'Скопировать адрес';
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
        window.setTimeout(() => root.classList.add('hero-settled'), 1250);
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
        if (document.body.classList.contains('drawer-open')) return;
        if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
        const t = e.target;
        if (t && t.closest && t.closest('select, textarea, [data-native-scroll]')) return;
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
      const headerOffset = siteHeader ? siteHeader.offsetHeight : 70;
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
    const heroBg = document.querySelector('.hero-bg');
    const diptychImgs = Array.from(document.querySelectorAll('.diptych .photo-frame img'));
    let parallaxRaf = null;

    function updateParallax() {
      parallaxRaf = null;
      if (!isDesktopParallax) return;
      const vh = window.innerHeight;
      if (heroSection && heroBg) {
        const rect = heroSection.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < vh) {
          const progress = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height)));
          heroBg.style.setProperty('--hero-parallax', `${(progress * 44).toFixed(1)}px`);
        }
      }
      diptychImgs.forEach((img) => {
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

    function markReveal(selector, staggerMs = 0, capMs = 280) {
      document.querySelectorAll(selector).forEach((el, idx) => {
        if (!el.hasAttribute('data-reveal')) el.setAttribute('data-reveal', '');
        if (staggerMs > 0) el.style.setProperty('--reveal-delay', `${Math.min(capMs, idx * staggerMs)}ms`);
      });
    }

    markReveal('.result-media');
    markReveal('.result-bottom', 80, 120);
    markReveal('.builder-head');
    markReveal('.body-grid');
    markReveal('.packages-grid');
    markReveal('.checkout-bar');
    markReveal('.bay-strip', 70, 210);
    markReveal('.diptych-item', 90, 180);
    markReveal('.faq-col');
    markReveal('.visit-panel', 90, 120);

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
        if (el.getBoundingClientRect().top < window.innerHeight * 0.96) {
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
          anim = details.animate({ height: [startH, endH] }, { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
          anim.onfinish = () => { details.style.height = ''; details.style.overflow = ''; isExpanding = false; anim = null; };
          anim.oncancel = () => { isExpanding = false; };
        } else if (isExpanding || details.open) {
          isExpanding = false;
          isClosing = true;
          const startH = `${details.offsetHeight}px`;
          const endH = `${summary.offsetHeight}px`;
          if (anim) anim.cancel();
          anim = details.animate({ height: [startH, endH] }, { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
          anim.onfinish = () => { details.open = false; details.style.height = ''; details.style.overflow = ''; isClosing = false; anim = null; };
          anim.oncancel = () => { isClosing = false; };
        }
      });
    });
  }

  // Init
  if (IS_LIVE) {
    drwModeBadge.textContent = 'Живые окна';
    drwModeBadge.classList.add('is-live');
  } else {
    drwModeBadge.textContent = 'Предпросмотр';
  }

  renderBodyGrid();
  renderFilterBar();
  renderPackages();
  renderExtrasChips();
  updateTotalsUI();
  renderMyBookings();
  loadHeroSlots();
  initMotion();
})();
