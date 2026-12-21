(() => {
  'use strict';

  const STORAGE_KEY = 'du.requests.v1';

  const CALC_DATA = {
    sites: [
      {
        label: 'Сайт-визитка',
        price: '8 000-12 000 ₽',
        term: '1-2 дня',
        desc: 'Одна страница: услуги, цены, контакты, карта',
        optionValue: 'Сайт-визитка (8 000-12 000 ₽, 1-2 дня)',
      },
      {
        label: 'Лендинг под услугу',
        price: '12 000-18 000 ₽',
        term: '2-3 дня',
        desc: 'Фотогалерея, отзывы, форма заявки, WhatsApp',
        optionValue: 'Лендинг под услугу (12 000-18 000 ₽, 2-3 дня)',
      },
      {
        label: 'Многостраничный сайт',
        price: '20 000-30 000 ₽',
        term: '4-7 дней',
        desc: '3-5 страниц: услуги, цены, о нас, контакты',
        optionValue: 'Многостраничный сайт (20 000-30 000 ₽, 4-7 дней)',
      },
    ],
    tables: [
      {
        label: 'Простая задача',
        price: '1 000 ₽',
        term: '1 день',
        desc: 'Формула, свод одной таблицы, чистка данных',
        optionValue: 'Таблицы: простая задача (1 000 ₽, 1 день)',
      },
      {
        label: 'Автоматизация',
        price: '2 500-4 500 ₽',
        term: '1-2 дня',
        desc: 'Отчёт, сведение 5-20 файлов, расчёт зарплаты или остатков',
        optionValue: 'Таблицы: автоматизация (2 500-4 500 ₽, 1-2 дня)',
      },
      {
        label: 'С кнопками и меню',
        price: '4 500-7 000 ₽',
        term: '2-3 дня',
        desc: 'Меню, кнопки, автообновление, работа с телефона',
        optionValue: 'Таблицы: с кнопками (4 500-7 000 ₽, 2-3 дня)',
      },
    ],
    '1c': [
      {
        label: 'Выгрузка в Excel',
        price: '2 500-5 000 ₽',
        term: '2 дня',
        desc: 'Обработка: документы и регистры в Excel по кнопке',
        optionValue: '1С: выгрузка (2 500-5 000 ₽, 2 дня)',
      },
      {
        label: 'Отчёт с группировками',
        price: '4 000-8 000 ₽',
        term: '2 дня',
        desc: 'По месяцам, контрагентам, товарам, с итогами',
        optionValue: '1С: отчёт с группировками (4 000-8 000 ₽, 2 дня)',
      },
      {
        label: 'Печатная форма',
        price: 'от 3 000 ₽',
        term: '2-3 дня',
        desc: 'Счёт, накладная, акт из документа',
        optionValue: '1С: печатная форма (от 3 000 ₽, 2-3 дня)',
      },
    ],
    decks: [
      {
        label: 'Презентация по цифрам',
        price: '4 000-8 000 ₽',
        term: '1-2 дня',
        desc: 'Считаю данные, строю диаграммы, оформляю слайды',
        optionValue: 'Презентация по вашим цифрам (4 000-8 000 ₽, 1-2 дня)',
      },
    ],
  };

  let activeCalcCat = 'sites';
  let activeCalcIdx = 0;
  let lastSavedBriefText = '';
  let lastFocusedEl = null;

  const navToggle = document.getElementById('nav-toggle');
  const mobileMenu = document.getElementById('mobile-menu');

  const calcChips = Array.from(document.querySelectorAll('.calc-chip'));
  const calcOptions = document.getElementById('calc-options');
  const calcPrice = document.getElementById('calc-price');
  const calcTerm = document.getElementById('calc-term');
  const calcDesc = document.getElementById('calc-desc');
  const calcApplyBtn = document.getElementById('calc-apply-btn');

  const serviceTabs = Array.from(document.querySelectorAll('.service-tab'));
  const servicesPanel = document.getElementById('services-panel');
  const serviceRows = Array.from(document.querySelectorAll('.price-table tbody tr'));

  const workButtons = Array.from(document.querySelectorAll('.work-media-btn'));
  const previewBackdrop = document.getElementById('preview-backdrop');
  const previewClose = document.getElementById('preview-close');
  const previewImg = document.getElementById('preview-img');
  const previewMeta = document.getElementById('preview-meta');
  const previewTitle = document.getElementById('preview-title');
  const previewDesc = document.getElementById('preview-desc');

  const briefForm = document.getElementById('brief-form');
  const briefName = document.getElementById('brief-name');
  const briefContact = document.getElementById('brief-contact');
  const briefService = document.getElementById('brief-service');
  const briefNote = document.getElementById('brief-note');
  const briefStatus = document.getElementById('brief-status');
  const briefStatusText = document.getElementById('brief-status-text');
  const briefCopyBtn = document.getElementById('brief-copy-btn');
  const footerYear = document.getElementById('footer-year');

  /* Mobile menu */
  function closeMobileMenu({ restoreFocus = false } = {}) {
    if (!navToggle || !mobileMenu) return;
    mobileMenu.hidden = true;
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Открыть меню навигации');
    if (restoreFocus) navToggle.focus();
  }

  if (navToggle && mobileMenu) {
    navToggle.addEventListener('click', () => {
      const open = navToggle.getAttribute('aria-expanded') === 'true';
      if (open) {
        closeMobileMenu();
      } else {
        mobileMenu.hidden = false;
        navToggle.setAttribute('aria-expanded', 'true');
        navToggle.setAttribute('aria-label', 'Закрыть меню навигации');
      }
    });
    mobileMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => closeMobileMenu());
    });
  }

  /* Hero interactive calculator */
  function renderCalcOptions() {
    const items = CALC_DATA[activeCalcCat] || CALC_DATA.sites;
    if (activeCalcIdx >= items.length) activeCalcIdx = 0;

    calcChips.forEach((chip) => {
      chip.setAttribute('aria-pressed', chip.dataset.calcCat === activeCalcCat ? 'true' : 'false');
    });

    calcOptions.innerHTML = '';
    items.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'calc-option-btn';
      btn.setAttribute('aria-pressed', idx === activeCalcIdx ? 'true' : 'false');

      const labelSpan = document.createElement('span');
      labelSpan.textContent = item.label;

      const priceSpan = document.createElement('span');
      priceSpan.className = 'calc-option-price';
      priceSpan.textContent = item.price;

      btn.append(labelSpan, priceSpan);
      btn.addEventListener('click', () => {
        activeCalcIdx = idx;
        renderCalcOptions();
      });
      calcOptions.appendChild(btn);
    });

    const current = items[activeCalcIdx];
    calcPrice.textContent = current.price;
    calcTerm.textContent = current.term;
    calcDesc.textContent = current.desc;
  }

  calcChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      activeCalcCat = chip.dataset.calcCat || 'sites';
      activeCalcIdx = 0;
      renderCalcOptions();
    });
  });

  if (calcApplyBtn && briefService) {
    calcApplyBtn.addEventListener('click', () => {
      const current = (CALC_DATA[activeCalcCat] || CALC_DATA.sites)[activeCalcIdx];
      briefService.value = current.optionValue;
      const reqSection = document.getElementById('request');
      if (reqSection) {
        reqSection.scrollIntoView({ behavior: 'smooth' });
      }
      window.setTimeout(() => {
        if (briefName) briefName.focus();
      }, 350);
    });
  }

  /* Service category tabs */
  function activateServiceTab(tab, { focus = false } = {}) {
    const cat = tab.dataset.scat || 'all';
    serviceTabs.forEach((btn) => {
      const selected = btn === tab;
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      btn.setAttribute('tabindex', selected ? '0' : '-1');
    });
    if (servicesPanel) {
      servicesPanel.setAttribute('aria-labelledby', tab.id);
    }
    serviceRows.forEach((row) => {
      row.hidden = cat !== 'all' && row.dataset.scat !== cat;
    });
    if (focus) tab.focus();
  }

  serviceTabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => activateServiceTab(tab));
    tab.addEventListener('keydown', (event) => {
      let targetIdx = null;
      if (event.key === 'ArrowRight') targetIdx = (idx + 1) % serviceTabs.length;
      if (event.key === 'ArrowLeft') targetIdx = (idx - 1 + serviceTabs.length) % serviceTabs.length;
      if (event.key === 'Home') targetIdx = 0;
      if (event.key === 'End') targetIdx = serviceTabs.length - 1;
      if (targetIdx !== null) {
        event.preventDefault();
        activateServiceTab(serviceTabs[targetIdx], { focus: true });
      }
    });
  });

  /* Works preview lightbox */
  function openPreview(btn) {
    if (!previewBackdrop || !previewClose) return;
    lastFocusedEl = btn;
    previewImg.src = btn.dataset.img || '';
    const innerImg = btn.querySelector('img');
    previewImg.alt = innerImg ? innerImg.alt : '';
    previewMeta.textContent = btn.dataset.meta || '';
    previewTitle.textContent = btn.dataset.title || '';
    previewDesc.textContent = btn.dataset.desc || '';
    previewBackdrop.hidden = false;
    previewClose.focus();
  }

  function closePreview() {
    if (!previewBackdrop || previewBackdrop.hidden) return;
    previewBackdrop.hidden = true;
    previewImg.src = '';
    if (lastFocusedEl && document.contains(lastFocusedEl)) {
      lastFocusedEl.focus();
    }
    lastFocusedEl = null;
  }

  workButtons.forEach((btn) => {
    btn.addEventListener('click', () => openPreview(btn));
  });

  if (previewClose && previewBackdrop) {
    previewClose.addEventListener('click', closePreview);
    previewBackdrop.addEventListener('click', (event) => {
      if (event.target === previewBackdrop) closePreview();
    });
  }

  /* Brief request form */
  function setFieldError(inputEl, errorId, message) {
    const errEl = document.getElementById(errorId);
    if (message) {
      inputEl.setAttribute('aria-invalid', 'true');
      if (errEl) {
        errEl.textContent = message;
        errEl.hidden = false;
      }
      return false;
    }
    inputEl.removeAttribute('aria-invalid');
    if (errEl) {
      errEl.textContent = '';
      errEl.hidden = true;
    }
    return true;
  }

  function saveRequest(record) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      const list = Array.isArray(parsed) ? parsed : [];
      list.push(record);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      return true;
    } catch {
      return false;
    }
  }

  if (briefForm) {
    briefForm.addEventListener('submit', (event) => {
      event.preventDefault();
      briefStatus.hidden = true;

      const nameVal = briefName.value.trim();
      const contactVal = briefContact.value.trim();
      const serviceVal = briefService.value;
      const noteVal = briefNote.value.trim();

      const okName = setFieldError(
        briefName,
        'err-name',
        nameVal.length < 2 ? 'Введите имя (минимум 2 символа).' : ''
      );
      const okContact = setFieldError(
        briefContact,
        'err-contact',
        contactVal.length < 3 ? 'Укажите телефон или @username для связи.' : ''
      );

      if (!(okName && okContact)) {
        const firstInvalid = briefForm.querySelector('[aria-invalid="true"]');
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      const record = {
        name: nameVal,
        contact: contactVal,
        service: serviceVal,
        note: noteVal,
        createdAt: new Date().toISOString(),
      };
      const saved = saveRequest(record);

      lastSavedBriefText = [
        `Имя: ${nameVal}`,
        `Контакт: ${contactVal}`,
        `Услуга: ${serviceVal}`,
        noteVal ? `Задача: ${noteVal}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      briefStatusText.textContent = saved
        ? `Заявка сохранена в браузере.\n${lastSavedBriefText}`
        : `Хранилище недоступно, но текст заявки готов.\n${lastSavedBriefText}`;
      briefCopyBtn.textContent = 'Скопировать текст заявки';
      briefStatus.hidden = false;
    });
  }

  if (briefCopyBtn) {
    briefCopyBtn.addEventListener('click', () => {
      if (!lastSavedBriefText) return;
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard
          .writeText(lastSavedBriefText)
          .then(() => {
            briefCopyBtn.textContent = 'Скопировано';
          })
          .catch(() => {
            briefCopyBtn.textContent = 'Выделите текст выше';
          });
      } else {
        briefCopyBtn.textContent = 'Выделите текст выше';
      }
    });
  }

  /* Global Escape key */
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (previewBackdrop && !previewBackdrop.hidden) {
      event.preventDefault();
      closePreview();
      return;
    }
    if (mobileMenu && !mobileMenu.hidden) {
      event.preventDefault();
      closeMobileMenu({ restoreFocus: true });
    }
  });

  /* Subtle reveal on scroll */
  const revealItems = Array.from(document.querySelectorAll('.reveal'));
  const prefersReduced =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (prefersReduced || !('IntersectionObserver' in window)) {
    revealItems.forEach((el) => el.classList.add('is-visible'));
  } else {
    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );
    revealItems.forEach((el) => observer.observe(el));
  }

  if (footerYear) {
    footerYear.textContent = String(new Date().getFullYear());
  }

  renderCalcOptions();
})();
