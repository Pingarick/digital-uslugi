(() => {
  'use strict';

  const DATA = window.SITE_DATA;
  if (!DATA) return;

  const STORAGE_KEY = 'du.requests.v1';

  let activeCalcCat = DATA.categories[0] ? DATA.categories[0].id : 'sites';
  let activeCalcServiceId = null;
  let activeServiceFilter = 'all';
  let activeWorkFilter = 'all';
  let currentPreviewList = [];
  let currentPreviewIdx = 0;
  let lastSavedBriefText = '';
  let lastFocusedEl = null;

  const scrollProgress = document.getElementById('scroll-progress');
  const navToggle = document.getElementById('nav-toggle');
  const mobileMenu = document.getElementById('mobile-menu');

  const calcChips = document.getElementById('calc-chips');
  const calcOptions = document.getElementById('calc-options');
  const calcPrice = document.getElementById('calc-price');
  const calcTerm = document.getElementById('calc-term');
  const calcDesc = document.getElementById('calc-desc');
  const calcApplyBtn = document.getElementById('calc-apply-btn');

  const packagesGrid = document.getElementById('packages-grid');
  const serviceTabs = document.getElementById('service-tabs');
  const servicesPanel = document.getElementById('services-panel');
  const servicesTbody = document.getElementById('services-tbody');

  const workTabs = document.getElementById('work-tabs');
  const worksBento = document.getElementById('works-bento');

  const stepsGrid = document.getElementById('steps-grid');
  const principlesGrid = document.getElementById('principles-grid');
  const faqList = document.getElementById('faq-list');
  const directContacts = document.getElementById('direct-contacts');
  const contactsStubNote = document.getElementById('contacts-stub-note');

  const briefForm = document.getElementById('brief-form');
  const briefName = document.getElementById('brief-name');
  const briefContact = document.getElementById('brief-contact');
  const briefService = document.getElementById('brief-service');
  const briefNote = document.getElementById('brief-note');
  const briefStatus = document.getElementById('brief-status');
  const briefStatusText = document.getElementById('brief-status-text');
  const briefCopyBtn = document.getElementById('brief-copy-btn');
  const footerYear = document.getElementById('footer-year');

  const previewBackdrop = document.getElementById('preview-backdrop');
  const previewCounter = document.getElementById('preview-counter');
  const previewPrev = document.getElementById('preview-prev');
  const previewNext = document.getElementById('preview-next');
  const previewClose = document.getElementById('preview-close');
  const previewImg = document.getElementById('preview-img');
  const previewMeta = document.getElementById('preview-meta');
  const previewTitle = document.getElementById('preview-title');
  const previewDesc = document.getElementById('preview-desc');
  const previewActions = document.getElementById('preview-actions');
  const previewLiveLink = document.getElementById('preview-live-link');

  function formatServiceOptionValue(s) {
    return `${s.name} (${s.price}, ${s.term})`;
  }

  /* Scroll progress bar */
  function updateScrollProgress() {
    if (!scrollProgress) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
    scrollProgress.style.width = `${pct.toFixed(1)}%`;
  }
  window.addEventListener('scroll', updateScrollProgress, { passive: true });
  window.addEventListener('resize', updateScrollProgress, { passive: true });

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

  /* Helper for accessible tablists with arrow keys */
  function bindTablistKeys(container) {
    const buttons = Array.from(container.querySelectorAll('[role="tab"]'));
    buttons.forEach((btn, idx) => {
      btn.addEventListener('keydown', (event) => {
        let target = null;
        if (event.key === 'ArrowRight') target = (idx + 1) % buttons.length;
        if (event.key === 'ArrowLeft') target = (idx - 1 + buttons.length) % buttons.length;
        if (event.key === 'Home') target = 0;
        if (event.key === 'End') target = buttons.length - 1;
        if (target !== null) {
          event.preventDefault();
          buttons[target].click();
          buttons[target].focus();
        }
      });
    });
  }

  /* Hero interactive calculator driven by SITE_DATA */
  function renderCalc() {
    if (!calcChips || !calcOptions) return;

    calcChips.innerHTML = '';
    DATA.categories.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'calc-chip';
      btn.dataset.calcCat = cat.id;
      btn.textContent = cat.shortLabel;
      btn.setAttribute('aria-pressed', cat.id === activeCalcCat ? 'true' : 'false');
      btn.addEventListener('click', () => {
        activeCalcCat = cat.id;
        activeCalcServiceId = null;
        renderCalc();
      });
      calcChips.appendChild(btn);
    });

    const items = DATA.services.filter((s) => s.category === activeCalcCat);
    if (!items.length) return;
    let current = items.find((s) => s.id === activeCalcServiceId);
    if (!current) {
      current = items[0];
      activeCalcServiceId = current.id;
    }

    calcOptions.innerHTML = '';
    items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'calc-option-btn';
      btn.setAttribute('aria-pressed', item.id === current.id ? 'true' : 'false');

      const labelSpan = document.createElement('span');
      labelSpan.textContent = item.shortLabel || item.name;

      const priceSpan = document.createElement('span');
      priceSpan.className = 'calc-option-price';
      priceSpan.textContent = item.price;

      btn.append(labelSpan, priceSpan);
      btn.addEventListener('click', () => {
        activeCalcServiceId = item.id;
        renderCalc();
      });
      calcOptions.appendChild(btn);
    });

    calcPrice.textContent = current.price;
    calcTerm.textContent = current.term;
    calcDesc.textContent = current.desc;
  }

  if (calcApplyBtn && briefService) {
    calcApplyBtn.addEventListener('click', () => {
      const current = DATA.services.find((s) => s.id === activeCalcServiceId) || DATA.services[0];
      if (!current) return;
      briefService.value = formatServiceOptionValue(current);
      const reqSection = document.getElementById('request');
      if (reqSection) reqSection.scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => {
        if (briefName) briefName.focus();
      }, 350);
    });
  }

  /* Services table + tabs */
  function renderServiceTabs() {
    if (!serviceTabs) return;
    const tabs = [
      { id: 'all', label: `Все (${DATA.services.length})` },
      ...DATA.categories.map((c) => ({ id: c.id, label: c.label })),
    ];

    serviceTabs.innerHTML = '';
    tabs.forEach((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'service-tab';
      btn.id = `stab-${t.id}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-controls', 'services-panel');
      btn.setAttribute('aria-selected', t.id === activeServiceFilter ? 'true' : 'false');
      btn.setAttribute('tabindex', t.id === activeServiceFilter ? '0' : '-1');
      btn.textContent = t.label;
      btn.addEventListener('click', () => {
        activeServiceFilter = t.id;
        renderServiceTabs();
        renderServiceRows();
        if (servicesPanel) servicesPanel.setAttribute('aria-labelledby', `stab-${t.id}`);
      });
      serviceTabs.appendChild(btn);
    });
    bindTablistKeys(serviceTabs);
  }

  function renderServiceRows() {
    if (!servicesTbody) return;
    servicesTbody.innerHTML = '';
    const visible =
      activeServiceFilter === 'all'
        ? DATA.services
        : DATA.services.filter((s) => s.category === activeServiceFilter);

    visible.forEach((s) => {
      const tr = document.createElement('tr');
      const th = document.createElement('th');
      th.setAttribute('scope', 'row');
      th.textContent = s.name;

      const tdDesc = document.createElement('td');
      tdDesc.dataset.label = 'Что входит';
      tdDesc.textContent = s.desc;

      const tdTerm = document.createElement('td');
      tdTerm.className = 'col-num';
      tdTerm.dataset.label = 'Срок';
      tdTerm.textContent = s.term;

      const tdPrice = document.createElement('td');
      tdPrice.className = 'col-num col-price';
      tdPrice.dataset.label = 'Цена';
      tdPrice.textContent = s.price;

      tr.append(th, tdDesc, tdTerm, tdPrice);
      servicesTbody.appendChild(tr);
    });
  }

  /* Turnkey packages (flat architectural columns) */
  function renderPackages() {
    if (!packagesGrid || !Array.isArray(DATA.packages)) return;
    packagesGrid.innerHTML = '';
    DATA.packages.forEach((pkg) => {
      const col = document.createElement('article');
      col.className = 'package-col';

      const top = document.createElement('div');
      top.className = 'package-top';

      const num = document.createElement('span');
      num.className = 'package-num';
      num.textContent = pkg.num;

      const name = document.createElement('h4');
      name.className = 'package-name';
      name.textContent = pkg.name;

      top.append(num, name);

      const priceRow = document.createElement('div');
      priceRow.className = 'package-price-row';

      const price = document.createElement('strong');
      price.className = 'package-price';
      price.textContent = pkg.price;

      const term = document.createElement('span');
      term.className = 'package-term';
      term.textContent = pkg.term;

      priceRow.append(price, term);

      const ul = document.createElement('ul');
      ul.className = 'package-list';
      (pkg.items || []).forEach((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        ul.appendChild(li);
      });

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-secondary btn-sm package-btn';
      btn.textContent = 'Выбрать пакет';
      btn.addEventListener('click', () => {
        const svc = DATA.services.find((s) => s.id === pkg.serviceId);
        if (svc && briefService) briefService.value = formatServiceOptionValue(svc);
        if (briefNote) briefNote.value = `Интересует пакет: ${pkg.name} (${pkg.price}). `;
        const reqSection = document.getElementById('request');
        if (reqSection) reqSection.scrollIntoView({ behavior: 'smooth' });
        window.setTimeout(() => {
          if (briefName) briefName.focus();
        }, 350);
      });

      col.append(top, priceRow, ul, btn);
      packagesGrid.appendChild(col);
    });
  }

  /* Works showcase + format filter + framed presentation plates */
  function renderWorkTabs() {
    if (!workTabs) return;
    const filters = Array.isArray(DATA.workFilters) && DATA.workFilters.length
      ? DATA.workFilters
      : [{ id: 'all', label: 'Все' }];

    const tabs = filters
      .map((f) => {
        const count =
          f.id === 'all'
            ? DATA.works.length
            : DATA.works.filter((w) => w.group === f.id).length;
        return { id: f.id, label: `${f.label} (${count})`, count };
      })
      .filter((t) => t.id === 'all' || t.count > 0);

    workTabs.innerHTML = '';
    tabs.forEach((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'work-tab';
      btn.id = `wtab-${t.id}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-controls', 'works-bento');
      btn.setAttribute('aria-selected', t.id === activeWorkFilter ? 'true' : 'false');
      btn.setAttribute('tabindex', t.id === activeWorkFilter ? '0' : '-1');
      btn.textContent = t.label;
      btn.addEventListener('click', () => {
        activeWorkFilter = t.id;
        renderWorkTabs();
        renderWorks();
        if (worksBento) worksBento.setAttribute('aria-labelledby', `wtab-${t.id}`);
      });
      workTabs.appendChild(btn);
    });
    bindTablistKeys(workTabs);
  }

  function renderWorks() {
    if (!worksBento) return;
    worksBento.innerHTML = '';
    const list =
      activeWorkFilter === 'all'
        ? DATA.works
        : DATA.works.filter((w) => w.group === activeWorkFilter);

    list.forEach((work, idx) => {
      const article = document.createElement('article');
      article.className =
        activeWorkFilter === 'all' && work.featured ? 'work-card is-featured' : 'work-card';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'work-frame-btn';
      btn.setAttribute('aria-label', `Открыть превью: ${work.title}`);
      btn.addEventListener('click', () => openPreview(list, idx, btn));

      const chrome = document.createElement('div');
      chrome.className = work.kind === 'doc' ? 'work-chrome is-doc' : 'work-chrome';
      if (work.kind !== 'doc') {
        const dots = document.createElement('span');
        dots.className = 'work-chrome-dots';
        dots.setAttribute('aria-hidden', 'true');
        dots.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
        chrome.appendChild(dots);
      }
      const frameLabel = document.createElement('span');
      frameLabel.className = 'work-chrome-label';
      frameLabel.textContent = work.frameLabel || work.tag;
      chrome.appendChild(frameLabel);

      const imgBox = document.createElement('div');
      const boxClasses = ['work-img-box'];
      if (activeWorkFilter === 'all' && work.featured) boxClasses.push('is-featured');
      if (work.kind === 'doc') boxClasses.push('is-doc');
      if (work.contain) boxClasses.push('is-contain');
      imgBox.className = boxClasses.join(' ');

      const img = document.createElement('img');
      img.src = work.img;
      img.alt = work.alt;
      img.width = work.width || 1200;
      img.height = work.height || 800;
      img.loading = 'lazy';
      imgBox.appendChild(img);

      const body = document.createElement('div');
      body.className = 'work-body';

      const metaRow = document.createElement('div');
      metaRow.className = 'work-meta-row';

      const tag = document.createElement('span');
      tag.className = 'work-tag';
      tag.textContent = work.tag;

      const hint = document.createElement('span');
      hint.className = 'work-open-hint';
      hint.textContent = 'Смотреть';

      metaRow.append(tag, hint);

      const title = document.createElement('h3');
      title.className = 'work-title';
      title.textContent = work.title;

      const desc = document.createElement('p');
      desc.className = 'work-desc';
      desc.textContent = work.summary;

      body.append(metaRow, title, desc);
      btn.append(chrome, imgBox, body);
      article.appendChild(btn);

      if (work.demoUrl) {
        const actions = document.createElement('div');
        actions.className = 'work-card-actions';
        const liveLink = document.createElement('a');
        liveLink.className = 'work-live-link';
        liveLink.href = work.demoUrl;
        liveLink.target = '_blank';
        liveLink.rel = 'noopener noreferrer';
        liveLink.textContent = 'Открыть живой сайт';
        actions.appendChild(liveLink);
        article.appendChild(actions);
      }

      worksBento.appendChild(article);
    });
  }

  /* Process, principles, FAQ, contacts, booking select */
  function renderStaticSections() {
    if (stepsGrid) {
      stepsGrid.innerHTML = '';
      DATA.steps.forEach((step) => {
        const li = document.createElement('li');
        li.className = 'step-item';
        const num = document.createElement('span');
        num.className = 'step-num';
        num.textContent = step.num;
        const title = document.createElement('h3');
        title.className = 'step-title';
        title.textContent = step.title;
        const desc = document.createElement('p');
        desc.className = 'step-desc';
        desc.textContent = step.desc;
        li.append(num, title, desc);
        stepsGrid.appendChild(li);
      });
    }

    if (principlesGrid) {
      principlesGrid.innerHTML = '';
      DATA.principles.forEach((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        principlesGrid.appendChild(li);
      });
    }

    if (faqList) {
      faqList.innerHTML = '';
      DATA.faq.forEach((item) => {
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = item.q;
        const p = document.createElement('p');
        p.textContent = item.a;
        details.append(summary, p);
        faqList.appendChild(details);
      });
    }

    if (directContacts) {
      directContacts.innerHTML = '';
      const c = DATA.contacts;

      if (c.avitoUrl) {
        const avito = document.createElement('a');
        avito.className = 'btn btn-primary btn-lg';
        avito.href = c.avitoUrl;
        avito.target = '_blank';
        avito.rel = 'noopener noreferrer';
        avito.textContent = c.avitoLabel;
        directContacts.appendChild(avito);
      }

      if (c.telegramUrl) {
        const tg = document.createElement('a');
        tg.className = c.avitoUrl ? 'btn btn-secondary btn-lg' : 'btn btn-primary btn-lg';
        tg.href = c.telegramUrl;
        tg.target = '_blank';
        tg.rel = 'noopener noreferrer';
        tg.textContent = c.telegramLabel;
        directContacts.appendChild(tg);
      }

      if (c.phoneDisplay && c.phoneHref) {
        const phone = document.createElement('a');
        phone.className = 'btn btn-secondary btn-lg';
        phone.href = c.phoneHref;
        phone.textContent = c.phoneDisplay;
        directContacts.appendChild(phone);
      }

      if (contactsStubNote) {
        contactsStubNote.textContent = c.avitoUrl || c.telegramUrl ? '' : c.stubNote;
        contactsStubNote.hidden = !contactsStubNote.textContent;
      }
    }

    if (briefService) {
      briefService.innerHTML = '';
      DATA.services.forEach((s) => {
        const opt = document.createElement('option');
        const val = formatServiceOptionValue(s);
        opt.value = val;
        opt.textContent = val;
        briefService.appendChild(opt);
      });
    }
  }

  /* Gallery lightbox with prev/next + keyboard navigation */
  function renderPreviewSlide() {
    const work = currentPreviewList[currentPreviewIdx];
    if (!work) return;
    previewImg.src = work.img;
    previewImg.alt = work.alt;
    previewMeta.textContent = work.meta || work.tag;
    previewTitle.textContent = work.title;
    previewDesc.textContent = work.detail || work.summary;
    if (previewActions && previewLiveLink) {
      if (work.demoUrl) {
        previewLiveLink.href = work.demoUrl;
        previewActions.hidden = false;
      } else {
        previewLiveLink.href = '#';
        previewActions.hidden = true;
      }
    }
    if (previewCounter) {
      previewCounter.textContent = `${currentPreviewIdx + 1} / ${currentPreviewList.length}`;
    }
    const multi = currentPreviewList.length > 1;
    if (previewPrev) previewPrev.hidden = !multi;
    if (previewNext) previewNext.hidden = !multi;
  }

  function openPreview(list, idx, triggerEl) {
    if (!previewBackdrop || !previewClose) return;
    lastFocusedEl = triggerEl;
    currentPreviewList = list;
    currentPreviewIdx = idx;
    renderPreviewSlide();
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

  function shiftPreview(delta) {
    if (!currentPreviewList.length) return;
    currentPreviewIdx =
      (currentPreviewIdx + delta + currentPreviewList.length) % currentPreviewList.length;
    renderPreviewSlide();
  }

  if (previewPrev) previewPrev.addEventListener('click', () => shiftPreview(-1));
  if (previewNext) previewNext.addEventListener('click', () => shiftPreview(1));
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

      const saved = saveRequest({
        name: nameVal,
        contact: contactVal,
        service: serviceVal,
        note: noteVal,
        createdAt: new Date().toISOString(),
      });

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

  /* Global keyboard shortcuts */
  document.addEventListener('keydown', (event) => {
    if (previewBackdrop && !previewBackdrop.hidden) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closePreview();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        shiftPreview(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        shiftPreview(-1);
      }
      return;
    }
    if (event.key === 'Escape' && mobileMenu && !mobileMenu.hidden) {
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
    footerYear.textContent = String(DATA.brand.year || new Date().getFullYear());
  }

  renderStaticSections();
  renderCalc();
  renderPackages();
  renderServiceTabs();
  renderServiceRows();
  renderWorkTabs();
  renderWorks();
  updateScrollProgress();
})();
