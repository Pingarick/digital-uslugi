(() => {
  'use strict';

  const BOOKINGS_STORAGE_KEY = 'korka.bookings.v1';
  const PHONE_CONFIRM = '+7 (959) 123-45-67';

  const navToggle = document.getElementById('nav-toggle');
  const mobileMenu = document.getElementById('mobile-menu');
  const menuTabs = Array.from(document.querySelectorAll('.menu-tab'));
  const menuPanel = document.getElementById('menu-panel');
  const menuRows = Array.from(document.querySelectorAll('.menu-row'));

  const mosaicButtons = Array.from(document.querySelectorAll('.mosaic-btn'));
  const lightboxBackdrop = document.getElementById('lightbox-backdrop');
  const lightboxClose = document.getElementById('lightbox-close');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');

  const bookingForm = document.getElementById('booking-form');
  const nameInput = document.getElementById('booking-name');
  const phoneInput = document.getElementById('booking-phone');
  const dateInput = document.getElementById('booking-date');
  const timeSelect = document.getElementById('booking-time');
  const guestsSelect = document.getElementById('booking-guests');
  const statusBox = document.getElementById('booking-status');
  const footerYear = document.getElementById('footer-year');

  let lastFocusedElement = null;

  function getTodayLocalIso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /* Mobile menu */
  function closeMobileMenu({ restoreFocus = false } = {}) {
    if (!navToggle || !mobileMenu) return;
    mobileMenu.hidden = true;
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Открыть меню навигации');
    if (restoreFocus) {
      navToggle.focus();
    }
  }

  function toggleMobileMenu() {
    if (!navToggle || !mobileMenu) return;
    const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
    if (isOpen) {
      closeMobileMenu();
    } else {
      mobileMenu.hidden = false;
      navToggle.setAttribute('aria-expanded', 'true');
      navToggle.setAttribute('aria-label', 'Закрыть меню навигации');
    }
  }

  if (navToggle && mobileMenu) {
    navToggle.addEventListener('click', toggleMobileMenu);
    mobileMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => closeMobileMenu());
    });
  }

  /* Menu category tabs */
  function activateMenuTab(tab, { focus = false } = {}) {
    const category = tab.dataset.category || 'all';
    menuTabs.forEach((btn) => {
      const selected = btn === tab;
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      btn.setAttribute('tabindex', selected ? '0' : '-1');
    });
    if (menuPanel) {
      menuPanel.setAttribute('aria-labelledby', tab.id);
    }
    menuRows.forEach((row) => {
      const rowCat = row.dataset.category;
      row.hidden = category !== 'all' && rowCat !== category;
    });
    if (focus) {
      tab.focus();
    }
  }

  menuTabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => activateMenuTab(tab));
    tab.addEventListener('keydown', (event) => {
      let targetIdx = null;
      if (event.key === 'ArrowRight') targetIdx = (idx + 1) % menuTabs.length;
      if (event.key === 'ArrowLeft') targetIdx = (idx - 1 + menuTabs.length) % menuTabs.length;
      if (event.key === 'Home') targetIdx = 0;
      if (event.key === 'End') targetIdx = menuTabs.length - 1;
      if (targetIdx !== null) {
        event.preventDefault();
        activateMenuTab(menuTabs[targetIdx], { focus: true });
      }
    });
  });

  /* Lightbox modal */
  function openLightbox(btn) {
    if (!lightboxBackdrop || !lightboxImg || !lightboxCaption || !lightboxClose) return;
    lastFocusedElement = btn;
    lightboxImg.src = btn.dataset.full || '';
    const innerImg = btn.querySelector('img');
    lightboxImg.alt = innerImg ? innerImg.alt : '';
    lightboxCaption.textContent = btn.dataset.caption || '';
    lightboxBackdrop.hidden = false;
    lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightboxBackdrop || lightboxBackdrop.hidden) return;
    lightboxBackdrop.hidden = true;
    if (lightboxImg) {
      lightboxImg.src = '';
    }
    if (lastFocusedElement && document.contains(lastFocusedElement)) {
      lastFocusedElement.focus();
    }
    lastFocusedElement = null;
  }

  mosaicButtons.forEach((btn) => {
    btn.addEventListener('click', () => openLightbox(btn));
  });

  if (lightboxClose && lightboxBackdrop) {
    lightboxClose.addEventListener('click', closeLightbox);
    lightboxBackdrop.addEventListener('click', (event) => {
      if (event.target === lightboxBackdrop) {
        closeLightbox();
      }
    });
  }

  /* Booking form */
  function setFieldError(inputEl, errorId, message) {
    const errorEl = document.getElementById(errorId);
    if (message) {
      inputEl.setAttribute('aria-invalid', 'true');
      if (errorEl) {
        errorEl.textContent = message;
        errorEl.hidden = false;
      }
      return false;
    }
    inputEl.removeAttribute('aria-invalid');
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
    return true;
  }

  function saveBookingLocally(record) {
    try {
      const raw = window.localStorage.getItem(BOOKINGS_STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      const safeList = Array.isArray(list) ? list : [];
      safeList.push(record);
      window.localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(safeList));
      return true;
    } catch {
      return false;
    }
  }

  if (dateInput) {
    const todayIso = getTodayLocalIso();
    dateInput.min = todayIso;
    if (!dateInput.value) {
      dateInput.value = todayIso;
    }
  }

  if (bookingForm) {
    bookingForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (statusBox) {
        statusBox.hidden = true;
        statusBox.classList.remove('is-warning');
      }

      const nameVal = nameInput.value.trim();
      const phoneVal = phoneInput.value.trim();
      const digits = phoneVal.replace(/\D/g, '');
      const dateVal = dateInput.value;
      const timeVal = timeSelect.value;
      const guestsVal = guestsSelect.value;
      const todayIso = getTodayLocalIso();

      const okName = setFieldError(
        nameInput,
        'error-name',
        nameVal.length < 2 ? 'Введите имя (минимум 2 символа).' : ''
      );
      const okPhone = setFieldError(
        phoneInput,
        'error-phone',
        digits.length < 10 ? 'Введите корректный номер телефона (от 10 цифр).' : ''
      );
      let dateError = '';
      if (!dateVal) {
        dateError = 'Выберите дату визита.';
      } else if (dateVal < todayIso) {
        dateError = 'Нельзя выбрать прошедшую дату.';
      }
      const okDate = setFieldError(dateInput, 'error-date', dateError);
      const okTime = setFieldError(
        timeSelect,
        'error-time',
        !timeVal ? 'Выберите удобное время.' : ''
      );
      const okGuests = setFieldError(
        guestsSelect,
        'error-guests',
        !guestsVal ? 'Укажите количество гостей.' : ''
      );

      if (!(okName && okPhone && okDate && okTime && okGuests)) {
        const firstInvalid = bookingForm.querySelector('[aria-invalid="true"]');
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      const record = {
        name: nameVal,
        phone: phoneVal,
        date: dateVal,
        time: timeVal,
        guests: Number(guestsVal),
        createdAt: new Date().toISOString(),
      };

      const saved = saveBookingLocally(record);
      if (statusBox) {
        if (saved) {
          statusBox.textContent = `Спасибо! Заявка сохранена в этом браузере. Для подтверждения позвоните по телефону ${PHONE_CONFIRM}.`;
        } else {
          statusBox.classList.add('is-warning');
          statusBox.textContent = `Спасибо! Браузер не дал сохранить заявку локально, но данные проверены. Для подтверждения позвоните по телефону ${PHONE_CONFIRM}.`;
        }
        statusBox.hidden = false;
      }

      bookingForm.reset();
      if (dateInput) {
        dateInput.value = todayIso;
      }
    });
  }

  /* Global Escape key */
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (lightboxBackdrop && !lightboxBackdrop.hidden) {
      event.preventDefault();
      closeLightbox();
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
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );
    revealItems.forEach((el) => observer.observe(el));
  }

  if (footerYear) {
    footerYear.textContent = String(new Date().getFullYear());
  }
})();
