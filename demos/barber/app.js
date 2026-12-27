(() => {
  'use strict';

  const CONFIG = window.BARBER_CONFIG || {};
  const SUPABASE_URL = String(CONFIG.supabaseUrl || '').trim().replace(/\/+$/, '');
  const SUPABASE_KEY = String(CONFIG.supabaseKey || '').trim();
  const BOOKING_FUNCTION = String(CONFIG.bookingFunction || 'create-booking').trim();
  const TELEGRAM_URL = String(CONFIG.telegramUrl || 'https://t.me/Pingachok23').trim();
  const BOT_USERNAME = String(CONFIG.botUsername || '').trim().replace(/^@/, '');
  const IS_LIVE = Boolean(SUPABASE_URL && SUPABASE_KEY);

  const STORAGE_KEY = 'srez.bookings.v1';

  const SERVICES = [
    { id: 'haircut', name: 'Мужская стрижка', priceRub: 1200, durationMin: 45, desc: 'Мытьё головы, форма ножницами и машинкой, укладка' },
    { id: 'beard', name: 'Моделирование бороды', priceRub: 900, durationMin: 30, desc: 'Контур, распаривание полотенцем, масло для бороды' },
    { id: 'combo', name: 'Стрижка и борода', priceRub: 1900, durationMin: 75, desc: 'Полный комплекс за один визит, экономия 200 ₽' },
    { id: 'buzz', name: 'Стрижка машинкой', priceRub: 700, durationMin: 30, desc: 'Ровная длина или плавный переход с окантовкой' },
  ];

  const BARBERS = [
    { id: 'artem', name: 'Артём', role: 'Старший барбер', exp: 'Опыт 5 лет', note: 'Классика и фейд', photo: 'assets/photos/barber-artem.jpg', alt: 'Портрет старшего барбера Артёма' },
    { id: 'denis', name: 'Денис', role: 'Барбер', exp: 'Опыт 3 года', note: 'Борода и контуры', photo: 'assets/photos/barber-denis.jpg', alt: 'Портрет барбера Дениса' },
    { id: 'maxim', name: 'Максим', role: 'Барбер', exp: 'Опыт 4 года', note: 'Удлинённые формы', photo: 'assets/photos/barber-maxim.jpg', alt: 'Портрет барбера Максима' },
  ];

  const SLOTS = ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'];

  // Небольшой набор занятых слотов для наглядного демо-режима
  const DEMO_PRESET_BUSY = {
    '0:artem': ['11:00', '14:00', '17:00'],
    '0:denis': ['12:00', '16:00'],
    '0:maxim': ['13:00', '18:00'],
    '1:artem': ['10:00', '15:00'],
  };

  const DOW_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

  function buildDateList() {
    const list = [];
    const now = new Date();
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const iso = `${yyyy}-${mm}-${dd}`;
      const dow = i === 0 ? 'Сегодня' : i === 1 ? 'Завтра' : DOW_SHORT[d.getDay()];
      const label = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
      list.push({ index: i, iso, dow, label, full: `${dow}, ${label}` });
    }
    return list;
  }

  const DATES = buildDateList();

  let selectedServiceId = SERVICES[0].id;
  let selectedBarberId = BARBERS[0].id;
  let selectedDateIso = DATES[0].iso;
  let selectedSlot = null;
  let busySlots = new Set();
  let isLoadingSlots = false;
  let isSubmitting = false;

  // DOM refs
  const navToggle = document.getElementById('nav-toggle');
  const mobileMenu = document.getElementById('mobile-menu');
  const modeBadge = document.getElementById('mode-badge');
  const serviceGrid = document.getElementById('service-grid');
  const barberGrid = document.getElementById('barber-grid');
  const dateStrip = document.getElementById('date-strip');
  const slotsGrid = document.getElementById('slots-grid');
  const slotsStatus = document.getElementById('slots-status');
  const sumService = document.getElementById('sum-service');
  const sumBarber = document.getElementById('sum-barber');
  const sumDatetime = document.getElementById('sum-datetime');
  const sumPrice = document.getElementById('sum-price');
  const bookingForm = document.getElementById('booking-form');
  const clientNameInput = document.getElementById('client-name');
  const clientPhoneInput = document.getElementById('client-phone');
  const clientCommentInput = document.getElementById('client-comment');
  const errName = document.getElementById('err-name');
  const errPhone = document.getElementById('err-phone');
  const formError = document.getElementById('form-error');
  const submitBtn = document.getElementById('submit-btn');
  const bookingSuccess = document.getElementById('booking-success');
  const successMeta = document.getElementById('success-meta');
  const successModeNote = document.getElementById('success-mode-note');
  const successTgLink = document.getElementById('success-tg-link');
  const newBookingBtn = document.getElementById('new-booking-btn');
  const myBookingsWrap = document.getElementById('my-bookings-wrap');
  const myBookingsList = document.getElementById('my-bookings-list');
  const clearDemoBtn = document.getElementById('clear-demo-btn');
  const priceList = document.getElementById('price-list');
  const mastersCards = document.getElementById('masters-cards');
  const contactTgLink = document.getElementById('contact-tg-link');

  function formatRub(num) {
    return `${Number(num).toLocaleString('ru-RU')} ₽`;
  }

  function getService(id) {
    return SERVICES.find((s) => s.id === id) || SERVICES[0];
  }

  function getBarber(id) {
    return BARBERS.find((b) => b.id === id) || BARBERS[0];
  }

  function getDateObj(iso) {
    return DATES.find((d) => d.iso === iso) || DATES[0];
  }

  function readLocalBookings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeLocalBookings(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Хранилище может быть недоступно в приватном режиме
    }
  }

  function getDemoBusyFor(barberId, dateIso) {
    const set = new Set();
    const dateObj = getDateObj(dateIso);
    const preset = DEMO_PRESET_BUSY[`${dateObj.index}:${barberId}`] || [];
    preset.forEach((slot) => set.add(slot));
    readLocalBookings().forEach((b) => {
      if (b.barber_id === barberId && b.booking_date === dateIso && b.status !== 'cancelled') {
        set.add(b.slot_time);
      }
    });
    return set;
  }

  async function fetchBusySlots(barberId, dateIso) {
    if (!IS_LIVE) {
      return getDemoBusyFor(barberId, dateIso);
    }
    const resp = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_busy_slots`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
      body: JSON.stringify({ p_barber_id: barberId, p_date: dateIso }),
    });
    if (!resp.ok) {
      throw new Error('Не удалось загрузить занятые слоты.');
    }
    const rows = await resp.json();
    const set = new Set();
    if (Array.isArray(rows)) {
      rows.forEach((row) => {
        if (row && typeof row.slot_time === 'string') {
          set.add(row.slot_time);
        }
      });
    }
    return set;
  }

  async function loadSlots() {
    isLoadingSlots = true;
    slotsStatus.textContent = IS_LIVE ? 'Проверяем свободное время...' : 'Обновляем слоты...';
    renderSlots();
    try {
      busySlots = await fetchBusySlots(selectedBarberId, selectedDateIso);
      if (selectedSlot && busySlots.has(selectedSlot)) {
        selectedSlot = null;
      }
      if (!selectedSlot) {
        selectedSlot = SLOTS.find((slot) => !busySlots.has(slot)) || null;
      }
      slotsStatus.textContent = IS_LIVE
        ? `Свободно: ${SLOTS.length - busySlots.size} из ${SLOTS.length}`
        : `Демо-слоты: свободно ${SLOTS.length - busySlots.size}`;
    } catch {
      busySlots = new Set();
      slotsStatus.textContent = 'Не удалось проверить базу, попробуйте ещё раз.';
    } finally {
      isLoadingSlots = false;
      renderSlots();
      updateSummary();
    }
  }

  function updateSummary() {
    const service = getService(selectedServiceId);
    const barber = getBarber(selectedBarberId);
    const dateObj = getDateObj(selectedDateIso);
    sumService.textContent = `${service.name} (${service.durationMin} мин)`;
    sumBarber.textContent = barber.name;
    sumDatetime.textContent = selectedSlot ? `${dateObj.full}, ${selectedSlot}` : 'Выберите время';
    sumPrice.textContent = formatRub(service.priceRub);
  }

  function renderServices() {
    serviceGrid.innerHTML = '';
    SERVICES.forEach((s) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-card';
      btn.setAttribute('aria-pressed', s.id === selectedServiceId ? 'true' : 'false');

      const top = document.createElement('span');
      top.className = 'choice-top';

      const title = document.createElement('span');
      title.className = 'choice-title';
      title.textContent = s.name;

      const price = document.createElement('span');
      price.className = 'choice-price';
      price.textContent = formatRub(s.priceRub);

      top.append(title, price);

      const meta = document.createElement('span');
      meta.className = 'choice-meta';
      meta.textContent = `${s.durationMin} мин · ${s.desc}`;

      btn.append(top, meta);
      btn.addEventListener('click', () => {
        selectedServiceId = s.id;
        renderServices();
        updateSummary();
      });
      serviceGrid.appendChild(btn);
    });
  }

  function renderBarbers() {
    barberGrid.innerHTML = '';
    BARBERS.forEach((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-card';
      btn.setAttribute('aria-pressed', b.id === selectedBarberId ? 'true' : 'false');

      const title = document.createElement('span');
      title.className = 'choice-title';
      title.textContent = b.name;

      const meta = document.createElement('span');
      meta.className = 'choice-meta';
      meta.textContent = `${b.note} · ${b.exp}`;

      btn.append(title, meta);
      btn.addEventListener('click', () => {
        selectedBarberId = b.id;
        selectedSlot = null;
        renderBarbers();
        loadSlots();
      });
      barberGrid.appendChild(btn);
    });
  }

  function renderDates() {
    dateStrip.innerHTML = '';
    DATES.forEach((d) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'date-btn';
      btn.setAttribute('aria-pressed', d.iso === selectedDateIso ? 'true' : 'false');

      const dow = document.createElement('span');
      dow.className = 'date-dow';
      dow.textContent = d.dow;

      const num = document.createElement('span');
      num.className = 'date-num';
      num.textContent = d.label;

      btn.append(dow, num);
      btn.addEventListener('click', () => {
        selectedDateIso = d.iso;
        selectedSlot = null;
        renderDates();
        loadSlots();
      });
      dateStrip.appendChild(btn);
    });
  }

  function renderSlots() {
    slotsGrid.innerHTML = '';
    SLOTS.forEach((slot) => {
      const isBusy = busySlots.has(slot);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'slot-btn';
      btn.disabled = isLoadingSlots || isBusy;
      btn.setAttribute('aria-pressed', !isBusy && selectedSlot === slot ? 'true' : 'false');

      const timeSpan = document.createElement('span');
      timeSpan.textContent = slot;
      btn.appendChild(timeSpan);

      if (isBusy) {
        const sub = document.createElement('span');
        sub.className = 'slot-sub';
        sub.textContent = 'Занято';
        btn.appendChild(sub);
      }

      btn.addEventListener('click', () => {
        if (isBusy || isLoadingSlots) return;
        selectedSlot = slot;
        clearBannerError();
        renderSlots();
        updateSummary();
      });
      slotsGrid.appendChild(btn);
    });
  }

  const PRICE_GROUPS = [
    {
      title: 'Стрижки',
      items: [
        {
          id: 'haircut',
          fit: 'Если нужна аккуратная форма на 3-4 недели.',
          includes: ['Консультация', 'Мытьё головы', 'Ножницы и машинка', 'Укладка'],
        },
        {
          id: 'buzz',
          fit: 'Если нужна ровная длина или быстрый переход без лишних деталей.',
          includes: ['Машинка', 'Окантовка', 'Контур шеи'],
        },
      ],
    },
    {
      title: 'Борода',
      items: [
        {
          id: 'beard',
          fit: 'Если борода уже есть, но не хватает формы и чётких линий.',
          includes: ['Распаривание', 'Контур бритвой', 'Масло для бороды'],
        },
      ],
    },
    {
      title: 'Комплекс',
      items: [
        {
          id: 'combo',
          fit: 'Один визит вместо двух: форма головы и бороды сразу.',
          includes: ['Стрижка', 'Борода', 'Распаривание', 'Укладка'],
          badge: 'Выбирают чаще всего',
          note: 'Выгоднее на 200 ₽, чем по отдельности',
        },
      ],
    },
  ];

  function renderPriceList() {
    priceList.innerHTML = '';
    PRICE_GROUPS.forEach((group) => {
      const section = document.createElement('div');
      section.className = 'price-group';

      const title = document.createElement('h3');
      title.className = 'price-group-title';
      title.textContent = group.title;
      section.appendChild(title);

      group.items.forEach((item) => {
        const s = SERVICES.find((x) => x.id === item.id);
        if (!s) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = item.badge ? 'price-row is-featured' : 'price-row';

        const left = document.createElement('span');
        left.className = 'price-row-main';

        const nameRow = document.createElement('span');
        nameRow.className = 'price-row-namerow';
        const name = document.createElement('span');
        name.className = 'price-row-name';
        name.textContent = s.name;
        nameRow.appendChild(name);
        if (item.badge) {
          const badge = document.createElement('span');
          badge.className = 'price-badge';
          badge.textContent = item.badge;
          nameRow.appendChild(badge);
        }

        const fit = document.createElement('span');
        fit.className = 'price-row-fit';
        fit.textContent = item.fit;

        const chips = document.createElement('span');
        chips.className = 'price-chips';
        item.includes.forEach((label) => {
          const chip = document.createElement('span');
          chip.className = 'price-chip';
          chip.textContent = label;
          chips.appendChild(chip);
        });

        left.append(nameRow, fit, chips);
        if (item.note) {
          const note = document.createElement('span');
          note.className = 'price-row-note';
          note.textContent = item.note;
          left.appendChild(note);
        }

        const right = document.createElement('span');
        right.className = 'price-row-right';

        const val = document.createElement('span');
        val.className = 'price-row-val';
        val.textContent = formatRub(s.priceRub);

        const dur = document.createElement('span');
        dur.className = 'price-row-dur';
        dur.textContent = `${s.durationMin} мин`;

        const cta = document.createElement('span');
        cta.className = 'price-row-cta';
        cta.textContent = 'ЗАПИСЬ';

        right.append(val, dur, cta);
        btn.append(left, right);
        btn.addEventListener('click', () => {
          selectedServiceId = s.id;
          renderServices();
          updateSummary();
          scrollToElementFn(document.getElementById('booking'));
        });
        section.appendChild(btn);
      });

      priceList.appendChild(section);
    });
  }

  function renderMasters() {
    mastersCards.innerHTML = '';
    BARBERS.forEach((b) => {
      const card = document.createElement('article');
      card.className = 'master-card';

      const imgWrap = document.createElement('div');
      imgWrap.className = 'master-photo';
      const img = document.createElement('img');
      img.src = b.photo;
      img.alt = b.alt;
      img.width = 720;
      img.height = 960;
      img.loading = 'lazy';
      imgWrap.appendChild(img);

      const body = document.createElement('div');
      body.className = 'master-body';

      const name = document.createElement('h3');
      name.className = 'master-name';
      name.textContent = b.name;

      const role = document.createElement('p');
      role.className = 'master-role';
      role.textContent = `${b.role} · ${b.note}`;

      const exp = document.createElement('p');
      exp.className = 'master-exp';
      exp.textContent = b.exp;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-outline btn-block master-btn';
      btn.textContent = 'К МАСТЕРУ';
      btn.addEventListener('click', () => {
        selectedBarberId = b.id;
        selectedSlot = null;
        renderBarbers();
        loadSlots();
        scrollToElementFn(document.getElementById('booking'));
      });

      body.append(name, role, exp, btn);
      card.append(imgWrap, body);
      mastersCards.appendChild(card);
    });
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

      const left = document.createElement('div');
      const main = document.createElement('div');
      main.className = 'my-booking-main';
      main.textContent = `${b.service_name} · ${b.barber_name}`;
      const sub = document.createElement('div');
      sub.className = 'my-booking-sub';
      sub.textContent = `${b.booking_date}, ${b.slot_time} · ${b.client_name}`;
      left.append(main, sub);

      const price = document.createElement('span');
      price.className = 'my-booking-price';
      price.textContent = formatRub(b.price_rub);

      li.append(left, price);
      myBookingsList.appendChild(li);
    });
  }

  function setFieldError(inputEl, errEl, msg) {
    if (msg) {
      inputEl.setAttribute('aria-invalid', 'true');
      errEl.textContent = msg;
      errEl.hidden = false;
      return false;
    }
    inputEl.removeAttribute('aria-invalid');
    errEl.textContent = '';
    errEl.hidden = true;
    return true;
  }

  function showBannerError(msg) {
    formError.textContent = msg;
    formError.hidden = false;
  }

  function clearBannerError() {
    formError.textContent = '';
    formError.hidden = true;
  }

  function buildTelegramDeepLink(booking) {
    if (IS_LIVE && booking.id && BOT_USERNAME && !String(booking.id).startsWith('demo-')) {
      return `https://t.me/${BOT_USERNAME}?start=bk_${encodeURIComponent(booking.id)}`;
    }
    const base = TELEGRAM_URL.replace(/\/+$/, '');
    const text = [
      'Здравствуйте! Запись в барбершоп «СРЕЗ»:',
      `Услуга: ${booking.service_name} (${booking.price_rub} ₽)`,
      `Мастер: ${booking.barber_name}`,
      `Дата и время: ${booking.booking_date}, ${booking.slot_time}`,
      `Имя: ${booking.client_name}`,
      `Телефон: ${booking.client_phone}`,
    ].join('\n');
    return `${base}?text=${encodeURIComponent(text)}`;
  }

  function showSuccess(booking, telegramSent) {
    bookingForm.hidden = true;
    bookingSuccess.hidden = false;
    successMeta.textContent =
      `${booking.service_name} · ${formatRub(booking.price_rub)}\n` +
      `Мастер: ${booking.barber_name}\n` +
      `Когда: ${getDateObj(booking.booking_date).full}, ${booking.slot_time}\n` +
      `Клиент: ${booking.client_name}, ${booking.client_phone}`;

    if (IS_LIVE) {
      successModeNote.textContent = telegramSent
        ? 'Запись сохранена и отправлена владельцу. Нажмите кнопку ниже, чтобы привязать её к боту и получить напоминание за 2 часа до визита.'
        : 'Запись сохранена в базе. Нажмите кнопку ниже, чтобы привязать её к боту и получать напоминания.';
    } else {
      successModeNote.textContent =
        'Демо-режим: запись сохранена в памяти браузера и слот сразу закрыт. Подключите ключи в config.js для работы с Supabase и Telegram-ботом.';
    }
    successTgLink.href = buildTelegramDeepLink(booking);
  }

  bookingForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    clearBannerError();

    const name = clientNameInput.value.trim();
    const phone = clientPhoneInput.value.trim();
    const comment = clientCommentInput.value.trim();

    const okName = setFieldError(
      clientNameInput,
      errName,
      name.length >= 2 ? '' : 'Введите имя (минимум 2 символа).'
    );
    const digits = phone.replace(/\D/g, '');
    const okPhone = setFieldError(
      clientPhoneInput,
      errPhone,
      digits.length >= 7 ? '' : 'Введите номер телефона (минимум 7 цифр).'
    );

    if (!selectedSlot) {
      showBannerError('Выберите свободное время в шаге 3.');
      return;
    }
    if (!okName || !okPhone) return;

    const service = getService(selectedServiceId);
    const barber = getBarber(selectedBarberId);

    const requestBody = {
      service_id: service.id,
      barber_id: barber.id,
      booking_date: selectedDateIso,
      slot_time: selectedSlot,
      client_name: name,
      client_phone: phone,
      comment,
    };

    isSubmitting = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Сохраняем...';

    try {
      let createdBooking;
      let telegramSent = false;

      if (IS_LIVE) {
        const resp = await fetch(`${SUPABASE_URL}/functions/v1/${BOOKING_FUNCTION}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`,
          },
          body: JSON.stringify(requestBody),
        });
        const data = await resp.json().catch(() => ({}));
        if (resp.status === 409) {
          showBannerError(data.error || 'Это время уже занято. Выберите другой слот.');
          selectedSlot = null;
          await loadSlots();
          return;
        }
        if (!resp.ok || !data.ok) {
          throw new Error(data.error || 'Не удалось создать запись. Попробуйте позже.');
        }
        createdBooking = data.booking;
        telegramSent = Boolean(data.telegramSent);
      } else {
        const currentBusy = getDemoBusyFor(barber.id, selectedDateIso);
        if (currentBusy.has(selectedSlot)) {
          showBannerError('Это время уже занято. Выберите другой слот.');
          selectedSlot = null;
          await loadSlots();
          return;
        }
        createdBooking = {
          id: `demo-${Date.now()}`,
          service_id: service.id,
          service_name: service.name,
          price_rub: service.priceRub,
          duration_min: service.durationMin,
          barber_id: barber.id,
          barber_name: barber.name,
          booking_date: selectedDateIso,
          slot_time: selectedSlot,
          client_name: name,
          client_phone: phone,
          comment,
          status: 'new',
        };
      }

      const localList = readLocalBookings();
      localList.unshift(createdBooking);
      writeLocalBookings(localList);
      renderMyBookings();

      busySlots.add(createdBooking.slot_time);
      selectedSlot = null;
      await loadSlots();
      showSuccess(createdBooking, telegramSent);
      bookingForm.reset();
    } catch (err) {
      showBannerError(err instanceof Error ? err.message : 'Ошибка соединения.');
    } finally {
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Подтвердить запись';
    }
  });

  newBookingBtn.addEventListener('click', () => {
    bookingSuccess.hidden = true;
    bookingForm.hidden = false;
    clearBannerError();
    loadSlots();
    clientNameInput.focus();
  });

  clearDemoBtn.addEventListener('click', () => {
    writeLocalBookings([]);
    renderMyBookings();
    loadSlots();
  });

  // Mobile drawer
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

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      navToggle.focus();
    }
  });

  document.querySelectorAll('[data-quick-service]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-quick-service');
      if (id) {
        selectedServiceId = id;
        renderServices();
        updateSummary();
      }
      scrollToElementFn(document.getElementById('booking'));
    });
  });

  const scrollProgress = document.getElementById('scroll-progress');
  const shopStatus = document.getElementById('shop-status');
  const shopStatusText = document.getElementById('shop-status-text');
  const copyAddressBtn = document.getElementById('copy-address-btn');
  const headerPhone = document.getElementById('header-phone');
  const contactPhoneLink = document.getElementById('contact-phone-link');
  const mobPhoneLink = document.getElementById('mob-phone-link');
  const contactBotLink = document.getElementById('contact-bot-link');
  const siteHeader = document.querySelector('.site-header');

  let scrollToElementFn = (el) => {
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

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
    if (!shopStatus || !shopStatusText) return;
    const msk = new Date(Date.now() + 3 * 60 * 60 * 1000);
    const hour = msk.getUTCHours();
    const isOpen = hour >= 10 && hour < 21;
    shopStatus.classList.toggle('is-closed', !isOpen);
    shopStatusText.textContent = isOpen ? 'Сейчас открыто · до 21:00' : 'Сейчас закрыто · откроемся в 10:00';
  }
  updateShopStatus();

  if (CONFIG.phoneDisplay && CONFIG.phoneHref) {
    [headerPhone, contactPhoneLink, mobPhoneLink].forEach((el) => {
      if (!el) return;
      el.href = CONFIG.phoneHref;
      if (el.id !== 'mob-phone-link') el.textContent = CONFIG.phoneDisplay;
    });
  }
  if (contactBotLink && BOT_USERNAME) {
    contactBotLink.href = `https://t.me/${BOT_USERNAME}`;
    contactBotLink.textContent = `@${BOT_USERNAME}`;
  }

  if (copyAddressBtn) {
    copyAddressBtn.addEventListener('click', async () => {
      const addr = String(CONFIG.address || 'Луганск, ул. Советская, 18');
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

  // Init
  if (IS_LIVE) {
    modeBadge.textContent = 'Свободные слоты актуальны';
    modeBadge.classList.add('is-live');
  } else {
    modeBadge.textContent = 'Демо-режим в браузере';
  }
  contactTgLink.href = TELEGRAM_URL;

  renderServices();
  renderBarbers();
  renderDates();
  renderPriceList();
  renderMasters();
  renderMyBookings();
  updateSummary();
  loadSlots();
  initMotion();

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
        window.setTimeout(() => {
          root.classList.add('hero-settled');
        }, 1250);
      });
    });

    // Smooth inertia scroll on desktop (wheel only, native on touch devices)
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
        const target = e.target;
        if (target && target.closest && target.closest('select, textarea, [data-native-scroll]')) {
          return;
        }
        e.preventDefault();
        const delta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
        if (!rafId) {
          currentY = window.scrollY;
          targetY = currentY;
        }
        targetY = Math.max(0, Math.min(getMaxScroll(), targetY + delta));
        startSmooth();
      }, { passive: false });

      // Keep internal state synced when user drags scrollbar or uses keyboard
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
      const headerOffset = siteHeader ? siteHeader.offsetHeight : 64;
      const rect = el.getBoundingClientRect();
      const dest = Math.max(0, Math.min(getMaxScroll(), window.scrollY + rect.top - headerOffset));
      currentY = window.scrollY;
      targetY = dest;
      startSmooth();
    };

    // Route all internal hash links through scrollToElementFn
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

    // Subtle parallax on desktop
    const heroSection = document.querySelector('.hero');
    const heroBg = document.querySelector('.hero-bg');
    const quoteSection = document.querySelector('.quote-band');
    const quoteBg = document.querySelector('.quote-bg');
    const galleryImgs = Array.from(document.querySelectorAll('#gallery .figure-frame img'));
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

      if (quoteSection && quoteBg) {
        const rect = quoteSection.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < vh) {
          const centerRatio = ((rect.top + rect.height / 2) - vh / 2) / vh;
          const offset = Math.max(-20, Math.min(20, centerRatio * -28));
          quoteBg.style.setProperty('--quote-parallax', `${offset.toFixed(1)}px`);
        }
      }

      galleryImgs.forEach((img) => {
        const frame = img.parentElement;
        if (!frame) return;
        const rect = frame.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < vh) {
          const centerRatio = ((rect.top + rect.height / 2) - vh / 2) / vh;
          const offset = Math.max(-16, Math.min(16, centerRatio * -24));
          img.style.transform = `scale(1.08) translate3d(0, ${offset.toFixed(1)}px, 0)`;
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

    // Scroll reveal with calm stagger
    function markReveal(selector, staggerMs = 0, capMs = 360) {
      document.querySelectorAll(selector).forEach((el, idx) => {
        if (!el.hasAttribute('data-reveal')) {
          el.setAttribute('data-reveal', '');
        }
        if (staggerMs > 0) {
          el.style.setProperty('--reveal-delay', `${Math.min(capMs, idx * staggerMs)}ms`);
        }
      });
    }

    markReveal('.section-head');
    markReveal('.about-copy', 0);
    markReveal('.about-section .craft-figure', 90, 90);
    markReveal('.master-card', 90, 270);
    document.querySelectorAll('#price-list .price-group').forEach((group) => {
      group.querySelectorAll('.price-row').forEach((row, idx) => {
        row.setAttribute('data-reveal', '');
        row.style.setProperty('--reveal-delay', `${Math.min(330, idx * 55)}ms`);
      });
    });
    markReveal('.quote-inner');
    markReveal('.booking-layout');
    markReveal('#gallery .craft-figure', 100, 200);
    markReveal('.faq-item', 70, 280);
    markReveal('.contacts-grid > *', 90, 180);

    const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      }, {
        threshold: 0.08,
        rootMargin: '0px 0px -36px 0px',
      });

      revealEls.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.96) {
          el.classList.add('is-visible');
        } else {
          observer.observe(el);
        }
      });
    } else {
      revealEls.forEach((el) => el.classList.add('is-visible'));
    }

    // Smooth FAQ accordion using Web Animations API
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
            { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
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
            { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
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
})();
