(() => {
  'use strict';

  const STORAGE_KEY = 'stroy.leads.v1';

  const RATES = {
    house: { label: 'Строительство дома', rate: 42000, termBase: '5-7 мес.', termLarge: '7-10 мес.' },
    repair: { label: 'Капитальный ремонт', rate: 16000, termBase: '6-8 нед.', termLarge: '10-14 нед.' },
    rough: { label: 'Черновые работы', rate: 7500, termBase: '3-4 нед.', termLarge: '5-7 нед.' },
  };

  const PROJECTS = [
    {
      img: 'assets/photos/work-house.jpg',
      alt: 'Современный двухэтажный частный дом из светлого кирпича и штукатурки',
      meta: '148 м² · Луганск',
      title: 'Дом из кирпича и штукатурки',
      desc: 'Тёплый контур, фальцевая кровля, энергоэффективные окна и благоустройство дорожки.',
    },
    {
      img: 'assets/photos/work-interior.jpg',
      alt: 'Светлая минималистичная гостиная после капитального ремонта с паркетом ёлочкой',
      meta: '76 м² · Луганск, центр',
      title: 'Капитальный ремонт квартиры',
      desc: 'Штукатурка под покраску, инженерная доска ёлочкой, теневой потолок и сценарии света.',
    },
    {
      img: 'assets/photos/work-process.jpg',
      alt: 'Ровная кладка из газобетона, лазерный уровень и чертежи на объекте',
      meta: '110 м² · Этап коробки',
      title: 'Кладка газобетона и разметка',
      desc: 'Контроль геометрии по лазеру, чистая площадка и поэтапный фотоотчёт заказчику.',
    },
  ];

  let activeWork = 'house';
  let activeTier = 'base';
  let lbIdx = 0;
  let lastTrigger = null;

  const navToggle = document.getElementById('nav-toggle');
  const mobileMenu = document.getElementById('mobile-menu');

  const workTabs = Array.from(document.querySelectorAll('.calc-tab'));
  const tierBtns = Array.from(document.querySelectorAll('.calc-tier'));
  const areaRange = document.getElementById('calc-area-range');
  const areaValue = document.getElementById('calc-area-value');
  const totalOut = document.getElementById('calc-total');
  const termOut = document.getElementById('calc-term');
  const transferBtn = document.getElementById('calc-transfer-btn');

  const leadForm = document.getElementById('lead-form');
  const leadName = document.getElementById('lead-name');
  const leadPhone = document.getElementById('lead-phone');
  const leadWork = document.getElementById('lead-work');
  const leadArea = document.getElementById('lead-area');
  const leadComment = document.getElementById('lead-comment');
  const leadStatus = document.getElementById('lead-status');

  const projectBtns = Array.from(document.querySelectorAll('.project-media-btn'));
  const lbBackdrop = document.getElementById('lb-backdrop');
  const lbCounter = document.getElementById('lb-counter');
  const lbPrev = document.getElementById('lb-prev');
  const lbNext = document.getElementById('lb-next');
  const lbClose = document.getElementById('lb-close');
  const lbImg = document.getElementById('lb-img');
  const lbMeta = document.getElementById('lb-meta');
  const lbTitle = document.getElementById('lb-title');
  const lbDesc = document.getElementById('lb-desc');
  const footerYear = document.getElementById('footer-year');

  function formatRub(num) {
    return `${Math.round(num).toLocaleString('ru-RU')} ₽`;
  }

  /* Mobile menu */
  function closeMenu({ restoreFocus = false } = {}) {
    if (!navToggle || !mobileMenu) return;
    mobileMenu.hidden = true;
    navToggle.setAttribute('aria-expanded', 'false');
    if (restoreFocus) navToggle.focus();
  }

  if (navToggle && mobileMenu) {
    navToggle.addEventListener('click', () => {
      const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
      if (isOpen) {
        closeMenu();
      } else {
        mobileMenu.hidden = false;
        navToggle.setAttribute('aria-expanded', 'true');
      }
    });
    mobileMenu.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => closeMenu());
    });
  }

  /* Calculator */
  function renderCalc() {
    const area = Number(areaRange.value) || 110;
    const cfg = RATES[activeWork] || RATES.house;
    const mult = activeTier === 'comfort' ? 1.2 : 1;
    const total = area * cfg.rate * mult;

    workTabs.forEach((b) => b.setAttribute('aria-pressed', b.dataset.work === activeWork ? 'true' : 'false'));
    tierBtns.forEach((b) => b.setAttribute('aria-pressed', b.dataset.tier === activeTier ? 'true' : 'false'));
    areaValue.textContent = `${area} м²`;
    totalOut.textContent = formatRub(total);
    termOut.textContent = area > 130 ? cfg.termLarge : cfg.termBase;
  }

  workTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeWork = btn.dataset.work || 'house';
      renderCalc();
    });
  });

  tierBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTier = btn.dataset.tier || 'base';
      renderCalc();
    });
  });

  if (areaRange) {
    areaRange.addEventListener('input', renderCalc);
  }

  if (transferBtn) {
    transferBtn.addEventListener('click', () => {
      const cfg = RATES[activeWork] || RATES.house;
      leadWork.value = cfg.label;
      leadArea.value = areaRange.value;
      const tierText = activeTier === 'comfort' ? 'Комфорт' : 'Базовый';
      leadComment.value = `Ориентир из калькулятора: ${cfg.label}, ${areaRange.value} м², комплектация ${tierText} (${totalOut.textContent}).`;
      const contacts = document.getElementById('contacts');
      if (contacts) contacts.scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => leadName.focus(), 320);
    });
  }

  /* Lightbox */
  function showProject(idx) {
    const p = PROJECTS[idx];
    if (!p) return;
    lbImg.src = p.img;
    lbImg.alt = p.alt;
    lbMeta.textContent = p.meta;
    lbTitle.textContent = p.title;
    lbDesc.textContent = p.desc;
    lbCounter.textContent = `${idx + 1} / ${PROJECTS.length}`;
  }

  function openLb(idx, trigger) {
    lastTrigger = trigger;
    lbIdx = idx;
    showProject(lbIdx);
    lbBackdrop.hidden = false;
    lbClose.focus();
  }

  function closeLb() {
    if (lbBackdrop.hidden) return;
    lbBackdrop.hidden = true;
    lbImg.src = '';
    if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
    lastTrigger = null;
  }

  function shiftLb(delta) {
    lbIdx = (lbIdx + delta + PROJECTS.length) % PROJECTS.length;
    showProject(lbIdx);
  }

  projectBtns.forEach((btn) => {
    btn.addEventListener('click', () => openLb(Number(btn.dataset.idx) || 0, btn));
  });
  lbPrev.addEventListener('click', () => shiftLb(-1));
  lbNext.addEventListener('click', () => shiftLb(1));
  lbClose.addEventListener('click', closeLb);
  lbBackdrop.addEventListener('click', (e) => {
    if (e.target === lbBackdrop) closeLb();
  });

  document.addEventListener('keydown', (e) => {
    if (!lbBackdrop.hidden) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeLb();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        shiftLb(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        shiftLb(-1);
      }
      return;
    }
    if (e.key === 'Escape' && mobileMenu && !mobileMenu.hidden) {
      e.preventDefault();
      closeMenu({ restoreFocus: true });
    }
  });

  /* Form validation + localStorage */
  function setErr(el, id, msg) {
    const out = document.getElementById(id);
    if (msg) {
      el.setAttribute('aria-invalid', 'true');
      out.textContent = msg;
      out.hidden = false;
      return false;
    }
    el.removeAttribute('aria-invalid');
    out.textContent = '';
    out.hidden = true;
    return true;
  }

  if (leadForm) {
    leadForm.addEventListener('submit', (e) => {
      e.preventDefault();
      leadStatus.hidden = true;
      const name = leadName.value.trim();
      const phone = leadPhone.value.trim();
      const digits = phone.replace(/\D/g, '');
      const okN = setErr(leadName, 'err-name', name.length < 2 ? 'Введите имя (минимум 2 символа).' : '');
      const okP = setErr(leadPhone, 'err-phone', digits.length < 10 ? 'Введите телефон полностью (от 10 цифр).' : '');
      if (!(okN && okP)) {
        const bad = leadForm.querySelector('[aria-invalid="true"]');
        if (bad) bad.focus();
        return;
      }

      let saved = false;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        const list = raw ? JSON.parse(raw) : [];
        list.push({
          name,
          phone,
          work: leadWork.value,
          area: Number(leadArea.value) || 0,
          comment: leadComment.value.trim(),
          ts: new Date().toISOString(),
        });
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        saved = true;
      } catch {
        saved = false;
      }

      leadStatus.textContent = saved
        ? `Спасибо, ${name}! Заявка (${leadWork.value}, ${leadArea.value} м²) сохранена локально в этом браузере.`
        : `Спасибо, ${name}! Хранилище браузера недоступно, но форма проверена успешно.`;
      leadStatus.hidden = false;
      leadForm.reset();
      leadArea.value = areaRange.value;
    });
  }

  if (footerYear) {
    footerYear.textContent = String(new Date().getFullYear());
  }

  renderCalc();
})();
